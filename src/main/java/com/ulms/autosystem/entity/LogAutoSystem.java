package com.ulms.autosystem.entity;

import com.ulms.auth.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "log_auto_system")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LogAutoSystem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "log_id")
    private Long logId;

    @Column(name = "task_code", nullable = false, length = 50)
    private String taskCode;

    @Column(name = "task_name", nullable = false, length = 255)
    private String taskName;

    @Column(name = "trigger_type", nullable = false, length = 20)
    private String triggerType; // "AUTO" hoặc "MANUAL"

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "triggered_by_user_id")
    private User triggeredByUser;

    @Column(name = "triggered_by_name", nullable = false, length = 100)
    private String triggeredByName;

    @Column(name = "execution_count", nullable = false)
    @Builder.Default
    private Integer executionCount = 1;

    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private String status = "SUCCESS"; // "SUCCESS", "FAILED"

    @Column(name = "result_summary", columnDefinition = "NVARCHAR(MAX)")
    private String resultSummary;

    @Column(name = "error_message", columnDefinition = "NVARCHAR(MAX)")
    private String errorMessage;

    @Column(name = "created_at", nullable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    @Builder.Default
    private LocalDateTime updatedAt = LocalDateTime.now();

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = LocalDateTime.now();
        }
        if (this.executionCount == null) {
            this.executionCount = 1;
        }
    }
}
