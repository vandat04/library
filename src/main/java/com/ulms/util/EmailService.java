package com.ulms.util;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public interface EmailService {

    void sendOtpEmail(String toEmail, String otp);

    void sendOverdueWarningEmail(String toEmail, String readerName, Long borrowId, String bookTitles, int overdueDays, BigDecimal fineAmount);

    void sendBlacklistNotificationEmail(String toEmail, String readerName, String reason, LocalDateTime blacklistedAt);

    void sendFineNotificationEmail(String toEmail, String readerName, Long fineId, String fineReason, BigDecimal amount, LocalDateTime dueDate);

    void sendReservationApprovedEmail(String toEmail, String readerName, Long reservationId, String bookTitles, LocalDateTime expiresAt);
}
