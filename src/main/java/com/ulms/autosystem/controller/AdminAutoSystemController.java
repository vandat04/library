package com.ulms.autosystem.controller;

import com.ulms.autosystem.dto.AutoLogResponse;
import com.ulms.autosystem.dto.AutoTaskResponse;
import com.ulms.autosystem.dto.AutoTaskScheduleRequest;
import com.ulms.autosystem.service.AutoSystemService;
import com.ulms.exception.ApiResponse;
import com.ulms.util.PageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/ulms/admin/auto-tasks")
@RequiredArgsConstructor
public class AdminAutoSystemController {

    private final AutoSystemService autoSystemService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<AutoTaskResponse>>> getAllTasks() {
        List<AutoTaskResponse> list = autoSystemService.getAllTasks();
        return ResponseEntity.ok(new ApiResponse<>(true, "Tải danh sách tác vụ tự động thành công", list));
    }

    @PutMapping("/{taskId}/toggle")
    public ResponseEntity<ApiResponse<AutoTaskResponse>> toggleTask(
            @PathVariable Long taskId,
            @RequestParam Boolean isEnabled
    ) {
        AutoTaskResponse response = autoSystemService.toggleTask(taskId, isEnabled);
        String msg = Boolean.TRUE.equals(isEnabled)
                ? "Đã bật chạy tự động cho tác vụ: " + response.getTaskName()
                : "Đã tắt chạy tự động cho tác vụ: " + response.getTaskName();
        return ResponseEntity.ok(new ApiResponse<>(true, msg, response));
    }

    @PutMapping("/{taskId}/schedule")
    public ResponseEntity<ApiResponse<AutoTaskResponse>> updateSchedule(
            @PathVariable Long taskId,
            @RequestBody AutoTaskScheduleRequest request
    ) {
        AutoTaskResponse response = autoSystemService.updateSchedule(taskId, request);
        return ResponseEntity.ok(new ApiResponse<>(true, "Cập nhật cấu hình lịch trình tác vụ thành công", response));
    }

    @PostMapping("/{taskCode}/trigger")
    public ResponseEntity<ApiResponse<String>> triggerTaskNow(@PathVariable String taskCode) {
        String message = autoSystemService.triggerTaskNow(taskCode);
        return ResponseEntity.ok(new ApiResponse<>(true, message, null));
    }

    @GetMapping("/logs")
    public ResponseEntity<ApiResponse<PageResponse<AutoLogResponse>>> getLogs(
            @RequestParam(required = false) String taskCode,
            @RequestParam(required = false) String triggerType,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String fromDate,
            @RequestParam(required = false) String toDate,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") Integer page,
            @RequestParam(defaultValue = "15") Integer size
    ) {
        PageResponse<AutoLogResponse> logs = autoSystemService.getLogs(taskCode, triggerType, status, fromDate, toDate, keyword, page, size);
        return ResponseEntity.ok(new ApiResponse<>(true, "Tải danh sách nhật ký tác vụ thành công", logs));
    }
}
