package com.ulms.reservation.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UpdateDueDateRequest {
    private Integer borrowDays;
    private String newDueDate;
    private String reason;
}
