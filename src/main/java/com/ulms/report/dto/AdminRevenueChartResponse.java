package com.ulms.report.dto;

import lombok.*;
import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminRevenueChartResponse {
    private String fromDate;
    private String toDate;
    private String groupBy;
    private BigDecimal totalRevenue;
    private BigDecimal totalFineRevenue;
    private BigDecimal totalMembershipRevenue;
    private BigDecimal totalDepositRevenue;
    private Long totalTransactions;
    private BigDecimal peakRevenue;
    private String peakTimeBucket;
    private List<RevenueChartItem> chartData;
}
