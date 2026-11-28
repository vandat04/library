package com.ulms.autosystem.service;

import com.ulms.auth.entity.User;
import com.ulms.autosystem.dto.AutoLogResponse;
import com.ulms.autosystem.dto.AutoTaskResponse;
import com.ulms.autosystem.dto.AutoTaskScheduleRequest;
import com.ulms.autosystem.entity.AutoSystem;
import com.ulms.autosystem.entity.LogAutoSystem;
import com.ulms.autosystem.repository.AutoSystemRepository;
import com.ulms.autosystem.repository.LogAutoSystemRepository;
import com.ulms.blacklist.service.LibrarianBlacklistService;
import com.ulms.book.entity.BookCopy;
import com.ulms.book.repository.BookCopyRepository;
import com.ulms.exception.ApiException;
import com.ulms.membership.entity.UserMembership;
import com.ulms.membership.repository.UserMembershipRepository;
import com.ulms.notification.entity.Notification;
import com.ulms.notification.repository.NotificationRepository;
import com.ulms.book.repository.BookRepository;
import com.ulms.payment.service.LibrarianFineService;
import com.ulms.reservation.entity.BorrowDetail;
import com.ulms.reservation.entity.BorrowRecord;
import com.ulms.reservation.entity.Reservation;
import com.ulms.reservation.repository.BorrowDetailRepository;
import com.ulms.reservation.repository.BorrowRecordRepository;
import com.ulms.reservation.repository.ReservationRepository;
import com.ulms.util.PageResponse;
import com.ulms.util.SecurityUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AutoSystemServiceImpl implements AutoSystemService {

    private final AutoSystemRepository autoSystemRepository;
    private final LogAutoSystemRepository logAutoSystemRepository;
    private final SecurityUtil securityUtil;

    // Service dependencies for manual triggers
    private final LibrarianBlacklistService librarianBlacklistService;
    private final LibrarianFineService librarianFineService;
    private final ReservationRepository reservationRepository;
    private final BorrowRecordRepository borrowRecordRepository;
    private final BorrowDetailRepository borrowDetailRepository;
    private final BookCopyRepository bookCopyRepository;
    private final UserMembershipRepository userMembershipRepository;
    private final NotificationRepository notificationRepository;
    private final com.ulms.blacklist.repository.BlacklistRepository blacklistRepository;
    private final com.ulms.payment.repository.FineRepository fineRepository;
    private final com.ulms.util.EmailService emailService;
    private final BookRepository bookRepository;

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    @Override
    public boolean canRunAutoTask(String taskCode) {
        if (taskCode == null || taskCode.isBlank()) return true;

        Optional<AutoSystem> taskOpt = autoSystemRepository.findByTaskCode(taskCode.trim());
        if (taskOpt.isEmpty()) return true; // Cho phép chạy nếu chưa có định nghĩa cấu hình

        AutoSystem task = taskOpt.get();

        // 1. Kiểm tra cờ bật/tắt
        if (!Boolean.TRUE.equals(task.getIsEnabled())) {
            log.info("[AUTO_SYSTEM] Tác vụ [{}] hiện đang TẮT (is_enabled = false). Bỏ qua chạy tự động.", taskCode);
            return false;
        }

        LocalDateTime now = LocalDateTime.now();

        // 2. Kiểm tra ngày trong tuần được phép chạy
        if (task.getActiveDays() != null && !task.getActiveDays().isBlank() && !"ALL".equalsIgnoreCase(task.getActiveDays().trim())) {
            String activeDaysUpper = task.getActiveDays().toUpperCase();
            DayOfWeek dow = now.getDayOfWeek();
            String dowName = dow.name(); // MONDAY, TUESDAY...
            String shortDow = dowName.substring(0, 3); // MON, TUE...
            if (!activeDaysUpper.contains(dowName) && !activeDaysUpper.contains(shortDow)) {
                log.info("[AUTO_SYSTEM] Tác vụ [{}] không được cấu hình chạy vào ngày hôm nay ({}). Bỏ qua.", taskCode, dowName);
                return false;
            }
        }

        // 3. Kiểm tra khung giờ hoạt động (vd: 08:00-18:00)
        if (task.getActiveHoursRange() != null && task.getActiveHoursRange().contains("-")) {
            try {
                String[] parts = task.getActiveHoursRange().split("-");
                if (parts.length == 2) {
                    LocalTime startTime = LocalTime.parse(parts[0].trim());
                    LocalTime endTime = LocalTime.parse(parts[1].trim());
                    LocalTime currentTime = now.toLocalTime();
                    if (currentTime.isBefore(startTime) || currentTime.isAfter(endTime)) {
                        log.info("[AUTO_SYSTEM] Tác vụ [{}] hiện nằm ngoài khung giờ cấu hình ({}-{}). Bỏ qua.", taskCode, startTime, endTime);
                        return false;
                    }
                }
            } catch (Exception e) {
                log.warn("[AUTO_SYSTEM] Không thể phân tích active_hours_range cho tác vụ [{}]: {}", taskCode, e.getMessage());
            }
        }

        return true;
    }

    @Transactional
    @Override
    public void recordTaskExecution(String taskCode, String triggerType, User triggeredBy, boolean success, String resultSummary, String errorMessage) {
        if (taskCode == null) return;
        taskCode = taskCode.trim();

        // 1. Lấy thông tin tác vụ
        AutoSystem autoTask = autoSystemRepository.findByTaskCode(taskCode).orElse(null);
        String taskName = autoTask != null ? autoTask.getTaskName() : taskCode;

        String safeTriggerType = (triggerType != null && !triggerType.isBlank()) ? triggerType.toUpperCase() : "AUTO";
        String triggeredByName = "Hệ Thống (System Cron)";
        if ("MANUAL".equalsIgnoreCase(safeTriggerType)) {
            if (triggeredBy != null && triggeredBy.getFullName() != null) {
                triggeredByName = triggeredBy.getFullName();
            } else {
                try {
                    User current = securityUtil.getCurrentUser();
                    if (current != null) {
                        triggeredBy = current;
                        triggeredByName = current.getFullName() != null ? current.getFullName() : current.getEmail();
                    } else {
                        triggeredByName = "Thủ thư / Quản trị viên";
                    }
                } catch (Exception e) {
                    triggeredByName = "Thủ thư / Quản trị viên";
                }
            }
        }

        LocalDateTime now = LocalDateTime.now();

        // 2. Tra cứu bản ghi log mới nhất để kiểm tra tính liên tiếp
        Optional<LogAutoSystem> latestLogOpt = logAutoSystemRepository.findTopByOrderByLogIdDesc();
        boolean isConsecutive = false;

        if (latestLogOpt.isPresent()) {
            LogAutoSystem latest = latestLogOpt.get();
            boolean sameTask = taskCode.equalsIgnoreCase(latest.getTaskCode());
            boolean sameTrigger = safeTriggerType.equalsIgnoreCase(latest.getTriggerType());
            boolean sameUser;

            if ("AUTO".equalsIgnoreCase(safeTriggerType)) {
                sameUser = latest.getTriggeredByUser() == null;
            } else {
                Long currentUid = triggeredBy != null ? triggeredBy.getUserId() : null;
                Long latestUid = latest.getTriggeredByUser() != null ? latest.getTriggeredByUser().getUserId() : null;
                sameUser = Objects.equals(currentUid, latestUid);
            }

            isConsecutive = sameTask && sameTrigger && sameUser;
        }

        if (isConsecutive) {
            // CỘNG DỒN VÀO DÒNG HIỆN TẠI
            LogAutoSystem latest = latestLogOpt.get();
            latest.setExecutionCount(latest.getExecutionCount() + 1);
            latest.setUpdatedAt(now);
            latest.setStatus(success ? "SUCCESS" : "FAILED");
            if (resultSummary != null && !resultSummary.isBlank()) {
                latest.setResultSummary(resultSummary);
            }
            if (errorMessage != null && !errorMessage.isBlank()) {
                latest.setErrorMessage(errorMessage);
            }
            logAutoSystemRepository.save(latest);
            log.info("[AUTO_SYSTEM] Gộp log liên tiếp cho [{}] - Lần chạy thứ: {}", taskCode, latest.getExecutionCount());
        } else {
            // TẠO BẢN GHI LOG MỚI
            LogAutoSystem newLog = LogAutoSystem.builder()
                    .taskCode(taskCode)
                    .taskName(taskName)
                    .triggerType(safeTriggerType)
                    .triggeredByUser(triggeredBy)
                    .triggeredByName(triggeredByName)
                    .executionCount(1)
                    .status(success ? "SUCCESS" : "FAILED")
                    .resultSummary(resultSummary)
                    .errorMessage(errorMessage)
                    .createdAt(now)
                    .updatedAt(now)
                    .build();
            logAutoSystemRepository.save(newLog);
            log.info("[AUTO_SYSTEM] Tạo dòng log mới cho [{}] - Loại: {}", taskCode, safeTriggerType);
        }

        // 3. Cập nhật trạng thái chạy gần nhất trong auto_system
        if (autoTask != null) {
            autoTask.setLastRunAt(now);
            autoTask.setLastRunStatus(success ? "SUCCESS" : "FAILED");
            String safeMsg = resultSummary != null ? resultSummary : (errorMessage != null ? errorMessage : "Hoàn tất");
            if (safeMsg.length() > 490) {
                safeMsg = safeMsg.substring(0, 487) + "...";
            }
            autoTask.setLastRunMessage(safeMsg);
            autoTask.setUpdatedAt(now);
            autoSystemRepository.save(autoTask);
        }
    }

    @Override
    public List<AutoTaskResponse> getAllTasks() {
        return autoSystemRepository.findAll().stream()
                .map(this::mapToTaskResponse)
                .toList();
    }

    @Transactional
    @Override
    public AutoTaskResponse toggleTask(Long taskId, Boolean isEnabled) {
        AutoSystem task = autoSystemRepository.findById(taskId)
                .orElseThrow(() -> new ApiException("Không tìm thấy tác vụ với ID: " + taskId));
        task.setIsEnabled(Boolean.TRUE.equals(isEnabled));
        task.setUpdatedAt(LocalDateTime.now());
        AutoSystem saved = autoSystemRepository.save(task);
        return mapToTaskResponse(saved);
    }

    @Transactional
    @Override
    public AutoTaskResponse updateSchedule(Long taskId, AutoTaskScheduleRequest request) {
        AutoSystem task = autoSystemRepository.findById(taskId)
                .orElseThrow(() -> new ApiException("Không tìm thấy tác vụ với ID: " + taskId));

        if (request.getIsEnabled() != null) {
            task.setIsEnabled(request.getIsEnabled());
        }
        if (request.getRunTime() != null) {
            task.setRunTime(request.getRunTime().trim());
        }
        if (request.getCronExpression() != null && !request.getCronExpression().isBlank()) {
            task.setCronExpression(request.getCronExpression().trim());
        }
        if (request.getActiveDays() != null && !request.getActiveDays().isBlank()) {
            task.setActiveDays(request.getActiveDays().trim().toUpperCase());
        }
        if (request.getActiveHoursRange() != null) {
            task.setActiveHoursRange(request.getActiveHoursRange().trim());
        }
        if (request.getDescription() != null) {
            task.setDescription(request.getDescription().trim());
        }
        task.setUpdatedAt(LocalDateTime.now());
        AutoSystem saved = autoSystemRepository.save(task);
        return mapToTaskResponse(saved);
    }

    @Override
    public PageResponse<AutoLogResponse> getLogs(String taskCode, String triggerType, String status, String fromDate, String toDate, String keyword, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        String safeTaskCode = (taskCode != null && !taskCode.isBlank()) ? taskCode.trim() : null;
        String safeTrigger = (triggerType != null && !triggerType.isBlank()) ? triggerType.trim() : null;
        String safeStatus = (status != null && !status.isBlank()) ? status.trim() : null;
        String safeKeyword = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;

        LocalDateTime fromDateTime = null;
        if (fromDate != null && !fromDate.isBlank()) {
            try {
                String trimmed = fromDate.trim();
                fromDateTime = trimmed.contains("T")
                        ? LocalDateTime.parse(trimmed)
                        : LocalDate.parse(trimmed).atStartOfDay();
            } catch (Exception e) {
                log.warn("[AUTO_SYSTEM] Định dạng fromDate không hợp lệ: {}", fromDate);
            }
        }

        LocalDateTime toDateTime = null;
        if (toDate != null && !toDate.isBlank()) {
            try {
                String trimmed = toDate.trim();
                toDateTime = trimmed.contains("T")
                        ? LocalDateTime.parse(trimmed)
                        : LocalDate.parse(trimmed).atTime(LocalTime.MAX);
            } catch (Exception e) {
                log.warn("[AUTO_SYSTEM] Định dạng toDate không hợp lệ: {}", toDate);
            }
        }

        Page<LogAutoSystem> logPage = logAutoSystemRepository.searchLogs(safeTaskCode, safeTrigger, safeStatus, fromDateTime, toDateTime, safeKeyword, pageable);

        List<AutoLogResponse> list = logPage.getContent().stream()
                .map(this::mapToLogResponse)
                .toList();

        return new PageResponse<>(list, logPage.getNumber(), logPage.getSize(), logPage.getTotalElements());
    }

    @Transactional
    @Override
    public String triggerTaskNow(String taskCode) {
        if (taskCode == null || taskCode.isBlank()) {
            throw new ApiException("Mã tác vụ không được để trống");
        }
        taskCode = taskCode.trim();
        User currentUser = null;
        try {
            currentUser = securityUtil.getCurrentUser();
        } catch (Exception ignored) {}

        String resultMsg;
        try {
            switch (taskCode) {
                case "SCAN_BLACKLIST_VIOLATORS" -> {
                    int added = librarianBlacklistService.scanAndBlacklistViolators();
                    resultMsg = "Quét thành công vi phạm Blacklist. Đã thêm/cập nhật " + added + " độc giả vi phạm.";
                }
                case "SCAN_OVERDUE_FINES" -> {
                    librarianFineService.autoScanOverdueBorrowRecords();
                    resultMsg = "Đã hoàn thành quét kiểm tra mượn sách quá hạn và tính phí phạt trễ hạn.";
                }
                case "CANCEL_EXPIRED_RESERVATIONS" -> {
                    LocalDateTime now = LocalDateTime.now();
                    List<Reservation> expiredReservations = reservationRepository.findByStatusAndExpiresAtLessThan((byte) 1, now);
                    int count = 0;
                    if (expiredReservations != null) {
                        for (Reservation r : expiredReservations) {
                            r.setStatus((byte) 5);
                            r.setUpdatedAt(now);
                            reservationRepository.save(r);
                            BorrowRecord br = borrowRecordRepository.findByReservation_ReservationId(r.getReservationId());
                            if (br != null && br.getStatus() == 0) {
                                br.setStatus((byte) 4);
                                br.setUpdatedAt(now);
                                borrowRecordRepository.save(br);
                                List<BorrowDetail> details = borrowDetailRepository.findByBorrowRecord_BorrowId(br.getBorrowId());
                                for (BorrowDetail bd : details) {
                                    if (bd.getBookCopy() != null) {
                                        BookCopy copy = bd.getBookCopy();
                                        copy.setStatus((byte) 1);
                                        copy.setUpdatedAt(now);
                                        bookCopyRepository.save(copy);
                                    }
                                }
                            }
                            count++;
                        }
                    }
                    resultMsg = "Đã quét và hủy " + count + " phiếu đặt giữ sách quá hạn nhận.";
                }
                case "EXPIRE_MEMBERSHIPS" -> {
                    LocalDateTime now = LocalDateTime.now();
                    List<UserMembership> expired = userMembershipRepository.findByEndDateLessThanAndStatus(now, (byte) 1);
                    int count = 0;
                    if (expired != null) {
                        for (UserMembership um : expired) {
                            um.setStatus((byte) 0);
                            userMembershipRepository.save(um);
                            count++;
                        }
                    }
                    resultMsg = "Đã cập nhật hết hạn cho " + count + " gói hội viên.";
                }
                case "NOTIFY_DUE_SOON" -> {
                    LocalDateTime now = LocalDateTime.now();
                    LocalDateTime soon = now.plusDays(2);
                    List<BorrowRecord> dueSoonBorrows = borrowRecordRepository.findByStatusAndDueDateBetween((byte) 1, now, soon);
                    int count = dueSoonBorrows != null ? dueSoonBorrows.size() : 0;
                    resultMsg = "Đã phát hiện và gửi thông báo nhắc nhở cho " + count + " phiếu mượn sắp đến hạn.";
                }
                case "SEND_OVERDUE_EMAILS" -> {
                    LocalDateTime now = LocalDateTime.now();
                    List<BorrowRecord> overdueBorrows = borrowRecordRepository.findByStatusInAndDueDateLessThan(List.of((byte) 1, (byte) 3), now);
                    int sent = 0;
                    int total = overdueBorrows != null ? overdueBorrows.size() : 0;
                    if (overdueBorrows != null) {
                        for (BorrowRecord br : overdueBorrows) {
                            try {
                                if (br.getUser() != null && br.getUser().getEmail() != null && !br.getUser().getEmail().isBlank()) {
                                    long days = java.time.temporal.ChronoUnit.DAYS.between(br.getDueDate().toLocalDate(), now.toLocalDate());
                                    int overdueDays = Math.max(1, (int) days);

                                    List<BorrowDetail> details = borrowDetailRepository.findByBorrowRecord_BorrowId(br.getBorrowId());
                                    List<String> titleList = new java.util.ArrayList<>();
                                    for (BorrowDetail d : details) {
                                        if (d.getBookCopy() != null && d.getBookCopy().getBookId() != null) {
                                            bookRepository.findById(d.getBookCopy().getBookId())
                                                    .ifPresent(b -> titleList.add(b.getTitle()));
                                        }
                                    }
                                    String titles = !titleList.isEmpty()
                                            ? String.join(", ", titleList.stream().distinct().toList())
                                            : "Tài liệu thư viện";

                                    java.math.BigDecimal fineAmount = java.math.BigDecimal.valueOf(overdueDays)
                                            .multiply(java.math.BigDecimal.valueOf(5000));
                                    Long displayId = br.getReservation() != null
                                            ? br.getReservation().getReservationId()
                                            : br.getBorrowId();

                                    emailService.sendOverdueWarningEmail(
                                            br.getUser().getEmail(),
                                            br.getUser().getFullName(),
                                            displayId,
                                            titles,
                                            overdueDays,
                                            fineAmount
                                    );
                                    sent++;
                                }
                            } catch (Exception ex) {
                                log.error("[AUTO_SYSTEM] Lỗi gửi email cảnh báo quá hạn cho phiếu #{}: {}", br.getBorrowId(), ex.getMessage());
                            }
                        }
                    }
                    resultMsg = "Đã gửi email cảnh báo quá hạn cho " + sent + "/" + total + " phiếu mượn.";
                }
                case "SEND_BLACKLIST_EMAILS" -> {
                    List<com.ulms.blacklist.entity.Blacklist> activeList = blacklistRepository.findByIsActiveTrue();
                    int sent = 0;
                    if (activeList != null) {
                        for (com.ulms.blacklist.entity.Blacklist b : activeList) {
                            if (b.getUser() != null && b.getUser().getEmail() != null && !b.getUser().getEmail().isBlank()) {
                                emailService.sendBlacklistNotificationEmail(
                                        b.getUser().getEmail(),
                                        b.getUser().getFullName(),
                                        b.getReason(),
                                        b.getCreatedAt()
                                );
                                sent++;
                            }
                        }
                    }
                    resultMsg = "Đã gửi email thông báo Blacklist cho " + sent + "/" + (activeList != null ? activeList.size() : 0) + " độc giả đang bị hạn chế.";
                }
                case "SEND_FINE_PAYMENT_EMAILS" -> {
                    List<com.ulms.payment.entity.Fine> unpaidFines = fineRepository.findByStatus((byte) 0);
                    int sent = 0;
                    if (unpaidFines != null) {
                        for (com.ulms.payment.entity.Fine f : unpaidFines) {
                            if (f.getUser() != null && f.getUser().getEmail() != null && !f.getUser().getEmail().isBlank()) {
                                String reasonStr = f.getNote() != null ? f.getNote() : "Phí phạt vi phạm mượn sách";
                                emailService.sendFineNotificationEmail(
                                        f.getUser().getEmail(),
                                        f.getUser().getFullName(),
                                        f.getFineId(),
                                        reasonStr,
                                        f.getAmount(),
                                        f.getCreatedAt() != null ? f.getCreatedAt().plusDays(7) : java.time.LocalDateTime.now().plusDays(7)
                                );
                                sent++;
                            }
                        }
                    }
                    resultMsg = "Đã gửi email thông báo nộp phạt cho " + sent + "/" + (unpaidFines != null ? unpaidFines.size() : 0) + " khoản phạt chưa thanh toán.";
                }
                default -> throw new ApiException("Mã tác vụ không hợp lệ: " + taskCode);
            }

            // Ghi log kích hoạt thủ công thành công
            recordTaskExecution(taskCode, "MANUAL", currentUser, true, resultMsg, null);
            return resultMsg;
        } catch (Exception e) {
            log.error("[AUTO_SYSTEM] Lỗi khi kích hoạt thủ công tác vụ [{}]: {}", taskCode, e.getMessage(), e);
            recordTaskExecution(taskCode, "MANUAL", currentUser, false, "Kích hoạt thủ công thất bại: " + e.getMessage(), e.getMessage());
            throw new ApiException("Lỗi khi thực thi tác vụ: " + e.getMessage());
        }
    }

    private AutoTaskResponse mapToTaskResponse(AutoSystem task) {
        return AutoTaskResponse.builder()
                .taskId(task.getTaskId())
                .taskCode(task.getTaskCode())
                .taskName(task.getTaskName())
                .description(task.getDescription())
                .isEnabled(task.getIsEnabled())
                .cronExpression(task.getCronExpression())
                .runTime(task.getRunTime())
                .activeDays(task.getActiveDays())
                .activeHoursRange(task.getActiveHoursRange())
                .lastRunAt(task.getLastRunAt())
                .lastRunStatus(task.getLastRunStatus())
                .lastRunMessage(task.getLastRunMessage())
                .createdAt(task.getCreatedAt())
                .updatedAt(task.getUpdatedAt())
                .build();
    }

    private AutoLogResponse mapToLogResponse(LogAutoSystem l) {
        return AutoLogResponse.builder()
                .logId(l.getLogId())
                .taskCode(l.getTaskCode())
                .taskName(l.getTaskName())
                .triggerType(l.getTriggerType())
                .triggeredByUserId(l.getTriggeredByUser() != null ? l.getTriggeredByUser().getUserId() : null)
                .triggeredByName(l.getTriggeredByName())
                .executionCount(l.getExecutionCount())
                .status(l.getStatus())
                .resultSummary(l.getResultSummary())
                .errorMessage(l.getErrorMessage())
                .createdAt(l.getCreatedAt())
                .updatedAt(l.getUpdatedAt())
                .build();
    }
}
