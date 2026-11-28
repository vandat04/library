package com.ulms.payment.service;

import com.ulms.auth.entity.User;
import com.ulms.book.entity.Book;
import com.ulms.book.entity.BookCopy;
import com.ulms.book.repository.BookCopyRepository;
import com.ulms.book.repository.BookRepository;
import com.ulms.exception.ApiException;
import com.ulms.payment.dto.FineResponse;
import com.ulms.payment.entity.Fine;
import com.ulms.payment.repository.FineRepository;
import com.ulms.reservation.entity.BorrowRecord;
import com.ulms.util.PageResponse;
import com.ulms.util.SecurityUtil;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FineServiceImpl implements FineService {

    private final SecurityUtil securityUtil;
    private final FineRepository fineRepository;
    private final BookRepository bookRepository;
    private final BookCopyRepository bookCopyRepository;
    private final PaymentService paymentService;

    @Override
    public PageResponse<FineResponse> getListFine(Byte status, Integer page, Integer size) {

        User user = securityUtil.getCurrentUser();
        Page<Fine> fines = searchPageableFine(user.getUserId(), status, page, size);
        List<FineResponse> list = standardListFineResponse(fines);

        return new PageResponse<>(
                list,
                fines.getNumber(),
                fines.getSize(),
                fines.getTotalElements()
        );
    }


    public Page<Fine> searchPageableFine(Long userId, Byte status, Integer page, Integer size) {
        Pageable pageable = PageRequest.of(page, size);

        Page<Fine> fines = fineRepository.searchFine(
                userId,
                status,
                pageable
        );
        return fines;
    }

    public List<FineResponse> standardListFineResponse(Page<Fine> request) {
        List<FineResponse> list = new ArrayList<>();

        for (Fine f : request.getContent()) {
            FineResponse response = new FineResponse();

            response.setFineId(f.getFineId());
            if (f.getBorrowRecord() != null) {
                response.setBorrowRecordId(f.getBorrowRecord().getBorrowId());
                if (f.getBorrowRecord().getReservation() != null) {
                    response.setReservationId(f.getBorrowRecord().getReservation().getReservationId());
                }
            }

            BookCopy bookCopy = f.getBookCopy();
            if (bookCopy != null) {
                response.setBookCopyId(bookCopy.getCopyId());
                Book book = bookRepository.findById(bookCopy.getBookId()).orElse(null);
                if (book != null) {
                    response.setBookTitles(book.getTitle());
                }
            } else {
                response.setBookCopyId(null);
                response.setBookTitles(null);
            }

            response.setUserName(f.getUser().getFullName());
            response.setUserId(f.getUser().getUserId());
            response.setAmount(f.getAmount());
            response.setReason(f.getReason());
            response.setStatus(f.getStatus());
            response.setNote(f.getNote());
            response.setCreatedAt(f.getCreatedAt());
            response.setUpdatedAt(f.getUpdatedAt());

            list.add(response);
        }
        return list;
    }

    @Override
    public FineResponse getFineDetail(Long fineId) {
        User user = securityUtil.getCurrentUser();

        Fine fine = fineRepository.findById(fineId).orElse(null);
        if (fine == null || !user.getUserId().equals(fine.getUser().getUserId())) {
            throw new ApiException("Khoản nợ không khả dụng");
        }

        FineResponse fineResponse = new FineResponse();
        fineResponse.setFineId(fine.getFineId());
        if (fine.getBorrowRecord() != null) {
            fineResponse.setBorrowRecordId(fine.getBorrowRecord().getBorrowId());
            if (fine.getBorrowRecord().getReservation() != null) {
                fineResponse.setReservationId(fine.getBorrowRecord().getReservation().getReservationId());
            }
        }

        BookCopy bookCopy = fine.getBookCopy();
        if (bookCopy != null) {
            fineResponse.setBookCopyId(bookCopy.getCopyId());
            Book book = bookRepository.findById(bookCopy.getBookId()).orElse(null);
            if (book != null) {
                fineResponse.setBookTitles(book.getTitle());
            }
        } else {
            fineResponse.setBookCopyId(null);
            fineResponse.setBookTitles(null);
        }

        fineResponse.setUserName(fine.getUser().getFullName());
        fineResponse.setUserId(fine.getUser().getUserId());
        fineResponse.setAmount(fine.getAmount());
        fineResponse.setReason(fine.getReason());
        fineResponse.setStatus(fine.getStatus());
        fineResponse.setNote(fine.getNote());
        fineResponse.setCreatedAt(fine.getCreatedAt());
        fineResponse.setUpdatedAt(fine.getUpdatedAt());

        return fineResponse;
    }

    @Override
    public String purchaseFine(Byte paymentMethod, Long fineId, HttpServletRequest request) {

        User currentUser = securityUtil.getCurrentUser();
        Fine fine = fineRepository.findById(fineId).orElse(null);

        if (fine == null || currentUser == null) {
            throw new ApiException("Khoản nợ không xác định");
        }

        boolean isOwner = fine.getUser() != null && fine.getUser().getUserId().equals(currentUser.getUserId());
        boolean isStaff = currentUser.getRole() != null && (currentUser.getRole().getRoleId() == 2 || currentUser.getRole().getRoleId() == 3);

        if (!isOwner && !isStaff) {
            throw new ApiException("Khoản nợ không xác định hoặc bạn không có quyền thanh toán khoản phạt này");
        }

        // Chống thanh toán lại khoản đã trả
        if (fine.getStatus() == 1) {
            throw new ApiException("Khoản phạt này đã được thanh toán thành công trước đó");
        }

        // Khoản phạt đã được miễn giảm
        if (fine.getStatus() == 2) {
            throw new ApiException("Khoản phạt này đã được thủ thư miễn giảm, không cần thanh toán");
        }

        BigDecimal finalPrice = fine.getAmount();
        User targetUser = fine.getUser();

        // HÌNH THỨC 1: CASH TẠI QUẦY
        if (paymentMethod == 1) {
            paymentService.solveFine(targetUser, fine, finalPrice, paymentMethod, "CASH_" + LocalDateTime.now());
            return "Thanh toán khoản nợ bằng tiền mặt thành công";
        }

        // HÌNH THỨC 2: THANH TOÁN ONLINE VNPAY
        if (paymentMethod == 2) {
            return paymentService.initPayment(targetUser, (byte) 1, finalPrice, "Thanh toan khoan no " + finalPrice, null, fineId, null, null, request);
        }

        throw new ApiException("Phương thức thanh toán không được hỗ trợ");
    }

    @Transactional
    @Override
    public String purchaseBatchFines(com.ulms.payment.dto.BatchPayFineRequest request, HttpServletRequest httpRequest) {
        if (request == null || request.getFineIds() == null || request.getFineIds().isEmpty()) {
            throw new ApiException("Vui lòng chọn ít nhất một khoản phạt");
        }

        User currentUser = securityUtil.getCurrentUser();
        if (currentUser == null) {
            throw new ApiException("Bạn chưa đăng nhập");
        }

        List<Fine> fines = fineRepository.findAllById(request.getFineIds());
        if (fines.size() != request.getFineIds().size()) {
            throw new ApiException("Một số khoản phạt không tồn tại");
        }

        boolean isStaff = currentUser.getRole() != null && (currentUser.getRole().getRoleId() == 2 || currentUser.getRole().getRoleId() == 3);

        for (Fine f : fines) {
            boolean isOwner = f.getUser() != null && f.getUser().getUserId().equals(currentUser.getUserId());
            if (!isOwner && !isStaff) {
                throw new ApiException("Bạn không có quyền thanh toán khoản phạt #" + f.getFineId());
            }
            if (f.getStatus() == 1) {
                throw new ApiException("Khoản phạt #" + f.getFineId() + " đã được thanh toán");
            }
            if (f.getStatus() == 2) {
                throw new ApiException("Khoản phạt #" + f.getFineId() + " đã được miễn giảm");
            }
        }

        User targetUser = fines.get(0).getUser();
        BorrowRecord br = fines.get(0).getBorrowRecord();
        if (br == null) {
            throw new ApiException("Khoản phạt không liên kết với phiếu mượn nào");
        }
        Long borrowId = br.getBorrowId();

        for (Fine f : fines) {
            if (!targetUser.getUserId().equals(f.getUser().getUserId())) {
                throw new ApiException("Tất cả khoản phạt phải thuộc cùng một độc giả");
            }
            Long curBorrowId = f.getBorrowRecord() != null ? f.getBorrowRecord().getBorrowId() : null;
            if (!borrowId.equals(curBorrowId)) {
                throw new ApiException("Chỉ được thanh toán gộp các khoản phạt thuộc cùng Phiếu mượn #" + borrowId);
            }
        }

        BigDecimal totalAmount = BigDecimal.ZERO;
        for (Fine f : fines) {
            totalAmount = totalAmount.add(f.getAmount());
        }

        Byte paymentMethod = request.getPaymentMethod() != null ? request.getPaymentMethod() : (byte) 2;

        if (paymentMethod == 1) {
            if (!isStaff) {
                throw new ApiException("Độc giả chỉ có thể nộp tiền mặt trực tiếp tại quầy cho thủ thư");
            }
            paymentService.solveBatchFinesCash(targetUser, fines, borrowId, totalAmount, "CASH_BATCH_" + System.currentTimeMillis());
            return "Thanh toán gộp bằng tiền mặt thành công";
        }

        if (paymentMethod == 2) {
            return paymentService.initBatchFinePayment(targetUser, fines, borrowId, totalAmount, httpRequest);
        }

        throw new ApiException("Phương thức thanh toán không được hỗ trợ");
    }

}
