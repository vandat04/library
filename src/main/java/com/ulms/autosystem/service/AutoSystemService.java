package com.ulms.autosystem.service;

import com.ulms.auth.entity.User;
import com.ulms.autosystem.dto.AutoLogResponse;
import com.ulms.autosystem.dto.AutoTaskResponse;
import com.ulms.autosystem.dto.AutoTaskScheduleRequest;
import com.ulms.util.PageResponse;

import java.util.List;

public interface AutoSystemService {

    /**
     * Kiểm tra xem tác vụ có được phép chạy tự động theo cấu hình (is_enabled, ngày, giờ) hay không.
     */
    boolean canRunAutoTask(String taskCode);

    /**
     * Ghi nhận log thực thi tác vụ (áp dụng cơ chế gộp lần chạy liên tiếp nếu cùng tác vụ, cùng trigger).
     */
    void recordTaskExecution(String taskCode, String triggerType, User triggeredBy, boolean success, String resultSummary, String errorMessage);

    /**
     * Lấy danh sách cấu hình toàn bộ tác vụ tự động.
     */
    List<AutoTaskResponse> getAllTasks();

    /**
     * Bật / Tắt một tác vụ tự động.
     */
    AutoTaskResponse toggleTask(Long taskId, Boolean isEnabled);

    /**
     * Cập nhật lịch trình ngày/giờ cho tác vụ.
     */
    AutoTaskResponse updateSchedule(Long taskId, AutoTaskScheduleRequest request);

    /**
     * Tra cứu danh sách nhật ký có phân trang và bộ lọc theo ngày.
     */
    PageResponse<AutoLogResponse> getLogs(String taskCode, String triggerType, String status, String fromDate, String toDate, String keyword, int page, int size);

    /**
     * Kích hoạt chạy ngay một tác vụ thủ công bởi Admin/Librarian.
     */
    String triggerTaskNow(String taskCode);
}
