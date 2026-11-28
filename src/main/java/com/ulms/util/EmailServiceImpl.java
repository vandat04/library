package com.ulms.util;

import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

@Service
public class EmailServiceImpl implements EmailService {

    private final JavaMailSender mailSender;

    public EmailServiceImpl(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    @Override
    public void sendOtpEmail(String toEmail, String otp) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();

            message.setTo(toEmail);
            message.setSubject("Mã OTP xác thực tài khoản");
            message.setText(
                    "Xin chào,\n\n" +
                            "Mã OTP của bạn là: " + otp + "\n\n" +
                            "Mã OTP có hiệu lực trong 5 phút.\n" +
                            "Vui lòng không chia sẻ mã này cho người khác.\n\n" +
                            "Trân trọng."
            );

            mailSender.send(message);
            System.out.println(">>> [EMAIL SERVICE] Đã gửi email OTP thành công tới: " + toEmail);
        } catch (Exception e) {
            System.err.println(">>> [EMAIL SERVICE WARNING] Lỗi gửi email qua SMTP: " + e.getMessage());
            System.err.println(">>> [EMAIL SERVICE] >>> MÃ OTP XÁC THỰC CỦA " + toEmail + " LÀ: " + otp + " <<<");
        }
    }

    @Override
    public void sendOverdueWarningEmail(String toEmail, String readerName, Long borrowId, String bookTitles, int overdueDays, BigDecimal fineAmount) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(toEmail);
            message.setSubject("[ULMS - CẢNH BÁO QUÁ HẠN] Phiếu mượn tài liệu #" + borrowId + " đã quá hạn trả");

            String content = String.format(
                    "Kính gửi bạn %s,\n\n" +
                            "Hệ thống Thư viện Đại học Trực tuyến (ULMS) xin thông báo: Phiếu mượn tài liệu #%d của bạn hiện đã QUÁ HẠN %d ngày.\n\n" +
                            "CHI TIẾT MƯỢN TRẢ:\n" +
                            "- Mã phiếu mượn: #%d\n" +
                            "- Danh mục tài liệu: %s\n" +
                            "- Số ngày quá hạn: %d ngày\n" +
                            "- Phí phạt trễ hạn tạm tính: %,.0f VNĐ (Theo mức quy định 5.000 VNĐ/ngày/cuốn)\n\n" +
                            "Quý độc giả vui lòng mang tài liệu đến quầy dịch vụ thư viện sớm nhất để hoàn tất thủ tục trả sách hoặc liên hệ thủ thư phụ trách. Nếu trễ hạn quá lâu, tài khoản có thể bị tạm khóa hoặc đưa vào danh sách hạn chế mượn (Blacklist).\n\n" +
                            "Trân trọng cảm ơn sự hợp tác của bạn!\n" +
                            "Ban Quản Trị & Đội Ngũ Thủ Thư ULMS",
                    readerName != null ? readerName : "Độc giả",
                    borrowId,
                    overdueDays,
                    borrowId,
                    bookTitles != null ? bookTitles : "Tài liệu thư viện",
                    overdueDays,
                    fineAmount != null ? fineAmount.doubleValue() : 0.0
            );

            message.setText(content);
            mailSender.send(message);
            System.out.println(">>> [EMAIL SERVICE] Đã gửi email cảnh báo quá hạn tới: " + toEmail + " cho phiếu #" + borrowId);
        } catch (Exception e) {
            System.err.println(">>> [EMAIL SERVICE WARNING] Lỗi gửi email cảnh báo qua SMTP tới " + toEmail + ": " + e.getMessage());
            System.out.println(">>> [EMAIL SERVICE SIMULATED] Cảnh báo quá hạn tới " + toEmail + " (Phiếu #" + borrowId + ", trễ " + overdueDays + " ngày, phạt: " + fineAmount + " VNĐ)");
        }
    }

    @Override
    public void sendBlacklistNotificationEmail(String toEmail, String readerName, String reason, java.time.LocalDateTime blacklistedAt) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(toEmail);
            message.setSubject("[ULMS - THÔNG BÁO] Tài khoản của bạn đã bị đưa vào Danh sách hạn chế (Blacklist)");

            String timeStr = blacklistedAt != null ? blacklistedAt.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")) : "hôm nay";
            String content = String.format(
                    "Kính gửi bạn %s,\n\n" +
                            "Hệ thống Thư viện Đại học Trực tuyến (ULMS) xin thông báo: Tài khoản của bạn đã bị đưa vào DANH SÁCH HẠN CHẾ (Blacklist) của thư viện vào lúc %s.\n\n" +
                            "THÔNG TIN CHI TIẾT:\n" +
                            "- Họ và tên độc giả: %s\n" +
                            "- Lý do hạn chế: %s\n" +
                            "- Tình trạng: Tạm thời bị khóa quyền tạo phiếu mượn mới và đặt trước tài liệu.\n\n" +
                            "HƯỚNG DẪN MỞ KHÓA TÀI KHOẢN:\n" +
                            "1. Vui lòng kiểm tra và mang các tài liệu đang mượn quá hạn đến quầy dịch vụ thư viện để hoàn tất thủ tục trả sách.\n" +
                            "2. Thanh toán đầy đủ các khoản phí phạt trễ hạn hoặc bồi hoàn hư hại (nếu có) trực tiếp tại quầy hoặc qua cổng VNPay trên trang cá nhân.\n" +
                            "3. Sau khi hoàn tất nghĩa vụ, Thủ thư sẽ tiến hành mở khóa tài khoản cho bạn.\n\n" +
                            "Nếu bạn có bất kỳ thắc mắc hoặc cần hỗ trợ xác minh, vui lòng liên hệ trực tiếp với quầy dịch vụ thư viện.\n\n" +
                            "Trân trọng cảm ơn,\n" +
                            "Ban Quản Trị & Đội Ngũ Thủ Thư ULMS",
                    readerName != null ? readerName : "Độc giả",
                    timeStr,
                    readerName != null ? readerName : "Độc giả",
                    reason != null ? reason : "Vi phạm quy định mượn trả tài liệu thư viện"
            );

            message.setText(content);
            mailSender.send(message);
            System.out.println(">>> [EMAIL SERVICE] Đã gửi email thông báo Blacklist tới: " + toEmail);
        } catch (Exception e) {
            System.err.println(">>> [EMAIL SERVICE WARNING] Lỗi gửi email Blacklist qua SMTP tới " + toEmail + ": " + e.getMessage());
            System.out.println(">>> [EMAIL SERVICE SIMULATED] Thông báo Blacklist tới " + toEmail + " (Lý do: " + reason + ")");
        }
    }

    @Override
    public void sendFineNotificationEmail(String toEmail, String readerName, Long fineId, String fineReason, BigDecimal amount, java.time.LocalDateTime dueDate) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(toEmail);
            message.setSubject("[ULMS - THÔNG BÁO NỘP PHẠT] Phát sinh khoản phí phạt vi phạm thư viện #" + fineId);

            String dueDateStr = dueDate != null ? dueDate.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")) : "trong vòng 7 ngày tới";
            String content = String.format(
                    "Kính gửi bạn %s,\n\n" +
                            "Hệ thống Thư viện Đại học Trực tuyến (ULMS) xin thông báo: Bạn có phát sinh một KHOẢN PHÍ PHẠT VI PHẠM cần thanh toán.\n\n" +
                            "CHI TIẾT KHOẢN PHẠT:\n" +
                            "- Mã khoản phạt: #%d\n" +
                            "- Lý do phát sinh: %s\n" +
                            "- Số tiền phạt cần nộp: %,.0f VNĐ\n" +
                            "- Hạn nộp phạt khuyến nghị: %s\n\n" +
                            "HƯỚNG DẪN THANH TOÁN:\n" +
                            "- Cách 1: Đăng nhập vào trang web thư viện -> Vào mục 'Lịch Sử & Phí Phạt' -> Chọn thanh toán trực tuyến nhanh qua Cổng VNPAY.\n" +
                            "- Cách 2: Nộp tiền mặt trực tiếp tại quầy tiếp đón của Thủ thư tại thư viện.\n\n" +
                            "Lưu ý: Nếu khoản nợ phạt vượt quá hạn mức quy định (100.000 VNĐ) hoặc kéo dài quá lâu, tài khoản sẽ tự động bị đưa vào danh sách hạn chế mượn (Blacklist).\n\n" +
                            "Trân trọng cảm ơn sự hợp tác của bạn!\n" +
                            "Ban Quản Trị & Đội Ngũ Thủ Thư ULMS",
                    readerName != null ? readerName : "Độc giả",
                    fineId,
                    fineReason != null ? fineReason : "Vi phạm quy chế thư viện",
                    amount != null ? amount.doubleValue() : 0.0,
                    dueDateStr
            );

            message.setText(content);
            mailSender.send(message);
            System.out.println(">>> [EMAIL SERVICE] Đã gửi email thông báo nộp phạt #" + fineId + " tới: " + toEmail);
        } catch (Exception e) {
            System.err.println(">>> [EMAIL SERVICE WARNING] Lỗi gửi email nộp phạt qua SMTP tới " + toEmail + ": " + e.getMessage());
            System.out.println(">>> [EMAIL SERVICE SIMULATED] Thông báo phạt #" + fineId + " tới " + toEmail + " (Số tiền: " + amount + " VNĐ)");
        }
    }

    @Override
    public void sendReservationApprovedEmail(String toEmail, String readerName, Long reservationId, String bookTitles, java.time.LocalDateTime expiresAt) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setTo(toEmail);
            message.setSubject("[ULMS - THÔNG BÁO] Yêu cầu mượn sách #" + reservationId + " đã được duyệt thành công");

            String expiresAtStr = expiresAt != null ? expiresAt.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")) : "trong vòng 3 ngày tới";
            String content = String.format(
                    "Kính gửi bạn %s,\n\n" +
                            "Hệ thống Thư viện Đại học Trực tuyến (ULMS) xin thông báo: Yêu cầu đặt mượn sách của bạn (Phiếu #%d) đã được Thủ thư DUYỆT THÀNH CÔNG.\n\n" +
                            "THÔNG TIN CHI TIẾT PHIẾU MƯỢN:\n" +
                            "- Mã phiếu mượn: #%d\n" +
                            "- Danh sách sách đã giữ: %s\n" +
                            "- Thời hạn đến nhận sách: Trước %s\n\n" +
                            "HƯỚNG DẪN ĐẾN NHẬN SÁCH:\n" +
                            "1. Bạn vui lòng mang theo Thẻ sinh viên / Thẻ độc giả hoặc cung cấp Mã phiếu mượn (#%d) đến quầy dịch vụ của Thủ thư tại thư viện.\n" +
                            "2. Thủ thư sẽ kiểm tra mã vạch và bàn giao tài liệu vật lý cho bạn.\n\n" +
                            "LƯU Ý QUAN TRỌNG:\n" +
                            "- Sách sẽ được giữ riêng cho bạn tại quầy đến hết thời hạn: %s.\n" +
                            "- Sau thời gian trên, nếu bạn không đến nhận sách, hệ thống sẽ tự động hủy phiếu và đưa sách trở lại kệ cho độc giả khác mượn.\n\n" +
                            "Trân trọng cảm ơn,\n" +
                            "Ban Quản Trị & Đội Ngũ Thủ Thư ULMS",
                    readerName != null ? readerName : "Độc giả",
                    reservationId,
                    reservationId,
                    bookTitles != null && !bookTitles.isBlank() ? bookTitles : "Tài liệu thư viện",
                    expiresAtStr,
                    reservationId,
                    expiresAtStr
            );

            message.setText(content);
            mailSender.send(message);
            System.out.println(">>> [EMAIL SERVICE] Đã gửi email duyệt phiếu mượn #" + reservationId + " tới: " + toEmail);
        } catch (Exception e) {
            System.err.println(">>> [EMAIL SERVICE WARNING] Lỗi gửi email duyệt phiếu mượn qua SMTP tới " + toEmail + ": " + e.getMessage());
            System.out.println(">>> [EMAIL SERVICE SIMULATED] Duyệt phiếu #" + reservationId + " tới " + toEmail + " (Sách: " + bookTitles + ")");
        }
    }
}
