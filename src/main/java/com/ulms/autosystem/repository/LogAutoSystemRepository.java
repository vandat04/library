package com.ulms.autosystem.repository;

import com.ulms.autosystem.entity.LogAutoSystem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface LogAutoSystemRepository extends JpaRepository<LogAutoSystem, Long> {

    // Lấy bản ghi log mới nhất trong hệ thống để so sánh chuỗi chạy liên tiếp
    Optional<LogAutoSystem> findTopByOrderByLogIdDesc();

    @Query("""
        SELECT l FROM LogAutoSystem l
        WHERE (:taskCode IS NULL OR l.taskCode = :taskCode)
          AND (:triggerType IS NULL OR l.triggerType = :triggerType)
          AND (:status IS NULL OR l.status = :status)
          AND (:fromDateTime IS NULL OR l.updatedAt >= :fromDateTime)
          AND (:toDateTime IS NULL OR l.createdAt <= :toDateTime)
          AND (:keyword IS NULL OR LOWER(l.taskName) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(l.triggeredByName) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(l.resultSummary) LIKE LOWER(CONCAT('%', :keyword, '%')))
        ORDER BY l.updatedAt DESC, l.logId DESC
    """)
    Page<LogAutoSystem> searchLogs(
        @Param("taskCode") String taskCode,
        @Param("triggerType") String triggerType,
        @Param("status") String status,
        @Param("fromDateTime") java.time.LocalDateTime fromDateTime,
        @Param("toDateTime") java.time.LocalDateTime toDateTime,
        @Param("keyword") String keyword,
        Pageable pageable
    );
}
