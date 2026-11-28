package com.ulms.report.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminBorrowTrendResponse {
    private Long totalBorrows;
    private Double dailyAverage;
    private String peakDate;
    private Long peakCount;
    private List<BorrowTrendItem> items;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class BorrowTrendItem {
        private String date; // YYYY-MM-DD
        private String label; // DD/MM
        private Long borrowCount;
    }
}
