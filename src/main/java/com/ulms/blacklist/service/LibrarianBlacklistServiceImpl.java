package com.ulms.blacklist.service;

import com.ulms.auth.entity.User;
import com.ulms.auth.repository.UserRepository;
import com.ulms.blacklist.dto.CreateBlacklistRequest;
import com.ulms.blacklist.dto.LibrarianBlacklistResponse;
import com.ulms.blacklist.dto.UnlockBlacklistRequest;
import com.ulms.blacklist.entity.Blacklist;
import com.ulms.blacklist.repository.BlacklistRepository;
import com.ulms.exception.ApiException;
import com.ulms.notification.entity.Notification;
import com.ulms.notification.repository.NotificationRepository;
import com.ulms.payment.entity.Fine;
import com.ulms.payment.repository.FineRepository;
import com.ulms.reservation.entity.BorrowRecord;
import com.ulms.reservation.repository.BorrowRecordRepository;
import com.ulms.util.PageResponse;
import com.ulms.util.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class LibrarianBlacklistServiceImpl implements LibrarianBlacklistService {

    private final BlacklistRepository blacklistRepository;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;
    private final BorrowRecordRepository borrowRecordRepository;
    private final FineRepository fineRepository;
    private final SecurityUtil securityUtil;
    private final com.ulms.membership.repository.SettingRepository settingRepository;
    private final com.ulms.util.EmailService emailService;

    private int getBlacklistOverdueDaysLimit() {
        try {
            com.ulms.membership.entity.Setting setting = settingRepository.findBySettingKey("BLACKLIST_OVERDUE_DAYS_LIMIT");
            if (setting != null && setting.getSettingValue() != null) {
                return Integer.parseInt(setting.getSettingValue().trim());
            }
        } catch (Exception ignored) {}
        return 14;
    }

    private java.math.BigDecimal getBlacklistFineLimit() {
        try {
            com.ulms.membership.entity.Setting setting = settingRepository.findBySettingKey("BLACKLIST_FINE_LIMIT");
            if (setting != null && setting.getSettingValue() != null) {
                return new java.math.BigDecimal(setting.getSettingValue().trim());
            }
        } catch (Exception ignored) {}
        return new java.math.BigDecimal("100000");
    }

    @Override
    public PageResponse<LibrarianBlacklistResponse> getBlacklists(Boolean isActive, String keyword, Integer page, Integer size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Blacklist> blacklistPage = blacklistRepository.searchBlacklistForLibrarian(isActive, keyword, pageable);

        List<LibrarianBlacklistResponse> list = new ArrayList<>();
        for (Blacklist b : blacklistPage.getContent()) {
            LibrarianBlacklistResponse res = new LibrarianBlacklistResponse();
            res.setBlacklistId(b.getBlacklistId());
            if (b.getUser() != null) {
                res.setUserId(b.getUser().getUserId());
                res.setUserName(b.getUser().getFullName());
                res.setUserEmail(b.getUser().getEmail());
                res.setUserPhone(b.getUser().getPhone());
            }
            res.setReason(b.getReason());
            res.setCreatedByType(b.getCreatedByType());
            if (b.getCreatedByUser() != null) {
                res.setCreatedByUserId(b.getCreatedByUser().getUserId());
                res.setCreatedByUserName(b.getCreatedByUser().getFullName());
            }
            res.setIsActive(b.getIsActive());
            res.setUnlockedAt(b.getUnlockedAt());
            if (b.getUnlockedBy() != null) {
                res.setUnlockedByUserId(b.getUnlockedBy().getUserId());
                res.setUnlockedByUserName(b.getUnlockedBy().getFullName());
            }
            res.setCreatedAt(b.getCreatedAt());
            list.add(res);
        }

        return new PageResponse<>(list, blacklistPage.getNumber(), blacklistPage.getSize(), blacklistPage.getTotalElements());
    }

    @Transactional
    @Override
    public void addBlacklist(CreateBlacklistRequest request) {
        if (request == null || request.getUserId() == null) {
            throw new ApiException("Vui lòng chọn độc giả cần thêm vào danh sách hạn chế");
        }
        if (request.getReason() == null || request.getReason().isBlank()) {
            throw new ApiException("Vui lòng nhập lý do thêm vào danh sách hạn chế");
        }

        User user = userRepository.findById(request.getUserId())
                .orElseThrow(() -> new ApiException("Không tìm thấy độc giả #" + request.getUserId()));

        Blacklist activeBlacklist = blacklistRepository.findTopByUser_UserIdAndIsActiveTrue(user.getUserId());
        User librarian = securityUtil.getCurrentUser();
        String newReason = request.getReason().trim();
        String truncatedReason = newReason.length() > 250 ? newReason.substring(0, 247) + "..." : newReason;

        if (activeBlacklist != null) {
            // NẾU CÓ DỮ LIỆU SẴN (Đang bị Blacklist) -> CẬP NHẬT LÝ DO VÀO ĐÓ
            activeBlacklist.setReason(truncatedReason);
            activeBlacklist.setCreatedByType((byte) 2); // 2: MANUAL
            activeBlacklist.setCreatedByUser(librarian);
            activeBlacklist.setIsActive(true);
            blacklistRepository.save(activeBlacklist);

            // Gửi thông báo cập nhật cho Độc giả
            Notification notification = new Notification();
            notification.setUser(user);
            String manualTitle = "Tài khoản bị cập nhật lý do hạn chế: " + newReason;
            notification.setTitle(safeTitle(manualTitle));
            notification.setType((byte) 1);
            notification.setIsRead(false);
            notificationRepository.save(notification);
        } else {
            // NẾU CHƯA CÓ DỮ LIỆU SẴN -> TẠO MỚI
            Blacklist blacklist = new Blacklist();
            blacklist.setUser(user);
            blacklist.setReason(truncatedReason);
            blacklist.setCreatedByType((byte) 2); // 2: MANUAL
            blacklist.setCreatedByUser(librarian);
            blacklist.setIsActive(true);
            blacklistRepository.save(blacklist);

            // Gửi thông báo cho Độc giả
            Notification notification = new Notification();
            notification.setUser(user);
            String manualTitle = "Tài khoản bị hạn chế mượn sách. Lý do: " + newReason;
            notification.setTitle(safeTitle(manualTitle));
            notification.setType((byte) 1);
            notification.setIsRead(false);
            notificationRepository.save(notification);
        }

        // Tự động gửi email thông báo Blacklist cho độc giả
        if (user.getEmail() != null && !user.getEmail().isBlank()) {
            emailService.sendBlacklistNotificationEmail(user.getEmail(), user.getFullName(), truncatedReason, LocalDateTime.now());
        }
    }

    @Transactional
    @Override
    public void unlockBlacklist(Long blacklistId, UnlockBlacklistRequest request) {
        Blacklist blacklist = blacklistRepository.findById(blacklistId)
                .orElseThrow(() -> new ApiException("Không tìm thấy bản ghi danh sách hạn chế #" + blacklistId));

        if (!Boolean.TRUE.equals(blacklist.getIsActive())) {
            throw new ApiException("Bản ghi này đã được mở khóa trước đó");
        }

        User librarian = securityUtil.getCurrentUser();

        blacklist.setIsActive(false);
        blacklist.setUnlockedAt(LocalDateTime.now());
        blacklist.setUnlockedBy(librarian);
        blacklistRepository.save(blacklist);

        // Gửi thông báo cho Độc giả
        if (blacklist.getUser() != null) {
            Notification notification = new Notification();
            notification.setUser(blacklist.getUser());
            notification.setTitle(safeTitle("Tài khoản của bạn đã được thủ thư mở khóa khỏi danh sách hạn chế mượn sách."));
            notification.setType((byte) 1);
            notification.setIsRead(false);
            notificationRepository.save(notification);
        }
    }

    @Transactional
    @Override
    public int scanAndBlacklistViolators() {
        LocalDateTime now = LocalDateTime.now();
        int overdueDaysLimit = getBlacklistOverdueDaysLimit();
        LocalDateTime overdueThreshold = now.minusDays(overdueDaysLimit);
        java.math.BigDecimal fineLimit = getBlacklistFineLimit();
        int addedCount = 0;
        int updatedCount = 0;

        // Map userId -> thông tin vi phạm
        Map<Long, List<String>> userViolations = new LinkedHashMap<>();
        Map<Long, User> userMap = new HashMap<>();

        // 1. Quét các phiếu mượn quá hạn (today - due_date > BLACKLIST_OVERDUE_DAYS_LIMIT) chưa trả
        List<BorrowRecord> overdueRecords = borrowRecordRepository.findByStatusInAndDueDateLessThan(
                List.of((byte) 1, (byte) 3), overdueThreshold);

        for (BorrowRecord br : overdueRecords) {
            if (br.getUser() != null) {
                Long uid = br.getUser().getUserId();
                userMap.put(uid, br.getUser());
                long overdueDays = ChronoUnit.DAYS.between(br.getDueDate().toLocalDate(), now.toLocalDate());
                userViolations.computeIfAbsent(uid, k -> new ArrayList<>())
                        .add("Mượn sách quá hạn " + overdueDays + " ngày chưa trả (Phiếu #" + br.getBorrowId() + ", vượt ngưỡng " + overdueDaysLimit + " ngày)");
            }
        }

        // 2. Quét các khoản phạt chưa thanh toán (status = 0) và kiểm tra nếu nợ phạt vượt quá BLACKLIST_FINE_LIMIT
        List<Fine> unpaidFines = fineRepository.findByStatus((byte) 0);
        Map<Long, java.math.BigDecimal> userFineSum = new HashMap<>();
        Map<Long, List<Fine>> userFinesMap = new HashMap<>();

        for (Fine f : unpaidFines) {
            if (f.getUser() != null) {
                Long uid = f.getUser().getUserId();
                userMap.put(uid, f.getUser());
                java.math.BigDecimal amt = f.getAmount() != null ? f.getAmount() : java.math.BigDecimal.ZERO;
                userFineSum.put(uid, userFineSum.getOrDefault(uid, java.math.BigDecimal.ZERO).add(amt));
                userFinesMap.computeIfAbsent(uid, k -> new ArrayList<>()).add(f);
            }
        }

        for (Map.Entry<Long, java.math.BigDecimal> entry : userFineSum.entrySet()) {
            Long uid = entry.getKey();
            java.math.BigDecimal totalUnpaid = entry.getValue();
            if (totalUnpaid.compareTo(fineLimit) >= 0) {
                int countFines = userFinesMap.get(uid) != null ? userFinesMap.get(uid).size() : 1;
                userViolations.computeIfAbsent(uid, k -> new ArrayList<>())
                        .add("Nợ tiền phạt chưa thanh toán " + totalUnpaid.stripTrailingZeros().toPlainString() + " VNĐ (" + countFines + " khoản phạt, vượt ngưỡng quy định " + fineLimit.stripTrailingZeros().toPlainString() + " VNĐ)");
            }
        }

        // 3. Tiến hành thêm mới hoặc cập nhật Blacklist cho các user vi phạm
        for (Map.Entry<Long, List<String>> entry : userViolations.entrySet()) {
            Long userId = entry.getKey();
            User user = userMap.get(userId);
            String combinedReason = "Hệ thống tự động: " + String.join("; ", entry.getValue());
            if (combinedReason.length() > 250) {
                combinedReason = combinedReason.substring(0, 247) + "...";
            }

            Blacklist activeBlacklist = blacklistRepository.findTopByUser_UserIdAndIsActiveTrue(userId);
            if (activeBlacklist != null) {
                // ĐÃ CÓ DỮ LIỆU SẴN (Đang bị Blacklist) -> CẬP NHẬT LÝ DO MỚI NHẤT
                activeBlacklist.setReason(combinedReason);
                activeBlacklist.setCreatedByType((byte) 1); // 1: AUTO
                activeBlacklist.setIsActive(true);
                blacklistRepository.save(activeBlacklist);
                updatedCount++;
            } else {
                // CHƯA CÓ DỮ LIỆU SẴN -> TẠO MỚI BẢN GHI
                Blacklist blacklist = new Blacklist();
                blacklist.setUser(user);
                blacklist.setReason(combinedReason);
                blacklist.setCreatedByType((byte) 1); // 1: AUTO (Hệ thống quét tự động)
                blacklist.setCreatedByUser(null); // Hệ thống thực hiện
                blacklist.setIsActive(true);
                blacklistRepository.save(blacklist);

                // Gửi thông báo đến độc giả
                Notification notification = new Notification();
                notification.setUser(user);
                notification.setTitle(safeTitle("Tài khoản bị hạn chế do vi phạm: " + combinedReason));
                notification.setType((byte) 1);
                notification.setIsRead(false);
                notificationRepository.save(notification);

                addedCount++;
            }

            // Tự động gửi email thông báo khi quét ra Blacklist mới hoặc cập nhật vi phạm
            if (user != null && user.getEmail() != null && !user.getEmail().isBlank()) {
                emailService.sendBlacklistNotificationEmail(user.getEmail(), user.getFullName(), combinedReason, now);
            }
        }

        return addedCount + updatedCount;
    }

    private String safeTitle(String title) {
        if (title == null) return "";
        return title.length() > 150 ? title.substring(0, 147) + "..." : title;
    }
}
