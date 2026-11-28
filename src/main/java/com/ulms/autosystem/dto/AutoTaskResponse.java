package com.ulms.autosystem.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AutoTaskResponse {
    private Long taskId;
    private String taskCode;
    private String taskName;
    private String description;
    private Boolean isEnabled;
    private String cronExpression;
    private String runTime;
    private String activeDays;
    private String activeHoursRange;
    private LocalDateTime lastRunAt;
    private String lastRunStatus;
    private String lastRunMessage;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
