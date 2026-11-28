package com.ulms.autosystem.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AutoTaskScheduleRequest {
    private Boolean isEnabled;
    private String runTime;
    private String cronExpression;
    private String activeDays;
    private String activeHoursRange;
    private String description;
}
