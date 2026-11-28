package com.ulms.reservation.service;

import com.ulms.auth.entity.User;
import com.ulms.book.entity.Book;
import com.ulms.book.entity.BookCopy;
import com.ulms.book.repository.BookCopyRepository;
import com.ulms.book.repository.BookRepository;
import com.ulms.exception.ApiException;
import com.ulms.membership.entity.MembershipPlan;
import com.ulms.membership.entity.UserMembership;
import com.ulms.membership.repository.UserMembershipRepository;
import com.ulms.notification.entity.Notification;
import com.ulms.notification.repository.NotificationRepository;
import com.ulms.reservation.dto.*;
import com.ulms.reservation.entity.BorrowDetail;
import com.ulms.reservation.entity.BorrowRecord;
import com.ulms.reservation.entity.Reservation;
import com.ulms.reservation.entity.ReservationDetail;
import com.ulms.reservation.repository.BorrowDetailRepository;
import com.ulms.reservation.repository.BorrowRecordRepository;
import com.ulms.reservation.repository.ReservationDetailRepository;
import com.ulms.reservation.repository.ReservationRepository;
import com.ulms.util.PageResponse;
import com.ulms.util.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import com.ulms.payment.entity.Fine;
import com.ulms.payment.entity.Payment;
import com.ulms.payment.repository.FineRepository;
import com.ulms.payment.repository.PaymentRepository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class LibrarianReservationServiceImpl implements LibrarianReservationService {

    private final ReservationRepository reservationRepository;
    private final ReservationDetailRepository reservationDetailRepository;
    private final BorrowRecordRepository borrowRecordRepository;
    private final BorrowDetailRepository borrowDetailRepository;
    private final BookCopyRepository bookCopyRepository;
    private final BookRepository bookRepository;
    private final UserMembershipRepository userMembershipRepository;
    private final NotificationRepository notificationRepository;
    private final FineRepository fineRepository;
    private final PaymentRepository paymentRepository;
    private final com.ulms.blacklist.repository.BlacklistRepository blacklistRepository;
    private final com.ulms.payment.service.PaymentService paymentService;
    private final com.ulms.auth.repository.UserRepository userRepository;
    private final com.ulms.membership.repository.SettingRepository settingRepository;
    private final com.ulms.util.EmailService emailService;
    private final SecurityUtil securityUtil;

    private int getDefaultBorrowDays() {
        try {
            com.ulms.membership.entity.Setting setting = settingRepository.findBySettingKey("DEFAULT_BORROW_DAYS");
            if (setting != null && setting.getSettingValue() != null) {
                return Integer.parseInt(setting.getSettingValue().trim());
            }
        } catch (Exception e) {
            // fallback
        }
        return 14;
    }

    private int getReservationHoldDays() {
        try {
            com.ulms.membership.entity.Setting setting = settingRepository.findBySettingKey("RESERVATION_HOLD_DAYS");
            if (setting != null && setting.getSettingValue() != null) {
                return Integer.parseInt(setting.getSettingValue().trim());
            }
        } catch (Exception e) {
            // fallback
        }
        return 3;
    }

    @Override
    public PageResponse<LibrarianReservationListResponse> getReservations(Byte status, String keyword, Integer page, Integer size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Reservation> reservationPage = reservationRepository.searchReservationsForLibrarian(status, keyword, pageable);

        List<LibrarianReservationListResponse> list = new ArrayList<>();
        for (Reservation r : reservationPage.getContent()) {
            LibrarianReservationListResponse item = new LibrarianReservationListResponse();
            item.setReservationId(r.getReservationId());
            if (r.getUser() != null) {
                item.setUserId(r.getUser().getUserId());
                item.setReaderName(r.getUser().getFullName());
                item.setReaderEmail(r.getUser().getEmail());
                item.setReaderPhone(r.getUser().getPhone());
            }
            item.setStatus(r.getStatus());
            item.setNote(r.getNote());
            item.setCreatedAt(r.getCreatedAt());
            item.setApprovedAt(r.getApprovedAt());
            item.setExpiresAt(r.getExpiresAt());

            BorrowRecord br = borrowRecordRepository.findByReservation_ReservationId(r.getReservationId());
            if (br != null) {
                item.setBorrowRecordId(br.getBorrowId());
            }

            List<ReservationDetail> details = reservationDetailRepository.findByReservation_ReservationId(r.getReservationId());
            item.setTotalBooks(details.size());

            int availableCount = 0;
            for (ReservationDetail d : details) {
                if (d.getBook() != null) {
                    Integer count = bookCopyRepository.countByBookIdAndStatus(d.getBook().getBookId(), (byte) 1);
                    if (count != null && count > 0) {
                        availableCount++;
                    }
                }
            }
            item.setAvailableBooks(availableCount);
            list.add(item);
        }

        return new PageResponse<>(list, reservationPage.getNumber(), reservationPage.getSize(), reservationPage.getTotalElements());
    }

    @Override
    public LibrarianReservationDetailResponse getReservationDetail(Long reservationId) {
        Reservation r = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ApiException("Không tìm thấy thông tin ticket #" + reservationId));

        LibrarianReservationDetailResponse response = new LibrarianReservationDetailResponse();
        response.setReservationId(r.getReservationId());
        response.setStatus(r.getStatus());
        response.setNote(r.getNote());
        response.setCreatedAt(r.getCreatedAt());
        response.setApprovedAt(r.getApprovedAt());
        response.setExpiresAt(r.getExpiresAt());

        User reader = r.getUser();
        if (reader != null) {
            response.setUserId(reader.getUserId());
            response.setReaderName(reader.getFullName());
            response.setReaderEmail(reader.getEmail());
            response.setReaderPhone(reader.getPhone());

            // Lấy thông tin gói hội viên
            UserMembership um = userMembershipRepository.findByUser_UserId(reader.getUserId());
            if (um != null && Byte.valueOf((byte) 1).equals(um.getStatus())
                    && (um.getEndDate() == null || um.getEndDate().isAfter(LocalDateTime.now()))
                    && um.getMembershipPlan() != null) {
                response.setMembershipPlanName(um.getMembershipPlan().getName());
                response.setDepositDiscountPct(um.getMembershipPlan().getDepositDiscountPct());
            }
        }

        // Lấy thông tin BorrowRecord nếu đã approve
        BorrowRecord br = borrowRecordRepository.findByReservation_ReservationId(r.getReservationId());
        if (br != null) {
            response.setBorrowRecordId(br.getBorrowId());
            response.setBorrowStatus(br.getStatus());
            response.setDepositStatus(br.getDepositStatus());
            response.setDepositAmount(br.getDepositAmount());
        }

        // Lấy chi tiết sách và số bản sao khả dụng thời gian thực
        List<ReservationDetail> details = reservationDetailRepository.findByReservation_ReservationId(reservationId);
        List<LibrarianReservationItemResponse> bookResponses = new ArrayList<>();

        for (ReservationDetail d : details) {
            Book book = d.getBook();
            if (book == null) continue;

            LibrarianReservationItemResponse item = new LibrarianReservationItemResponse();
            item.setReservationDetailId(d.getReservationDetailId());
            item.setBookId(book.getBookId());
            item.setTitle(book.getTitle());
            item.setCoverImageUrl(book.getCoverImageUrl());
            if (book.getAuthor() != null) {
                item.setAuthorName(book.getAuthor().getName());
            }
            item.setPrice(book.getPrice());

            Integer avail = bookCopyRepository.countByBookIdAndStatus(book.getBookId(), (byte) 1);
            int availableCopies = avail != null ? avail : 0;
            item.setAvailableCopies(availableCopies);
            item.setIsAvailable(availableCopies > 0);

            // Nếu đã tạo borrow_detail thì lấy mã barcode đã gán
            if (br != null) {
                List<BorrowDetail> borrowDetails = borrowDetailRepository.findByBorrowRecord_BorrowId(br.getBorrowId());
                for (BorrowDetail bd : borrowDetails) {
                    if (bd.getBookCopy() != null && book.getBookId().equals(bd.getBookCopy().getBookId())) {
                        item.setAssignedBarcode(bd.getBookCopy().getBarcode());
                        break;
                    }
                }
            }
            bookResponses.add(item);
        }

        response.setBooks(bookResponses);
        return response;
    }

    @Transactional
    @Override
    public void approveReservation(Long reservationId) {
        Reservation r = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ApiException("Không tìm thấy thông tin ticket #" + reservationId));

        if (r.getStatus() != 0) {
            throw new ApiException("Chỉ có thể duyệt ticket đang ở trạng thái Chờ duyệt (PENDING)");
        }

        User librarian = securityUtil.getCurrentUser();
        User reader = r.getUser();
        if (reader == null) {
            throw new ApiException("Không tìm thấy thông tin độc giả của ticket này");
        }

        List<ReservationDetail> details = reservationDetailRepository.findByReservation_ReservationId(reservationId);
        if (details.isEmpty()) {
            throw new ApiException("Ticket này không có sách để duyệt");
        }

        List<BookCopy> assignedCopies = new ArrayList<>();
        List<Book> availableBooks = new ArrayList<>();

        for (ReservationDetail d : details) {
            Book book = d.getBook();
            if (book == null) continue;

            BookCopy copy = bookCopyRepository.findFirstByBookIdAndStatus(book.getBookId(), (byte) 1);
            if (copy != null) {
                assignedCopies.add(copy);
                availableBooks.add(book);
            }
        }

        if (assignedCopies.isEmpty()) {
            throw new ApiException("Tất cả sách trong ticket này đều đã hết bản sao khả dụng trong kho! Vui lòng từ chối ticket.");
        }

        // Không thu tiền cọc theo quy định thư viện đại học: Mặc định depositAmount = 0
        BigDecimal finalDeposit = BigDecimal.ZERO;

        // 1. Tạo BorrowRecord (status = 0: PENDING, depositStatus = 0: NO_DEPOSIT)
        BorrowRecord br = new BorrowRecord();
        br.setUser(reader);
        br.setLibrarian(librarian);
        br.setReservation(r);
        br.setBorrowDate(LocalDateTime.now());
        br.setDueDate(LocalDateTime.now().plusDays(getDefaultBorrowDays()));
        br.setDepositAmount(finalDeposit);
        br.setExtensionCount((byte) 0);
        br.setStatus((byte) 0); // 0: PENDING (Chờ đến lấy sách)
        br.setDepositStatus((byte) 0); // 0: NO_DEPOSIT (Không yêu cầu tiền cọc)
        br.setNote("Đã duyệt " + assignedCopies.size() + "/" + details.size() + " cuốn sách khả dụng");
        br.setUpdatedAt(LocalDateTime.now());
        borrowRecordRepository.save(br);

        // 2. Tạo BorrowDetail và khóa BookCopy (status = 2: RESERVED)
        for (BookCopy copy : assignedCopies) {
            copy.setStatus((byte) 2);
            copy.setUpdatedAt(LocalDateTime.now());
            bookCopyRepository.save(copy);

            BorrowDetail bd = new BorrowDetail();
            bd.setBorrowRecord(br);
            bd.setBookCopy(copy);
            bd.setStatus(true);
            borrowDetailRepository.save(bd);
        }

        // 3. Cập nhật Reservation (status = 1: APPROVED)
        r.setStatus((byte) 1);
        r.setApprovedAt(LocalDateTime.now());
        r.setExpiresAt(LocalDateTime.now().plusDays(getReservationHoldDays()));
        r.setUpdatedAt(LocalDateTime.now());
        reservationRepository.save(r);

        // 4. Gửi thông báo cho Độc giả
        Notification notification = new Notification();
        notification.setUser(reader);
        notification.setTitle("Phiếu mượn #" + reservationId + " đã được duyệt thành công! Vui lòng đến quầy thư viện nhận sách trước " + r.getExpiresAt().toLocalDate());
        notification.setType((byte) 1);
        notification.setIsRead(false);
        notificationRepository.save(notification);

        // 5. Gửi email thông báo duyệt phiếu mượn cho Độc giả
        if (reader != null && reader.getEmail() != null && !reader.getEmail().isBlank()) {
            try {
                List<String> bookTitles = new ArrayList<>();
                for (ReservationDetail d : details) {
                    if (d.getBook() != null && d.getBook().getTitle() != null) {
                        bookTitles.add(d.getBook().getTitle());
                    }
                }
                String booksStr = String.join(", ", bookTitles);
                emailService.sendReservationApprovedEmail(
                        reader.getEmail(),
                        reader.getFullName(),
                        reservationId,
                        booksStr,
                        r.getExpiresAt()
                );
            } catch (Exception e) {
                System.err.println(">>> [EMAIL WARNING] Lỗi gửi email duyệt phiếu mượn #" + reservationId + ": " + e.getMessage());
            }
        }
    }

    @Transactional
    @Override
    public void rejectReservation(Long reservationId, RejectReservationRequest request) {
        Reservation r = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ApiException("Không tìm thấy thông tin ticket #" + reservationId));

        if (r.getStatus() != 0) {
            throw new ApiException("Chỉ có thể từ chối ticket đang ở trạng thái Chờ duyệt (PENDING)");
        }

        String note = (request != null && request.getNote() != null && !request.getNote().isBlank())
                ? request.getNote()
                : "Thủ thư từ chối duyệt yêu cầu mượn sách";

        r.setStatus((byte) 4); // 4: REJECTED
        r.setNote(note);
        r.setUpdatedAt(LocalDateTime.now());
        reservationRepository.save(r);

        if (r.getUser() != null) {
            Notification notification = new Notification();
            notification.setUser(r.getUser());
            notification.setTitle("Yêu cầu mượn sách #" + reservationId + " đã bị từ chối. Lý do: " + note);
            notification.setType((byte) 1);
            notification.setIsRead(false);
            notificationRepository.save(notification);
        }
    }

    @Transactional
    @Override
    public void handoverBooks(Long borrowId, HandoverRequest request) {
        BorrowRecord br = borrowRecordRepository.findById(borrowId)
                .orElseGet(() -> borrowRecordRepository.findByReservation_ReservationId(borrowId));
        if (br == null) {
            throw new ApiException("Không tìm thấy phiếu mượn #" + borrowId);
        }

        if (br.getStatus() != 0) {
            throw new ApiException("Phiếu mượn này không ở trạng thái Chờ bàn giao (PENDING)");
        }

        User librarian = securityUtil.getCurrentUser();

        int borrowDays = getDefaultBorrowDays();
        if (request != null && request.getBorrowDays() != null && request.getBorrowDays() > 0) {
            borrowDays = request.getBorrowDays();
        }

        LocalDateTime newDueDate = LocalDateTime.now().plusDays(borrowDays);
        if (request != null && request.getCustomDueDate() != null && !request.getCustomDueDate().isBlank()) {
            try {
                String dStr = request.getCustomDueDate().trim();
                if (dStr.length() == 10) {
                    newDueDate = java.time.LocalDate.parse(dStr).atTime(23, 59, 59);
                } else {
                    newDueDate = LocalDateTime.parse(dStr);
                }
            } catch (Exception ex) {
                // fallback to borrowDays
            }
        }

        if (newDueDate.isBefore(LocalDateTime.now())) {
            throw new ApiException("Hạn trả sách không hợp lệ: Phải sau thời điểm hiện tại, không được chọn ngày trong quá khứ");
        }

        // Cập nhật BorrowRecord sang BORROWING (1)
        br.setStatus((byte) 1); // 1: BORROWING
        br.setBorrowDate(LocalDateTime.now());
        br.setDueDate(newDueDate);
        br.setLibrarian(librarian);
        if (request != null && request.getNote() != null && !request.getNote().isBlank()) {
            br.setNote(request.getNote());
        }
        br.setUpdatedAt(LocalDateTime.now());
        borrowRecordRepository.save(br);

        // Cập nhật Reservation sang COMPLETED (2)
        Reservation r = br.getReservation();
        if (r != null) {
            r.setStatus((byte) 2); // 2: COMPLETED
            r.setUpdatedAt(LocalDateTime.now());
            reservationRepository.save(r);
        }

        // Bắn thông báo bàn giao thành công
        if (br.getUser() != null) {
            Long displayId = br.getReservation() != null ? br.getReservation().getReservationId() : br.getBorrowId();
            Notification notification = new Notification();
            notification.setUser(br.getUser());
            notification.setTitle("Bạn đã nhận sách thành công cho phiếu mượn #" + displayId + ". Hạn trả sách: " + br.getDueDate().toLocalDate());
            notification.setType((byte) 1);
            notification.setIsRead(false);
            notificationRepository.save(notification);
        }
    }

    @Transactional
    @Override
    public void updateBorrowDueDate(Long borrowId, UpdateDueDateRequest request) {
        BorrowRecord br = borrowRecordRepository.findById(borrowId)
                .orElseGet(() -> borrowRecordRepository.findByReservation_ReservationId(borrowId));
        if (br == null) {
            throw new ApiException("Không tìm thấy phiếu mượn #" + borrowId);
        }

        if (br.getStatus() == 2 || br.getStatus() == 4) { // 2: RETURNED, 4: CANCELLED
            throw new ApiException("Không thể thay đổi hạn trả cho phiếu mượn đã hoàn tất trả sách hoặc đã hủy");
        }

        LocalDateTime newDueDate;
        if (request.getNewDueDate() != null && !request.getNewDueDate().isBlank()) {
            String dStr = request.getNewDueDate().trim();
            if (dStr.length() == 10) {
                newDueDate = java.time.LocalDate.parse(dStr).atTime(23, 59, 59);
            } else {
                newDueDate = LocalDateTime.parse(dStr);
            }
        } else if (request.getBorrowDays() != null && request.getBorrowDays() > 0) {
            LocalDateTime baseDate = br.getDueDate() != null && br.getDueDate().isAfter(LocalDateTime.now())
                    ? br.getDueDate()
                    : LocalDateTime.now();
            newDueDate = baseDate.plusDays(request.getBorrowDays());
        } else {
            throw new ApiException("Vui lòng chọn số ngày mượn hoặc ngày hết hạn mới");
        }

        if (newDueDate.isBefore(LocalDateTime.now())) {
            throw new ApiException("Hạn trả sách mới không hợp lệ: Phải sau thời điểm hiện tại, không được chọn ngày trong quá khứ");
        }

        br.setDueDate(newDueDate);
        LocalDateTime now = LocalDateTime.now();

        // Cập nhật trạng thái nếu thời hạn mới kéo dài qua thời điểm hiện tại
        if (br.getStatus() == 3 && newDueDate.isAfter(now)) {
            br.setStatus((byte) 1); // 1: BORROWING
        } else if (br.getStatus() == 1 && newDueDate.isBefore(now)) {
            br.setStatus((byte) 3); // 3: OVERDUE
        }

        if (request.getReason() != null && !request.getReason().isBlank()) {
            String note = (br.getNote() != null ? br.getNote() + " | " : "") + "Điều chỉnh hạn trả: " + request.getReason();
            br.setNote(note);
        }
        br.setUpdatedAt(now);
        borrowRecordRepository.save(br);

        // Gửi thông báo đến độc giả
        if (br.getUser() != null) {
            Long displayId = br.getReservation() != null ? br.getReservation().getReservationId() : br.getBorrowId();
            Notification notification = new Notification();
            notification.setUser(br.getUser());
            notification.setTitle("Hạn trả sách của phiếu mượn #" + displayId + " đã được điều chỉnh thành ngày: " + newDueDate.toLocalDate());
            notification.setType((byte) 1);
            notification.setIsRead(false);
            notificationRepository.save(notification);
        }
    }

    @Override
    public void sendOverdueEmail(Long borrowId) {
        BorrowRecord br = borrowRecordRepository.findById(borrowId)
                .orElseGet(() -> borrowRecordRepository.findByReservation_ReservationId(borrowId));
        if (br == null) {
            throw new ApiException("Không tìm thấy phiếu mượn #" + borrowId);
        }

        LocalDateTime now = LocalDateTime.now();
        boolean isOverdue = br.getStatus() == 3 || (br.getStatus() == 1 && br.getDueDate() != null && br.getDueDate().isBefore(now));
        if (!isOverdue) {
            throw new ApiException("Phiếu mượn này chưa quá hạn, không thể gửi email cảnh báo quá hạn");
        }

        if (br.getUser() == null || br.getUser().getEmail() == null || br.getUser().getEmail().isBlank()) {
            throw new ApiException("Độc giả không có địa chỉ email hợp lệ trong hệ thống");
        }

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

        BigDecimal fineAmount = BigDecimal.valueOf(overdueDays).multiply(BigDecimal.valueOf(5000));
        Long displayId = br.getReservation() != null ? br.getReservation().getReservationId() : br.getBorrowId();

        emailService.sendOverdueWarningEmail(
                br.getUser().getEmail(),
                br.getUser().getFullName(),
                displayId,
                titles,
                overdueDays,
                fineAmount
        );
    }

    @Override
    public PageResponse<BorrowRecordListResponse> getBorrowRecords(Byte status, Byte depositStatus, String keyword, Integer page, Integer size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<BorrowRecord> pageResult = borrowRecordRepository.searchBorrowRecordsForLibrarian(status, depositStatus, keyword, pageable);

        List<BorrowRecordListResponse> list = new ArrayList<>();
        for (BorrowRecord br : pageResult.getContent()) {
            BorrowRecordListResponse item = new BorrowRecordListResponse();
            item.setBorrowId(br.getBorrowId());
            item.setReservationId(br.getReservation() != null ? br.getReservation().getReservationId() : null);
            if (br.getUser() != null) {
                item.setUserId(br.getUser().getUserId());
                item.setUserName(br.getUser().getFullName());
            }
            if (br.getLibrarian() != null) {
                item.setLibrarianId(br.getLibrarian().getUserId());
                item.setLibrarianName(br.getLibrarian().getFullName());
            }
            item.setBorrowDate(br.getBorrowDate());
            item.setDueDate(br.getDueDate());
            item.setDepositAmount(br.getDepositAmount());
            item.setExtensionCount(br.getExtensionCount());
            item.setStatus(br.getStatus());
            item.setDepositStatus(br.getDepositStatus());
            item.setNote(br.getNote());
            item.setCreatedAt(br.getCreatedAt());
            list.add(item);
        }

        return new PageResponse<>(list, pageResult.getNumber(), pageResult.getSize(), pageResult.getTotalElements());
    }

    @Override
    public BorrowRecordResponse getBorrowRecordDetail(Long borrowId) {
        BorrowRecord br = borrowRecordRepository.findById(borrowId)
                .orElseGet(() -> borrowRecordRepository.findByReservation_ReservationId(borrowId));
        if (br == null) {
            throw new ApiException("Không tìm thấy thông tin phiếu mượn #" + borrowId);
        }

        BorrowRecordResponse response = new BorrowRecordResponse();
        response.setBorrowId(br.getBorrowId());
        response.setReservationId(br.getReservation() != null ? br.getReservation().getReservationId() : null);
        if (br.getUser() != null) {
            response.setUserId(br.getUser().getUserId());
            response.setUserName(br.getUser().getFullName());
        }
        if (br.getLibrarian() != null) {
            response.setLibrarianId(br.getLibrarian().getUserId());
            response.setLibrarianName(br.getLibrarian().getFullName());
        }
        response.setBorrowDate(br.getBorrowDate());
        response.setDueDate(br.getDueDate());
        response.setDepositAmount(br.getDepositAmount());
        response.setExtensionCount(br.getExtensionCount());
        response.setStatus(br.getStatus());
        response.setDepositStatus(br.getDepositStatus());
        response.setNote(br.getNote());
        response.setCreatedAt(br.getCreatedAt());

        List<BorrowDetail> details = borrowDetailRepository.findByBorrowRecord_BorrowId(br.getBorrowId());
        List<BorrowDetailResponse> detailResponses = new ArrayList<>();
        for (BorrowDetail bd : details) {
            BorrowDetailResponse bdr = new BorrowDetailResponse();
            bdr.setDetailId(bd.getDetailId());
            bdr.setBorrowId(br.getBorrowId());
            if (bd.getBookCopy() != null) {
                bdr.setCopyId(bd.getBookCopy().getCopyId());
                bdr.setBarcode(bd.getBookCopy().getBarcode());
                Book b = bookRepository.findById(bd.getBookCopy().getBookId()).orElse(null);
                if (b != null) {
                    bdr.setBookId(b.getBookId());
                    bdr.setBookTitle(b.getTitle());
                    bdr.setPrice(b.getPrice());
                    bdr.setCoverImageUrl(b.getCoverImageUrl());
                    if (b.getAuthor() != null) {
                        bdr.setAuthorName(b.getAuthor().getName());
                    }
                }
            }
            bdr.setStatus(bd.getStatus());
            bdr.setReturnDate(bd.getReturnDate());
            bdr.setReturnStatus(bd.getReturnStatus());
            bdr.setNote(bd.getNote());
            detailResponses.add(bdr);
        }
        response.setListBorrowDetail(detailResponses);

        return response;
    }

    @Transactional
    @Override
    public void returnBooks(Long borrowId, ReturnBookRequest request) {
        BorrowRecord br = borrowRecordRepository.findById(borrowId)
                .orElseGet(() -> borrowRecordRepository.findByReservation_ReservationId(borrowId));
        if (br == null) {
            throw new ApiException("Không tìm thấy phiếu mượn #" + borrowId);
        }

        if (br.getStatus() != 1 && br.getStatus() != 3) {
            throw new ApiException("Phiếu mượn không ở trạng thái đang mượn hoặc quá hạn để trả sách");
        }

        List<BorrowDetail> details = borrowDetailRepository.findByBorrowRecord_BorrowId(br.getBorrowId());
        if (details.isEmpty()) {
            throw new ApiException("Không tìm thấy chi tiết sách của phiếu mượn #" + borrowId);
        }

        LocalDateTime now = LocalDateTime.now();
        User reader = br.getUser();

        // 1. Cập nhật chi tiết từng cuốn sách
        for (BorrowDetail bd : details) {
            BookCopy copy = bd.getBookCopy();
            if (copy == null) continue;

            bd.setReturnDate(now);
            bd.setStatus(false);

            CopyReturnItemRequest itemReq = null;
            if (request != null && request.getItems() != null) {
                for (CopyReturnItemRequest item : request.getItems()) {
                    if (copy.getCopyId().equals(item.getCopyId())) {
                        itemReq = item;
                        break;
                    }
                }
            }

            Byte returnStatus = (itemReq != null && itemReq.getReturnStatus() != null) ? itemReq.getReturnStatus() : (byte) 1;
            bd.setReturnStatus(returnStatus);
            if (itemReq != null && itemReq.getDamageNote() != null) {
                bd.setNote(itemReq.getDamageNote());
            }

            // Cập nhật trạng thái BookCopy
            if (returnStatus == 1) { // 1: GOOD
                copy.setStatus((byte) 1); // 1: AVAILABLE
            } else if (returnStatus == 2) { // 2: DAMAGED
                copy.setStatus((byte) 3); // 3: DAMAGED
            } else if (returnStatus == 3) { // 3: LOST
                copy.setStatus((byte) 4); // 4: LOST
            }
            copy.setUpdatedAt(now);
            bookCopyRepository.save(copy);
            borrowDetailRepository.save(bd);

            // Nếu hỏng hoặc mất và có fineAmount -> tạo bản ghi Fine riêng
            if (itemReq != null && (returnStatus == 2 || returnStatus == 3)) {
                BigDecimal fineAmt = itemReq.getFineAmount();
                if ((fineAmt == null || fineAmt.compareTo(BigDecimal.ZERO) <= 0) && returnStatus == 3) {
                    BigDecimal bookPrice = BigDecimal.ZERO;
                    Book b = bookRepository.findById(copy.getBookId()).orElse(null);
                    if (b != null && b.getPrice() != null) {
                        bookPrice = b.getPrice();
                    }
                    int mult = 3;
                    try {
                        com.ulms.membership.entity.Setting multSetting = settingRepository.findBySettingKey("DAMAGED_BOOK_FINE_MULTIPLIER");
                        if (multSetting != null && multSetting.getSettingValue() != null) {
                            mult = Integer.parseInt(multSetting.getSettingValue().trim());
                        }
                    } catch (Exception ignored) {}
                    fineAmt = bookPrice.multiply(BigDecimal.valueOf(mult));
                }

                if (fineAmt != null && fineAmt.compareTo(BigDecimal.ZERO) > 0) {
                    Fine fine = new Fine();
                    fine.setBorrowRecord(br);
                    fine.setUser(reader);
                    fine.setBookCopy(copy);
                    fine.setAmount(fineAmt);
                    fine.setReason(returnStatus); // 2: DAMAGED, 3: LOST
                    fine.setStatus((byte) 0); // 0: UNPAID
                    fine.setNote(itemReq.getDamageNote() != null ? itemReq.getDamageNote() : (returnStatus == 2 ? "Phạt hỏng sách" : "Phạt mất sách"));
                    fine.setUpdatedAt(now);
                    Fine savedFine = fineRepository.save(fine);

                    // Gửi thông báo trong hệ thống và Email cho Độc giả khi phát sinh phí phạt do hỏng/mất sách
                    if (reader != null) {
                        try {
                            Notification fineNoti = new Notification();
                            fineNoti.setUser(reader);
                            String actionText = returnStatus == 2 ? "hư hỏng sách" : "làm mất sách";
                            fineNoti.setTitle("Bạn có khoản phạt mới #" + savedFine.getFineId() + " (" + String.format("%,.0f", fineAmt.doubleValue()) + " VNĐ) do " + actionText + ".");
                            fineNoti.setType((byte) 3); // 3: FINE
                            fineNoti.setIsRead(false);
                            notificationRepository.save(fineNoti);
                        } catch (Exception e) {
                            System.err.println(">>> [NOTIFICATION WARNING] Lỗi lưu thông báo phạt: " + e.getMessage());
                        }

                        if (reader.getEmail() != null && !reader.getEmail().isBlank()) {
                            try {
                                String reasonText = savedFine.getNote() != null && !savedFine.getNote().isBlank()
                                        ? savedFine.getNote()
                                        : (returnStatus == 2 ? "Bồi thường hư hỏng sách" : "Bồi thường làm mất sách");
                                emailService.sendFineNotificationEmail(
                                        reader.getEmail(),
                                        reader.getFullName(),
                                        savedFine.getFineId(),
                                        reasonText,
                                        savedFine.getAmount(),
                                        now.plusDays(7)
                                );
                            } catch (Exception e) {
                                System.err.println(">>> [EMAIL WARNING] Lỗi gửi email thông báo phạt: " + e.getMessage());
                            }
                        }
                    }
                }
            }
        }

        // 2. Cập nhật BorrowRecord
        br.setStatus((byte) 2); // 2: RETURNED
        if (request != null && request.getNote() != null && !request.getNote().isBlank()) {
            br.setNote(request.getNote());
        }
        br.setUpdatedAt(now);

        // 3. Hoàn trả tiền cọc độc lập (Deposit Refund)
        if (br.getDepositStatus() != null && br.getDepositStatus() == 1
                && br.getDepositAmount() != null && br.getDepositAmount().compareTo(BigDecimal.ZERO) > 0) {
            br.setDepositStatus((byte) 2); // 2: REFUNDED

            Payment refundPayment = new Payment();
            refundPayment.setUser(reader);
            refundPayment.setBorrowRecord(br);
            refundPayment.setPaymentType((byte) 4); // 4: DEPOSIT_REFUND
            refundPayment.setPaymentMethod((byte) 1); // 1: CASH (hoàn tiền mặt tại quầy)
            refundPayment.setAmount(br.getDepositAmount());
            refundPayment.setTxnRef("REFUND_" + System.currentTimeMillis());
            refundPayment.setStatus((byte) 1); // 1: SUCCESS
            refundPayment.setNote("Hoàn trả tiền cọc cho phiếu mượn #" + br.getBorrowId());
            refundPayment.setPaidAt(now);
            refundPayment.setCreatedAt(now);
            paymentRepository.save(refundPayment);
        }
        borrowRecordRepository.save(br);

        // 4. Bắn thông báo cho Độc giả
        if (reader != null) {
            Long displayId = br.getReservation() != null ? br.getReservation().getReservationId() : br.getBorrowId();
            Notification notification = new Notification();
            notification.setUser(reader);
            notification.setTitle("Phiếu mượn #" + displayId + " đã hoàn tất trả sách. Cảm ơn bạn đã sử dụng dịch vụ thư viện.");
            notification.setType((byte) 1);
            notification.setIsRead(false);
            notificationRepository.save(notification);
        }
    }

    @Override
    public LibrarianDashboardResponse getDashboardStatistics() {
        LocalDateTime now = LocalDateTime.now();

        Integer pendingReservations = reservationRepository.countByStatus((byte) 0);
        Integer activeBorrows = borrowRecordRepository.countActiveBorrowsNotOverdue(now);
        Integer overdueBorrows = borrowRecordRepository.countOverdueBorrows(now);

        Integer unpaidFinesCount = fineRepository.countByStatus((byte) 0);
        BigDecimal unpaidFineAmount = fineRepository.sumAmountByStatus((byte) 0);

        Integer activeBlacklists = blacklistRepository.countByIsActiveTrue();

        long totalBooks = bookRepository.count();
        long totalCopies = bookCopyRepository.count();
        Integer availableCopies = bookCopyRepository.countByStatus((byte) 1);

        LibrarianDashboardResponse res = new LibrarianDashboardResponse();
        res.setPendingReservations(pendingReservations != null ? pendingReservations : 0);
        res.setActiveBorrows(activeBorrows != null ? activeBorrows : 0);
        res.setOverdueBorrows(overdueBorrows != null ? overdueBorrows : 0);
        res.setUnpaidFinesCount(unpaidFinesCount != null ? unpaidFinesCount : 0);
        res.setUnpaidFineAmount(unpaidFineAmount != null ? unpaidFineAmount : BigDecimal.ZERO);
        res.setActiveBlacklists(activeBlacklists != null ? activeBlacklists : 0);
        res.setTotalBooks(totalBooks);
        res.setTotalCopies(totalCopies);
        res.setAvailableCopies(availableCopies != null ? availableCopies : 0);

        return res;
    }

    @Transactional
    @Override
    public String payDeposit(Long borrowId, Byte paymentMethod, jakarta.servlet.http.HttpServletRequest request) {
        BorrowRecord br = borrowRecordRepository.findById(borrowId)
                .orElseGet(() -> borrowRecordRepository.findByReservation_ReservationId(borrowId));
        if (br == null) {
            throw new ApiException("Không tìm thấy phiếu mượn #" + borrowId);
        }

        if (br.getDepositStatus() != null && br.getDepositStatus() == 1) {
            throw new ApiException("Phiếu mượn này đã thanh toán tiền cọc thành công!");
        }

        if (br.getStatus() != 0) {
            throw new ApiException("Chỉ có thể nộp tiền cọc khi phiếu mượn ở trạng thái Chờ bàn giao (PENDING)");
        }

        BigDecimal depositAmount = br.getDepositAmount();
        if (depositAmount == null || depositAmount.compareTo(BigDecimal.ZERO) <= 0) {
            br.setDepositStatus((byte) 1);
            br.setUpdatedAt(LocalDateTime.now());
            borrowRecordRepository.save(br);
            return "Số tiền cọc là 0đ, hệ thống đã tự động xác nhận hoàn tất tiền cọc!";
        }

        User reader = br.getUser();
        if (reader == null) {
            throw new ApiException("Không tìm thấy thông tin độc giả của phiếu mượn này");
        }

        // 1: CASH (Tiền mặt tại quầy)
        if (paymentMethod != null && paymentMethod == 1) {
            paymentService.solveDeposit(reader, br, depositAmount, (byte) 1, "CASH_LIB_" + System.currentTimeMillis());
            return "Ghi nhận nộp tiền cọc bằng tiền mặt thành công";
        }

        // 2: VNPAY (Thanh toán online VNPay)
        if (paymentMethod != null && paymentMethod == 2) {
            return paymentService.initPayment(reader, (byte) 3, depositAmount, "Thanh toan tien coc muon sach #" + borrowId, borrowId, null, null, null, request);
        }

        throw new ApiException("Phương thức thanh toán không hợp lệ (1: Tiền mặt, 2: VNPay)");
    }

    @Override
    public List<com.ulms.auth.dto.AdminUserResponse> searchReaders(String keyword, Integer limit) {
        int pageSize = (limit != null && limit > 0) ? Math.min(limit, 50) : 15;
        Pageable pageable = PageRequest.of(0, pageSize);
        Page<User> usersPage = userRepository.searchUsersForAdmin(
                (keyword != null && !keyword.trim().isEmpty()) ? keyword.trim() : null,
                null,
                (byte) 1, // 1: ACTIVE
                pageable
        );

        List<com.ulms.auth.dto.AdminUserResponse> list = new ArrayList<>();
        for (User u : usersPage.getContent()) {
            com.ulms.auth.dto.AdminUserResponse resp = new com.ulms.auth.dto.AdminUserResponse();
            resp.setUserId(u.getUserId());
            resp.setFullName(u.getFullName());
            resp.setEmail(u.getEmail());
            resp.setPhone(u.getPhone());
            resp.setAvatarUrl(u.getAvatarUrl());
            if (u.getRole() != null) {
                resp.setRoleId(u.getRole().getRoleId());
                resp.setRoleName(u.getRole().getRoleName());
            }
            resp.setStatus(u.getStatus());
            resp.setCreatedAt(u.getCreatedAt());
            list.add(resp);
        }
        return list;
    }
}
