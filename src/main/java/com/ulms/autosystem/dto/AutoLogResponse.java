package com.ulms.autosystem.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AutoLogResponse {
    private Long logId;
    private String taskCode;
    private String taskName;
    private String triggerType;
    private Long triggeredByUserId;
    private String triggeredByName;
    private Integer executionCount;
    private String status;
    private String resultSummary;
    private String errorMessage;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
