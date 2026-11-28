package com.ulms.scheduler;

import com.ulms.autosystem.entity.AutoSystem;
import com.ulms.autosystem.repository.AutoSystemRepository;
import com.ulms.autosystem.service.AutoSystemService;
import com.ulms.book.entity.BookCopy;
import com.ulms.book.repository.BookCopyRepository;
import com.ulms.book.repository.BookRepository;
import com.ulms.membership.entity.UserMembership;
import com.ulms.membership.repository.UserMembershipRepository;
import com.ulms.notification.entity.Notification;
import com.ulms.notification.repository.NotificationRepository;
import com.ulms.payment.service.LibrarianFineService;
import com.ulms.reservation.entity.BorrowDetail;
import com.ulms.reservation.entity.BorrowRecord;
import com.ulms.reservation.entity.Reservation;
import com.ulms.reservation.repository.BorrowDetailRepository;
import com.ulms.reservation.repository.BorrowRecordRepository;
import com.ulms.reservation.repository.ReservationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Các tác vụ tự động (Scheduled Background Tasks / Cron Jobs) cho hệ thống Thư viện ULMS:
 * 1. CANCEL_EXPIRED_RESERVATIONS: Tự động hủy ticket đặt giữ sách đã quá hạn nhận (giải phóng sách)
 * 2. SCAN_OVERDUE_FINES: Tự động quét phiếu mượn quá hạn và tính phạt phát sinh mỗi ngày
 * 3. NOTIFY_DUE_SOON: Tự động gửi thông báo nhắc nhở trả sách sắp đến hạn (1-2 ngày trước deadline)
 * 3.5. SEND_OVERDUE_EMAILS: Tự động gửi email cảnh báo quá hạn mượn sách
 * 4. EXPIRE_MEMBERSHIPS: Tự động quét và cập nhật hết hạn gói hội viên người dùng
 * 5. SCAN_BLACKLIST_VIOLATORS: Tự động quét và đưa độc giả vi phạm vào Blacklist
 * 6. CANCEL_PENDING_PAYMENTS: Tự động hủy giao dịch thanh toán PENDING quá hạn
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LibraryScheduledTasks {

    private final ReservationRepository reservationRepository;
    private final BorrowRecordRepository borrowRecordRepository;
    private final BorrowDetailRepository borrowDetailRepository;
    private final BookCopyRepository bookCopyRepository;
    private final BookRepository bookRepository;
    private final UserMembershipRepository userMembershipRepository;
    private final NotificationRepository notificationRepository;
    private final LibrarianFineService librarianFineService;
    private final com.ulms.blacklist.service.LibrarianBlacklistService librarianBlacklistService;
    private final com.ulms.payment.repository.PaymentRepository paymentRepository;
    private final com.ulms.blacklist.repository.BlacklistRepository blacklistRepository;
    private final com.ulms.payment.repository.FineRepository fineRepository;
    private final com.ulms.util.EmailService emailService;
    private final AutoSystemService autoSystemService;
    private final AutoSystemRepository autoSystemRepository;
    private final ObjectProvider<LibraryScheduledTasks> selfProvider;

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    /**
     * MASTER DISPATCHER: Điều phối thực thi động các tác vụ tự động theo cấu hình trong database (bảng auto_system)
     * - Chạy mỗi phút ở giây thứ 00 (0 * * * * ?)
     * - Tự động đọc cấu hình cron_expression / run_time trực tiếp từ database
     * - Bất cứ khi nào người dùng cài đặt lại lịch trên giao diện, hệ thống sẽ tự động kích hoạt đúng giờ
     */
    @Scheduled(cron = "0 * * * * ?")
    public void masterDynamicCronDispatcher() {
        LocalDateTime now = LocalDateTime.now();
        List<AutoSystem> activeTasks = autoSystemRepository.findByIsEnabledTrue();
        if (activeTasks == null || activeTasks.isEmpty()) {
            return;
        }

        LibraryScheduledTasks runner = selfProvider.getIfAvailable();
        if (runner == null) {
            runner = this;
        }

        for (AutoSystem task : activeTasks) {
            try {
                String taskCode = task.getTaskCode();
                String cronExpr = task.getCronExpression();

                // 1. Kiểm tra điều kiện canRunAutoTask (is_enabled, activeDays, activeHoursRange)
                if (!autoSystemService.canRunAutoTask(taskCode)) {
                    continue;
                }

                // 2. Tránh chạy lặp lại nhiều lần trong cùng 1 phút
                if (task.getLastRunAt() != null &&
                    task.getLastRunAt().truncatedTo(ChronoUnit.MINUTES).equals(now.truncatedTo(ChronoUnit.MINUTES))) {
                    continue;
                }

                // 3. Kiểm tra xem cronExpression có khớp với thời điểm phút hiện tại không
                boolean shouldRun = false;
                if (cronExpr != null && !cronExpr.isBlank()) {
                    try {
                        CronExpression cron = CronExpression.parse(cronExpr.trim());
                        LocalDateTime next = cron.next(now.minusSeconds(1));
                        if (next != null && next.truncatedTo(ChronoUnit.MINUTES).equals(now.truncatedTo(ChronoUnit.MINUTES))) {
                            shouldRun = true;
                        }
                    } catch (Exception e) {
                        log.warn("[DYNAMIC_CRON] Không thể parse cron [{}] của task [{}]: {}", cronExpr, taskCode, e.getMessage());
                    }
                }

                // Fallback nếu chưa match cron: kiểm tra run_time dạng "HH:mm" (ví dụ: "00:28" hoặc "01:00, 08:00")
                if (!shouldRun && task.getRunTime() != null && task.getRunTime().contains(":")) {
                    String currentHHmm = now.format(DateTimeFormatter.ofPattern("HH:mm"));
                    for (String timePart : task.getRunTime().split(",")) {
                        if (timePart.trim().equals(currentHHmm)) {
                            shouldRun = true;
                            break;
                        }
                    }
                }

                // 4. Nếu đến giờ hẹn -> Kích hoạt tác vụ tương ứng
                if (shouldRun) {
                    log.info("[DYNAMIC_CRON] Kích hoạt tác vụ [{}] tại thời điểm {}", taskCode, now.format(DATE_FORMATTER));
                    runner.dispatchTask(taskCode);
                }
            } catch (Exception e) {
                log.error("[DYNAMIC_CRON] Lỗi khi điều phối tác vụ [{}]: {}", task.getTaskCode(), e.getMessage(), e);
            }
        }
    }

    /**
     * Dispatcher gọi hàm nghiệp vụ tương ứng cho từng taskCode
     */
    public void dispatchTask(String taskCode) {
        switch (taskCode) {
            case "CANCEL_EXPIRED_RESERVATIONS" -> autoCancelExpiredReservations();
            case "SCAN_OVERDUE_FINES" -> autoScanOverdueBorrowRecords();
            case "NOTIFY_DUE_SOON" -> autoNotifyDueSoonBorrows();
            case "SEND_OVERDUE_EMAILS" -> autoSendOverdueWarningEmails();
            case "EXPIRE_MEMBERSHIPS" -> autoExpireMemberships();
            case "SCAN_BLACKLIST_VIOLATORS" -> autoScanBlacklistViolators();
            case "SEND_BLACKLIST_EMAILS" -> autoSendBlacklistEmails();
            case "SEND_FINE_PAYMENT_EMAILS" -> autoSendFinePaymentEmails();
            default -> log.warn("[DYNAMIC_CRON] Không tìm thấy handler cho taskCode: {}", taskCode);
        }
    }

    /**
     * TÁC VỤ 1: Tự động hủy các yêu cầu đặt giữ (Ticket) quá hạn nhận sách
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     * - Quét các Reservation có status = 1 (APPROVED) và expiresAt < now
     * - Chuyển status = 5 (EXPIRED), hủy BorrowRecord pending (status = 4), giải phóng BookCopy về AVAILABLE (status = 1)
     */
    @Transactional
    public void autoCancelExpiredReservations() {
        if (!autoSystemService.canRunAutoTask("CANCEL_EXPIRED_RESERVATIONS")) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        List<Reservation> expiredReservations = reservationRepository.findByStatusAndExpiresAtLessThan((byte) 1, now);

        if (expiredReservations == null || expiredReservations.isEmpty()) {
            autoSystemService.recordTaskExecution("CANCEL_EXPIRED_RESERVATIONS", "AUTO", null, true, "Không có phiếu đặt giữ nào quá hạn cần hủy.", null);
            return;
        }

        log.info("[CRON] Bắt đầu quét và hủy {} phiếu đặt giữ sách quá hạn...", expiredReservations.size());
        int canceledCount = 0;

        for (Reservation r : expiredReservations) {
            try {
                // 1. Cập nhật trạng thái phiếu đặt giữ sang 5: Quá hạn
                r.setStatus((byte) 5);
                r.setUpdatedAt(now);
                reservationRepository.save(r);

                // 2. Tìm phiếu mượn tương ứng
                BorrowRecord br = borrowRecordRepository.findByReservation_ReservationId(r.getReservationId());
                if (br != null && br.getStatus() == 0) { // 0: PENDING (chưa lấy sách)
                    br.setStatus((byte) 4); // 4: CANCELLED
                    br.setUpdatedAt(now);
                    borrowRecordRepository.save(br);

                    // Giải phóng các bản sao vật lý
                    List<BorrowDetail> details = borrowDetailRepository.findByBorrowRecord_BorrowId(br.getBorrowId());
                    for (BorrowDetail bd : details) {
                        if (bd.getBookCopy() != null) {
                            BookCopy copy = bd.getBookCopy();
                            copy.setStatus((byte) 1); // 1: AVAILABLE
                            copy.setUpdatedAt(now);
                            bookCopyRepository.save(copy);
                        }
                    }
                }

                // 3. Gửi thông báo cho độc giả
                if (r.getUser() != null) {
                    Notification notification = new Notification();
                    notification.setUser(r.getUser());
                    notification.setTitle("Phiếu đặt mượn #" + r.getReservationId() + " đã hết hạn nhận sách và được hệ thống hủy tự động. Sách đã được giải phóng.");
                    notification.setType((byte) 2); // 2: RESERVATION
                    notification.setIsRead(false);
                    notificationRepository.save(notification);
                }

                canceledCount++;
                log.info("[CRON] Đã hủy thành công phiếu đặt giữ quá hạn #{}", r.getReservationId());
            } catch (Exception e) {
                log.error("[CRON] Lỗi khi xử lý hủy phiếu đặt giữ #{}: {}", r.getReservationId(), e.getMessage());
            }
        }
        autoSystemService.recordTaskExecution("CANCEL_EXPIRED_RESERVATIONS", "AUTO", null, true, "Đã quét và hủy thành công " + canceledCount + "/" + expiredReservations.size() + " phiếu đặt giữ quá hạn nhận.", null);
    }

    /**
     * TÁC VỤ 2: Tự động quét các phiếu mượn quá hạn và tính tiền phạt trễ hạn
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     * - Gọi LibrarianFineService.autoScanOverdueBorrowRecords()
     */
    @Transactional
    public void autoScanOverdueBorrowRecords() {
        if (!autoSystemService.canRunAutoTask("SCAN_OVERDUE_FINES")) {
            return;
        }

        log.info("[CRON] Bắt đầu tự động quét các phiếu mượn quá hạn và tính phạt trễ hạn...");
        try {
            librarianFineService.autoScanOverdueBorrowRecords();
            log.info("[CRON] Hoàn thành quét phạt quá hạn.");
            autoSystemService.recordTaskExecution("SCAN_OVERDUE_FINES", "AUTO", null, true, "Hoàn thành quét kiểm tra mượn sách quá hạn và tính phí phạt trễ hạn.", null);
        } catch (Exception e) {
            log.error("[CRON] Lỗi quét phạt quá hạn: {}", e.getMessage());
            autoSystemService.recordTaskExecution("SCAN_OVERDUE_FINES", "AUTO", null, false, "Lỗi quét phạt quá hạn: " + e.getMessage(), e.getMessage());
        }
    }

    /**
     * TÁC VỤ 3: Tự động gửi thông báo nhắc nhở trả sách sắp đến hạn
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     * - Tìm các phiếu mượn có status = 1 (BORROWING) và dueDate trong vòng 48 giờ tới
     */
    @Transactional
    public void autoNotifyDueSoonBorrows() {
        if (!autoSystemService.canRunAutoTask("NOTIFY_DUE_SOON")) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime soon = now.plusDays(2); // Trong vòng 2 ngày tới
        List<BorrowRecord> dueSoonBorrows = borrowRecordRepository.findByStatusAndDueDateBetween((byte) 1, now, soon);

        if (dueSoonBorrows == null || dueSoonBorrows.isEmpty()) {
            autoSystemService.recordTaskExecution("NOTIFY_DUE_SOON", "AUTO", null, true, "Không có phiếu mượn nào sắp đến hạn cần nhắc nhở.", null);
            return;
        }

        log.info("[CRON] Gửi thông báo nhắc nhở hạn trả cho {} phiếu mượn sắp đến hạn...", dueSoonBorrows.size());
        int sentCount = 0;

        for (BorrowRecord br : dueSoonBorrows) {
            try {
                if (br.getUser() != null) {
                    Notification notification = new Notification();
                    notification.setUser(br.getUser());
                    notification.setTitle("Nhắc nhở: Phiếu mượn #" + br.getBorrowId() + " sẽ đến hạn trả vào " + 
                            br.getDueDate().format(DATE_FORMATTER) + ". Quý độc giả vui lòng gia hạn hoặc trả sách đúng hạn.");
                    notification.setType((byte) 1); // 1: BORROW
                    notification.setIsRead(false);
                    notificationRepository.save(notification);
                    sentCount++;
                }
            } catch (Exception e) {
                log.error("[CRON] Lỗi gửi nhắc nhở cho phiếu #{}: {}", br.getBorrowId(), e.getMessage());
            }
        }
        autoSystemService.recordTaskExecution("NOTIFY_DUE_SOON", "AUTO", null, true, "Đã gửi thông báo nhắc nhở cho " + sentCount + "/" + dueSoonBorrows.size() + " phiếu mượn sắp đến hạn.", null);
    }

    /**
     * TÁC VỤ 3.5: Tự động gửi Email cảnh báo hàng ngày cho độc giả quá hạn mượn sách
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     * - Quét các phiếu mượn có status = 3 (OVERDUE) hoặc (status = 1 và dueDate < now)
     */
    @Transactional
    public void autoSendOverdueWarningEmails() {
        if (!autoSystemService.canRunAutoTask("SEND_OVERDUE_EMAILS")) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        List<BorrowRecord> overdueBorrows = borrowRecordRepository.findByStatusInAndDueDateLessThan(
                List.of((byte) 1, (byte) 3), now);

        if (overdueBorrows == null || overdueBorrows.isEmpty()) {
            autoSystemService.recordTaskExecution("SEND_OVERDUE_EMAILS", "AUTO", null, true, "Không có độc giả nào quá hạn cần gửi email cảnh báo.", null);
            return;
        }

        log.info("[CRON] Bắt đầu gửi email cảnh báo quá hạn cho {} phiếu mượn...", overdueBorrows.size());
        int sentEmails = 0;

        for (BorrowRecord br : overdueBorrows) {
            try {
                if (br.getUser() != null && br.getUser().getEmail() != null && !br.getUser().getEmail().isBlank()) {
                    long days = java.time.temporal.ChronoUnit.DAYS.between(br.getDueDate().toLocalDate(), now.toLocalDate());
                    int overdueDays = Math.max(1, (int) days);

                    List<BorrowDetail> details = borrowDetailRepository.findByBorrowRecord_BorrowId(br.getBorrowId());
                    List<String> titleList = new ArrayList<>();
                    for (BorrowDetail d : details) {
                        if (d.getBookCopy() != null && d.getBookCopy().getBookId() != null) {
                            bookRepository.findById(d.getBookCopy().getBookId()).ifPresent(b -> titleList.add(b.getTitle()));
                        }
                    }
                    String titles = !titleList.isEmpty() ? String.join(", ", titleList.stream().distinct().toList()) : "Tài liệu thư viện";
                    java.math.BigDecimal fineAmount = java.math.BigDecimal.valueOf(overdueDays).multiply(java.math.BigDecimal.valueOf(5000));
                    Long displayId = br.getReservation() != null ? br.getReservation().getReservationId() : br.getBorrowId();

                    emailService.sendOverdueWarningEmail(
                            br.getUser().getEmail(),
                            br.getUser().getFullName(),
                            displayId,
                            titles,
                            overdueDays,
                            fineAmount
                    );
                    sentEmails++;
                }
            } catch (Exception e) {
                log.error("[CRON] Lỗi gửi email cảnh báo quá hạn cho phiếu #{}: {}", br.getBorrowId(), e.getMessage());
            }
        }
        autoSystemService.recordTaskExecution("SEND_OVERDUE_EMAILS", "AUTO", null, true, "Đã gửi email cảnh báo quá hạn cho " + sentEmails + "/" + overdueBorrows.size() + " phiếu mượn.", null);
    }

    /**
     * TÁC VỤ 4: Tự động quét và cập nhật hết hạn gói hội viên người dùng
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     * - Quét các UserMembership có status = 1 (ACTIVE) và endDate < now
     * - Cập nhật status = 0 (EXPIRED) và thông báo độc giả gia hạn
     */
    @Transactional
    public void autoExpireMemberships() {
        if (!autoSystemService.canRunAutoTask("EXPIRE_MEMBERSHIPS")) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        List<UserMembership> expiredMemberships = userMembershipRepository.findByEndDateLessThanAndStatus(now, (byte) 1);

        if (expiredMemberships == null || expiredMemberships.isEmpty()) {
            autoSystemService.recordTaskExecution("EXPIRE_MEMBERSHIPS", "AUTO", null, true, "Không có gói hội viên nào hết hạn hôm nay.", null);
            return;
        }

        log.info("[CRON] Bắt đầu quét và cập nhật {} gói hội viên hết hạn...", expiredMemberships.size());
        int expiredCount = 0;

        for (UserMembership um : expiredMemberships) {
            try {
                um.setStatus((byte) 0); // 0: EXPIRED
                userMembershipRepository.save(um);

                if (um.getUser() != null) {
                    Notification notification = new Notification();
                    notification.setUser(um.getUser());
                    String planName = um.getMembershipPlan() != null ? um.getMembershipPlan().getName() : "Hội viên";
                    notification.setTitle("Gói " + planName + " của bạn đã hết hạn vào ngày " + 
                            um.getEndDate().format(DATE_FORMATTER) + ". Hãy nâng cấp hoặc gia hạn để tiếp tục nhận đặc quyền mượn sách.");
                    notification.setType((byte) 3); // 3: MEMBERSHIP
                    notification.setIsRead(false);
                    notificationRepository.save(notification);
                }
                expiredCount++;
            } catch (Exception e) {
                log.error("[CRON] Lỗi cập nhật hết hạn gói hội viên #{}: {}", um.getUserMembershipId(), e.getMessage());
            }
        }
        autoSystemService.recordTaskExecution("EXPIRE_MEMBERSHIPS", "AUTO", null, true, "Đã cập nhật hết hạn cho " + expiredCount + "/" + expiredMemberships.size() + " gói hội viên.", null);
    }

    /**
     * TÁC VỤ 5: Tự động quét và đưa độc giả vi phạm vào danh sách hạn chế (Blacklist)
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     * - Tiêu chí: Mượn sách quá hạn (theo BLACKLIST_OVERDUE_DAYS_LIMIT) HOẶC Nợ phạt quá hạn (theo BLACKLIST_FINE_LIMIT)
     */
    @Transactional
    public void autoScanBlacklistViolators() {
        if (!autoSystemService.canRunAutoTask("SCAN_BLACKLIST_VIOLATORS")) {
            return;
        }

        log.info("[CRON] Bắt đầu quét tự động độc giả vi phạm để đưa vào Blacklist...");
        try {
            int addedCount = librarianBlacklistService.scanAndBlacklistViolators();
            log.info("[CRON] Hoàn tất quét Blacklist. Đã thêm {} độc giả vào danh sách hạn chế.", addedCount);
            autoSystemService.recordTaskExecution("SCAN_BLACKLIST_VIOLATORS", "AUTO", null, true, "Hoàn tất quét tự động vi phạm Blacklist. Đã thêm/cập nhật " + addedCount + " độc giả vi phạm.", null);
        } catch (Exception e) {
            log.error("[CRON] Lỗi khi quét tự động Blacklist: {}", e.getMessage());
            autoSystemService.recordTaskExecution("SCAN_BLACKLIST_VIOLATORS", "AUTO", null, false, "Lỗi quét tự động Blacklist: " + e.getMessage(), e.getMessage());
        }
    }

    /**
     * TÁC VỤ 7: Tự động gửi email thông báo độc giả bị đưa vào danh sách hạn chế (Blacklist)
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     */
    @Transactional
    public void autoSendBlacklistEmails() {
        if (!autoSystemService.canRunAutoTask("SEND_BLACKLIST_EMAILS")) {
            return;
        }

        List<com.ulms.blacklist.entity.Blacklist> activeList = blacklistRepository.findByIsActiveTrue();
        if (activeList == null || activeList.isEmpty()) {
            autoSystemService.recordTaskExecution("SEND_BLACKLIST_EMAILS", "AUTO", null, true, "Không có độc giả Blacklist nào cần gửi email thông báo.", null);
            return;
        }

        log.info("[CRON] Bắt đầu gửi email thông báo Blacklist cho {} độc giả...", activeList.size());
        int sent = 0;
        for (com.ulms.blacklist.entity.Blacklist b : activeList) {
            try {
                if (b.getUser() != null && b.getUser().getEmail() != null && !b.getUser().getEmail().isBlank()) {
                    emailService.sendBlacklistNotificationEmail(
                            b.getUser().getEmail(),
                            b.getUser().getFullName(),
                            b.getReason(),
                            b.getCreatedAt()
                    );
                    sent++;
                }
            } catch (Exception e) {
                log.error("[CRON] Lỗi gửi email Blacklist cho user #{}: {}", b.getUser() != null ? b.getUser().getUserId() : 0, e.getMessage());
            }
        }
        autoSystemService.recordTaskExecution("SEND_BLACKLIST_EMAILS", "AUTO", null, true, "Đã gửi email thông báo Blacklist cho " + sent + "/" + activeList.size() + " độc giả đang bị hạn chế.", null);
    }

    /**
     * TÁC VỤ 8: Tự động gửi email thông báo phát sinh & nộp tiền phạt vi phạm
     * - Điều phối bởi masterDynamicCronDispatcher() theo cấu hình trong bảng auto_system
     */
    @Transactional
    public void autoSendFinePaymentEmails() {
        if (!autoSystemService.canRunAutoTask("SEND_FINE_PAYMENT_EMAILS")) {
            return;
        }

        List<com.ulms.payment.entity.Fine> unpaidFines = fineRepository.findByStatus((byte) 0);
        if (unpaidFines == null || unpaidFines.isEmpty()) {
            autoSystemService.recordTaskExecution("SEND_FINE_PAYMENT_EMAILS", "AUTO", null, true, "Không có khoản phạt nào chưa thanh toán cần gửi email.", null);
            return;
        }

        log.info("[CRON] Bắt đầu gửi email thông báo nộp phạt cho {} khoản phạt chưa thanh toán...", unpaidFines.size());
        int sent = 0;
        for (com.ulms.payment.entity.Fine f : unpaidFines) {
            try {
                if (f.getUser() != null && f.getUser().getEmail() != null && !f.getUser().getEmail().isBlank()) {
                    String reasonStr = f.getNote() != null ? f.getNote() : "Phí phạt vi phạm mượn sách";
                    emailService.sendFineNotificationEmail(
                            f.getUser().getEmail(),
                            f.getUser().getFullName(),
                            f.getFineId(),
                            reasonStr,
                            f.getAmount(),
                            f.getCreatedAt() != null ? f.getCreatedAt().plusDays(7) : LocalDateTime.now().plusDays(7)
                    );
                    sent++;
                }
            } catch (Exception e) {
                log.error("[CRON] Lỗi gửi email nộp phạt #{}: {}", f.getFineId(), e.getMessage());
            }
        }
        autoSystemService.recordTaskExecution("SEND_FINE_PAYMENT_EMAILS", "AUTO", null, true, "Đã gửi email thông báo nộp phạt cho " + sent + "/" + unpaidFines.size() + " khoản phạt chưa thanh toán.", null);
    }

    /**
     * TÁC VỤ 6: Tự động hủy các giao dịch thanh toán VNPay quá hạn 15 phút (PENDING)
     * - Chạy định kỳ mỗi 1 phút (fixedDelay = 60_000)
     * - Cập nhật status = 2 (FAILED / CANCELLED) cho các Payment có status = 0 và createdAt < now - 15 phút
     */
    @Scheduled(fixedDelay = 60_000)
    @Transactional
    public void autoCancelExpiredPendingPayments() {
        LocalDateTime cutoffTime = LocalDateTime.now().minusMinutes(15);
        int updated = paymentRepository.cancelExpiredPendingPayments(cutoffTime);
        if (updated > 0) {
            log.info("[CRON] Đã tự động hủy {} giao dịch thanh toán PENDING quá hạn 15 phút.", updated);
        }
    }
}
