package com.ulms.reservation.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class HandoverRequest {
    private String note;
    private Integer borrowDays;
    private String customDueDate;
}
