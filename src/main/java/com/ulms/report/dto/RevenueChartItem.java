package com.ulms.report.dto;

import lombok.*;
import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RevenueChartItem {
    private String timeBucket;
    private String label;
    private BigDecimal fineRevenue;
    private BigDecimal membershipRevenue;
    private BigDecimal depositRevenue;
    private BigDecimal totalRevenue;
    private Long transactionCount;
}
