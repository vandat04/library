package com.ulms.report.service;

import com.ulms.auth.repository.UserRepository;
import com.ulms.blacklist.repository.BlacklistRepository;
import com.ulms.book.repository.BookCopyRepository;
import com.ulms.book.repository.BookRepository;
import com.ulms.membership.entity.MembershipPlan;
import com.ulms.membership.repository.MembershipPlanRepository;
import com.ulms.membership.repository.UserMembershipRepository;
import com.ulms.payment.entity.Payment;
import com.ulms.payment.repository.FineRepository;
import com.ulms.payment.repository.PaymentRepository;
import com.ulms.report.dto.*;
import com.ulms.reservation.repository.BorrowDetailRepository;
import com.ulms.reservation.repository.BorrowRecordRepository;
import com.ulms.reservation.repository.ReservationRepository;
import com.ulms.util.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminReportServiceImpl implements AdminReportService {

    private final UserRepository userRepository;
    private final BookRepository bookRepository;
    private final BookCopyRepository bookCopyRepository;
    private final BorrowRecordRepository borrowRecordRepository;
    private final BorrowDetailRepository borrowDetailRepository;
    private final ReservationRepository reservationRepository;
    private final FineRepository fineRepository;
    private final PaymentRepository paymentRepository;
    private final UserMembershipRepository userMembershipRepository;
    private final MembershipPlanRepository membershipPlanRepository;
    private final BlacklistRepository blacklistRepository;

    @Override
    public AdminDashboardResponse getDashboard() {
        LocalDateTime startOfMonth = LocalDate.now().withDayOfMonth(1).atStartOfDay();

        Long totalUsers = userRepository.count();
        Long newUsersThisMonth = userRepository.countByCreatedAtGreaterThanEqual(startOfMonth);
        Long activeLibrarians = userRepository.countByRole_RoleId((byte) 2);
        Long activeMembers = userMembershipRepository.countTotalActiveMemberships();
        Integer blacklistedUsers = blacklistRepository.countByIsActiveTrue();

        Long totalBooks = bookRepository.count();
        Long totalBookCopies = bookCopyRepository.count();
        LocalDateTime now = LocalDateTime.now();
        Integer activeBorrows = borrowRecordRepository.countActiveBorrowsNotOverdue(now);
        Integer overdueCount = borrowRecordRepository.countOverdueBorrows(now);
        Integer pendingReservations = reservationRepository.countByStatus((byte) 0);

        BigDecimal totalRevenueThisMonth = paymentRepository.sumTotalRevenueSince(startOfMonth);
        BigDecimal fineRevenueThisMonth = paymentRepository.sumRevenueByTypeSince((byte) 1, startOfMonth);
        BigDecimal membershipRevenueThisMonth = paymentRepository.sumRevenueByTypeSince((byte) 2, startOfMonth);

        BigDecimal allTimeFineRevenue = fineRepository.sumAmountByStatus((byte) 1);
        BigDecimal allTimeMembershipRevenue = paymentRepository.sumRevenueByType((byte) 2);
        BigDecimal allTimeTotalRevenue = (allTimeFineRevenue != null ? allTimeFineRevenue : BigDecimal.ZERO)
                .add(allTimeMembershipRevenue != null ? allTimeMembershipRevenue : BigDecimal.ZERO);

        return AdminDashboardResponse.builder()
                .totalUsers(totalUsers != null ? totalUsers : 0L)
                .newUsersThisMonth(newUsersThisMonth != null ? newUsersThisMonth : 0L)
                .activeLibrarians(activeLibrarians != null ? activeLibrarians : 0L)
                .activeMembers(activeMembers != null ? activeMembers : 0L)
                .blacklistedUsers(blacklistedUsers != null ? blacklistedUsers : 0)
                .totalBooks(totalBooks != null ? totalBooks : 0L)
                .totalBookCopies(totalBookCopies != null ? totalBookCopies : 0L)
                .activeBorrows(activeBorrows != null ? activeBorrows : 0)
                .overdueCount(overdueCount != null ? overdueCount : 0)
                .pendingReservations(pendingReservations != null ? pendingReservations : 0)
                .totalRevenueThisMonth(totalRevenueThisMonth != null ? totalRevenueThisMonth : BigDecimal.ZERO)
                .fineRevenueThisMonth(fineRevenueThisMonth != null ? fineRevenueThisMonth : BigDecimal.ZERO)
                .membershipRevenueThisMonth(membershipRevenueThisMonth != null ? membershipRevenueThisMonth : BigDecimal.ZERO)
                .allTimeTotalRevenue(allTimeTotalRevenue)
                .allTimeFineRevenue(allTimeFineRevenue != null ? allTimeFineRevenue : BigDecimal.ZERO)
                .allTimeMembershipRevenue(allTimeMembershipRevenue != null ? allTimeMembershipRevenue : BigDecimal.ZERO)
                .build();
    }

    @Override
    public PageResponse<AdminPaymentReportResponse> getPaymentReport(
            Long userId,
            Byte paymentType,
            Byte paymentMethod,
            Byte status,
            LocalDateTime fromDate,
            LocalDateTime toDate,
            String keyword,
            int page,
            int size) {
        // Tự động quét và hủy các giao dịch PENDING quá hạn 15 phút
        try {
            paymentRepository.cancelExpiredPendingPayments(LocalDateTime.now().minusMinutes(15));
        } catch (Exception ignored) {}

        Pageable pageable = PageRequest.of(page, size);
        Page<Payment> pageResult = paymentRepository.searchPaymentForAdmin(
                userId,
                paymentType,
                paymentMethod,
                status,
                fromDate,
                toDate,
                (keyword != null && !keyword.trim().isEmpty()) ? keyword.trim() : null,
                pageable
        );

        List<AdminPaymentReportResponse> content = pageResult.getContent().stream()
                .map(this::mapPaymentToResponse)
                .toList();

        return new PageResponse<>(
                content,
                pageResult.getNumber(),
                pageResult.getSize(),
                pageResult.getTotalElements()
        );
    }

    @Override
    public List<AdminTopBookResponse> getTopBorrowedBooks(LocalDateTime fromDate, LocalDateTime toDate, int limit) {
        Pageable pageable = PageRequest.of(0, limit <= 0 ? 10 : limit);
        List<Object[]> rows = borrowDetailRepository.findTopBorrowedBooks(fromDate, toDate, pageable);

        List<AdminTopBookResponse> result = new ArrayList<>();
        for (Object[] r : rows) {
            result.add(AdminTopBookResponse.builder()
                    .bookId((Long) r[0])
                    .title((String) r[1])
                    .isbn((String) r[2])
                    .authorName((String) r[3])
                    .categoryName((String) r[4])
                    .borrowCount((Long) r[5])
                    .build());
        }
        return result;
    }

    @Override
    public AdminBorrowTrendResponse getBorrowTrend(LocalDateTime fromDate, LocalDateTime toDate) {
        LocalDate end = (toDate != null) ? toDate.toLocalDate() : LocalDate.now().with(TemporalAdjusters.lastDayOfMonth());
        LocalDate start = (fromDate != null) ? fromDate.toLocalDate() : LocalDate.now().withDayOfMonth(1);

        if (start.isAfter(end)) {
            LocalDate tmp = start;
            start = end;
            end = tmp;
        }

        LocalDateTime startLdt = start.atStartOfDay();
        LocalDateTime endLdt = end.atTime(LocalTime.MAX);

        List<LocalDateTime> createdDates = borrowDetailRepository.findBorrowDetailCreatedDates(startLdt, endLdt);

        Map<LocalDate, Long> countMap = new HashMap<>();
        for (LocalDateTime dt : createdDates) {
            if (dt != null) {
                LocalDate d = dt.toLocalDate();
                countMap.put(d, countMap.getOrDefault(d, 0L) + 1);
            }
        }

        List<AdminBorrowTrendResponse.BorrowTrendItem> items = new ArrayList<>();
        DateTimeFormatter dFmt = DateTimeFormatter.ofPattern("dd/MM");
        long totalBorrows = 0;
        long peakCount = 0;
        String peakDate = null;

        LocalDate curr = start;
        while (!curr.isAfter(end)) {
            long count = countMap.getOrDefault(curr, 0L);
            totalBorrows += count;
            if (count > peakCount) {
                peakCount = count;
                peakDate = curr.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
            }

            items.add(AdminBorrowTrendResponse.BorrowTrendItem.builder()
                    .date(curr.toString())
                    .label(curr.format(dFmt))
                    .borrowCount(count)
                    .build());
            curr = curr.plusDays(1);
        }

        long days = java.time.temporal.ChronoUnit.DAYS.between(start, end) + 1;
        double dailyAvg = days > 0 ? (double) totalBorrows / days : 0.0;
        dailyAvg = Math.round(dailyAvg * 10.0) / 10.0;

        return AdminBorrowTrendResponse.builder()
                .totalBorrows(totalBorrows)
                .dailyAverage(dailyAvg)
                .peakDate(peakDate != null ? peakDate : (totalBorrows > 0 ? start.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) : "—"))
                .peakCount(peakCount)
                .items(items)
                .build();
    }

    @Override
    public AdminMembershipReportResponse getMembershipReport() {
        return getMembershipReport(null, null);
    }

    @Override
    public AdminMembershipReportResponse getMembershipReport(LocalDateTime fromDate, LocalDateTime toDate) {
        LocalDate end = (toDate != null) ? toDate.toLocalDate() : LocalDate.now().with(TemporalAdjusters.lastDayOfMonth());
        LocalDate start = (fromDate != null) ? fromDate.toLocalDate() : LocalDate.now().withDayOfMonth(1);

        if (start.isAfter(end)) {
            LocalDate tmp = start;
            start = end;
            end = tmp;
        }

        LocalDateTime startLdt = (fromDate != null) ? fromDate : start.atStartOfDay();
        LocalDateTime endLdt = (toDate != null) ? toDate : end.atTime(LocalTime.MAX);

        LocalDateTime startOfMonth = LocalDate.now().withDayOfMonth(1).atStartOfDay();
        LocalDateTime soonDate = LocalDateTime.now().plusDays(30);

        Long totalActive = userMembershipRepository.countTotalActiveMemberships();
        Long newThisMonth = userMembershipRepository.countNewMembershipsThisMonth(startOfMonth);
        Long expiringSoon = userMembershipRepository.countExpiringSoonMemberships(soonDate);
        Long newInPeriod = userMembershipRepository.countNewMembershipsBetween(startLdt, endLdt);

        List<MembershipPlan> plans = membershipPlanRepository.findAll();
        List<AdminMembershipReportResponse.PlanSalesItemResponse> planItems = new ArrayList<>();

        BigDecimal totalPeriodRevenue = BigDecimal.ZERO;
        long totalPeriodSales = 0;

        for (MembershipPlan p : plans) {
            Long activeUsers = userMembershipRepository.countActiveUsersByPlanId(p.getPlanId());
            Long sold = paymentRepository.countSalesByPlanIdBetween(p.getPlanId(), startLdt, endLdt);
            BigDecimal revenue = paymentRepository.sumRevenueByPlanIdBetween(p.getPlanId(), startLdt, endLdt);

            if (revenue != null) {
                totalPeriodRevenue = totalPeriodRevenue.add(revenue);
            }
            if (sold != null) {
                totalPeriodSales += sold;
            }

            planItems.add(AdminMembershipReportResponse.PlanSalesItemResponse.builder()
                    .planId(p.getPlanId())
                    .planName(p.getName())
                    .activeUserCount(activeUsers != null ? activeUsers : 0L)
                    .soldCount(sold != null ? sold : 0L)
                    .totalRevenue(revenue != null ? revenue : BigDecimal.ZERO)
                    .revenuePercentage(0.0)
                    .build());
        }

        if (totalPeriodRevenue.compareTo(BigDecimal.ZERO) > 0) {
            for (AdminMembershipReportResponse.PlanSalesItemResponse item : planItems) {
                double pct = item.getTotalRevenue()
                        .multiply(BigDecimal.valueOf(100))
                        .divide(totalPeriodRevenue, 1, java.math.RoundingMode.HALF_UP)
                        .doubleValue();
                item.setRevenuePercentage(pct);
            }
        }

        List<Payment> memberPayments = paymentRepository.findSuccessfulMembershipPaymentsBetween(startLdt, endLdt);
        Map<LocalDate, BigDecimal> dailyRevenueMap = new HashMap<>();
        Map<LocalDate, Long> dailyCountMap = new HashMap<>();

        for (Payment p : memberPayments) {
            if (p.getCreatedAt() != null) {
                LocalDate d = p.getCreatedAt().toLocalDate();
                dailyRevenueMap.put(d, dailyRevenueMap.getOrDefault(d, BigDecimal.ZERO).add(p.getAmount() != null ? p.getAmount() : BigDecimal.ZERO));
                dailyCountMap.put(d, dailyCountMap.getOrDefault(d, 0L) + 1);
            }
        }

        List<AdminMembershipReportResponse.MembershipDailyTrendItem> dailyTrends = new ArrayList<>();
        DateTimeFormatter dFmt = DateTimeFormatter.ofPattern("dd/MM");
        LocalDate curr = start;
        while (!curr.isAfter(end)) {
            BigDecimal rev = dailyRevenueMap.getOrDefault(curr, BigDecimal.ZERO);
            long cnt = dailyCountMap.getOrDefault(curr, 0L);

            dailyTrends.add(AdminMembershipReportResponse.MembershipDailyTrendItem.builder()
                    .date(curr.toString())
                    .label(curr.format(dFmt))
                    .revenue(rev)
                    .transactionCount(cnt)
                    .build());
            curr = curr.plusDays(1);
        }

        return AdminMembershipReportResponse.builder()
                .totalActiveMemberships(totalActive != null ? totalActive : 0L)
                .newMembershipsThisMonth(newThisMonth != null ? newThisMonth : 0L)
                .expiringSoon(expiringSoon != null ? expiringSoon : 0L)
                .newMembershipsInPeriod(newInPeriod != null ? newInPeriod : 0L)
                .totalPeriodRevenue(totalPeriodRevenue)
                .totalPeriodSales(totalPeriodSales)
                .revenueByPlan(planItems)
                .dailyTrends(dailyTrends)
                .build();
    }

    @Override
    public AdminRevenueChartResponse getRevenueChart(String fromDateStr, String toDateStr, String groupBy) {
        String mode = (groupBy != null && !groupBy.isBlank()) ? groupBy.toUpperCase().trim() : "DAILY";
        if (!mode.equals("DAILY") && !mode.equals("MONTHLY") && !mode.equals("QUARTERLY")) {
            mode = "DAILY";
        }

        LocalDate end = LocalDate.now().with(TemporalAdjusters.lastDayOfMonth());
        LocalDate start;
        if (mode.equals("MONTHLY")) {
            start = end.minusMonths(11).withDayOfMonth(1);
        } else if (mode.equals("QUARTERLY")) {
            start = end.minusYears(2).withDayOfMonth(1);
        } else {
            start = LocalDate.now().withDayOfMonth(1);
        }

        if (fromDateStr != null && !fromDateStr.isBlank()) {
            try {
                start = LocalDate.parse(fromDateStr.trim().substring(0, 10));
            } catch (Exception ignored) {}
        }
        if (toDateStr != null && !toDateStr.isBlank()) {
            try {
                end = LocalDate.parse(toDateStr.trim().substring(0, 10));
            } catch (Exception ignored) {}
        }

        if (start.isAfter(end)) {
            LocalDate tmp = start;
            start = end;
            end = tmp;
        }

        LocalDateTime startLdt = start.atStartOfDay();
        LocalDateTime endLdt = end.atTime(LocalTime.MAX);

        List<Payment> payments = paymentRepository.findSuccessfulPaymentsBetween(startLdt, endLdt);

        // Chuẩn bị danh sách buckets theo mode
        java.util.Map<String, RevenueChartItem> bucketMap = new java.util.LinkedHashMap<>();
        java.time.format.DateTimeFormatter dFmt = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy");

        if (mode.equals("DAILY")) {
            LocalDate curr = start;
            while (!curr.isAfter(end)) {
                String key = curr.toString();
                String label = curr.format(dFmt);
                bucketMap.put(key, RevenueChartItem.builder()
                        .timeBucket(key)
                        .label(label)
                        .fineRevenue(BigDecimal.ZERO)
                        .membershipRevenue(BigDecimal.ZERO)
                        .depositRevenue(BigDecimal.ZERO)
                        .totalRevenue(BigDecimal.ZERO)
                        .transactionCount(0L)
                        .build());
                curr = curr.plusDays(1);
            }
        } else if (mode.equals("MONTHLY")) {
            LocalDate curr = start.withDayOfMonth(1);
            LocalDate endMonth = end.withDayOfMonth(1);
            while (!curr.isAfter(endMonth)) {
                String key = curr.format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM"));
                String label = "Tháng " + curr.getMonthValue() + "/" + curr.getYear();
                bucketMap.put(key, RevenueChartItem.builder()
                        .timeBucket(key)
                        .label(label)
                        .fineRevenue(BigDecimal.ZERO)
                        .membershipRevenue(BigDecimal.ZERO)
                        .depositRevenue(BigDecimal.ZERO)
                        .totalRevenue(BigDecimal.ZERO)
                        .transactionCount(0L)
                        .build());
                curr = curr.plusMonths(1);
            }
        } else { // QUARTERLY
            LocalDate curr = start.withDayOfMonth(1);
            while (!curr.isAfter(end)) {
                int q = (curr.getMonthValue() - 1) / 3 + 1;
                String key = curr.getYear() + "-Q" + q;
                String label = "Quý " + q + "/" + curr.getYear();
                if (!bucketMap.containsKey(key)) {
                    bucketMap.put(key, RevenueChartItem.builder()
                            .timeBucket(key)
                            .label(label)
                            .fineRevenue(BigDecimal.ZERO)
                            .membershipRevenue(BigDecimal.ZERO)
                            .depositRevenue(BigDecimal.ZERO)
                            .totalRevenue(BigDecimal.ZERO)
                            .transactionCount(0L)
                            .build());
                }
                curr = curr.plusMonths(3);
            }
        }

        BigDecimal totalFine = BigDecimal.ZERO;
        BigDecimal totalMembership = BigDecimal.ZERO;
        BigDecimal totalDeposit = BigDecimal.ZERO;
        BigDecimal allTotal = BigDecimal.ZERO;
        long totalTx = 0;

        for (Payment p : payments) {
            LocalDateTime pTime = p.getCreatedAt() != null ? p.getCreatedAt() : p.getPaidAt();
            if (pTime == null) continue;

            String key;
            if (mode.equals("DAILY")) {
                key = pTime.toLocalDate().toString();
            } else if (mode.equals("MONTHLY")) {
                key = pTime.format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM"));
            } else {
                int q = (pTime.getMonthValue() - 1) / 3 + 1;
                key = pTime.getYear() + "-Q" + q;
            }

            RevenueChartItem item = bucketMap.get(key);
            if (item == null) {
                String label = key;
                if (mode.equals("DAILY")) label = pTime.format(dFmt);
                item = RevenueChartItem.builder()
                        .timeBucket(key)
                        .label(label)
                        .fineRevenue(BigDecimal.ZERO)
                        .membershipRevenue(BigDecimal.ZERO)
                        .depositRevenue(BigDecimal.ZERO)
                        .totalRevenue(BigDecimal.ZERO)
                        .transactionCount(0L)
                        .build();
                bucketMap.put(key, item);
            }

            BigDecimal amount = p.getAmount() != null ? p.getAmount() : BigDecimal.ZERO;
            if (p.getPaymentType() != null) {
                if (p.getPaymentType() == 1) { // 1: FINE
                    item.setFineRevenue(item.getFineRevenue().add(amount));
                    item.setTotalRevenue(item.getTotalRevenue().add(amount));
                    item.setTransactionCount(item.getTransactionCount() + 1);
                    totalFine = totalFine.add(amount);
                    allTotal = allTotal.add(amount);
                    totalTx++;
                } else if (p.getPaymentType() == 2) { // 2: MEMBERSHIP
                    item.setMembershipRevenue(item.getMembershipRevenue().add(amount));
                    item.setTotalRevenue(item.getTotalRevenue().add(amount));
                    item.setTransactionCount(item.getTransactionCount() + 1);
                    totalMembership = totalMembership.add(amount);
                    allTotal = allTotal.add(amount);
                    totalTx++;
                }
            }
        }

        BigDecimal peakRevenue = BigDecimal.ZERO;
        String peakBucket = null;

        for (RevenueChartItem it : bucketMap.values()) {
            if (it.getTotalRevenue().compareTo(peakRevenue) > 0) {
                peakRevenue = it.getTotalRevenue();
                peakBucket = it.getLabel();
            }
        }

        return AdminRevenueChartResponse.builder()
                .fromDate(start.toString())
                .toDate(end.toString())
                .groupBy(mode)
                .totalRevenue(allTotal)
                .totalFineRevenue(totalFine)
                .totalMembershipRevenue(totalMembership)
                .totalDepositRevenue(totalDeposit)
                .totalTransactions(totalTx)
                .peakRevenue(peakRevenue)
                .peakTimeBucket(peakBucket)
                .chartData(new ArrayList<>(bucketMap.values()))
                .build();
    }

    private AdminPaymentReportResponse mapPaymentToResponse(Payment p) {
        return AdminPaymentReportResponse.builder()
                .paymentId(p.getPaymentId())
                .userId(p.getUser() != null ? p.getUser().getUserId() : null)
                .userFullName(p.getUser() != null ? p.getUser().getFullName() : null)
                .userEmail(p.getUser() != null ? p.getUser().getEmail() : null)
                .paymentType(p.getPaymentType())
                .borrowRecordId(p.getBorrowRecord() != null ? p.getBorrowRecord().getBorrowId() : null)
                .fineId(p.getFine() != null ? p.getFine().getFineId() : null)
                .membershipPlanId(p.getMembershipPlan() != null ? p.getMembershipPlan().getPlanId() : null)
                .membershipPlanName(p.getMembershipPlan() != null ? p.getMembershipPlan().getName() : null)
                .amount(p.getAmount())
                .paymentMethod(p.getPaymentMethod())
                .txnRef(p.getTxnRef())
                .gatewayTxnNo(p.getGatewayTxnNo())
                .status(p.getStatus())
                .note(p.getNote())
                .paidAt(p.getPaidAt())
                .createdAt(p.getCreatedAt())
                .build();
    }
}
