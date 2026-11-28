/**
 * Định dạng số tiền VND theo chuẩn Việt Nam (làm tròn số nguyên, không có phần thập phân .00)
 * @param {number|string} amount
 * @returns {string} ví dụ: "50.000 ₫" hoặc "0 ₫"
 */
export function formatVND(amount) {
  if (amount === undefined || amount === null || amount === '') return '0\u00A0₫';
  const num = typeof amount === 'number' ? amount : parseFloat(amount);
  if (isNaN(num)) return '0\u00A0₫';
  return Math.round(num).toLocaleString('vi-VN') + '\u00A0₫';
}

/**
 * Định dạng đơn vị cho quy định thư viện / cấu hình hệ thống
 * Thay vì hiển thị kiểu dữ liệu như (INTEGER), hiển thị giá trị kèm đơn vị đo trực quan (VNĐ/ngày, ngày, cuốn, %)
 * @param {string} key Tên key hoặc mô tả quy định
 * @param {string|number} value Giá trị thiết lập
 * @returns {string} Chuỗi hiển thị giá trị kèm đơn vị
 */
export function formatSystemConfigValue(key, value) {
  if (value === undefined || value === null) return '—';
  const upperKey = (key || '').toUpperCase();
  
  if (
    upperKey.includes('MULTIPLIER') ||
    upperKey.includes('HE_SO') ||
    upperKey.includes('HỆ SỐ') ||
    upperKey.includes('CAP_SO_NHAN') ||
    upperKey.includes('CẤP SỐ NHÂN')
  ) {
    return `Nhân hệ số ${value}`;
  }
  if (upperKey.includes('FINE_LIMIT') || (upperKey.includes('FINE') && upperKey.includes('LIMIT'))) {
    return formatVND(value);
  }
  if (upperKey.includes('FINE_PER_DAY') || (upperKey.includes('FINE') && upperKey.includes('DAY'))) {
    return `${formatVND(value)} / ngày`;
  }
  if (upperKey.includes('FINE') || upperKey.includes('FEE_PER_DAY') || upperKey.includes('PHAT')) {
    return `${formatVND(value)} / ngày`;
  }
  if (upperKey.includes('FEE') || upperKey.includes('PRICE') || upperKey.includes('COST') || upperKey.includes('AMOUNT') || upperKey.includes('TIEN') || upperKey.includes('COC')) {
    return formatVND(value);
  }
  if (upperKey.includes('DISCOUNT') || upperKey.includes('PCT') || upperKey.includes('PERCENT') || upperKey.includes('RATE') || upperKey.includes('PHAN_TRAM')) {
    return `${value}%`;
  }
  if (upperKey.includes('DAY') || upperKey.includes('PERIOD') || upperKey.includes('DURATION') || upperKey.includes('EXPIRE') || upperKey.includes('NGAY') || upperKey.includes('HAN')) {
    return `${value} ngày`;
  }
  if (upperKey.includes('EXTENSION') || upperKey.includes('RENEW') || upperKey.includes('LAN')) {
    return `${value} lần`;
  }
  if (upperKey.includes('MAX') || upperKey.includes('LIMIT') || upperKey.includes('COUNT') || upperKey.includes('QTY') || upperKey.includes('BOOK') || upperKey.includes('SACH')) {
    return `${value} cuốn`;
  }
  return String(value);
}

/**
 * Lấy đơn vị đo tương ứng từ key quy định
 * @param {string} key
 * @returns {string}
 */
export function getRuleUnit(key) {
  const upper = (key || '').toUpperCase();
  if (
    upper.includes('MULTIPLIER') ||
    upper.includes('HE_SO') ||
    upper.includes('HỆ SỐ') ||
    upper.includes('CẤP SỐ NHÂN') ||
    upper.includes('CAP_SO_NHAN')
  ) return 'hệ số';
  if (upper.includes('FINE_LIMIT') || (upper.includes('FINE') && upper.includes('LIMIT'))) return 'VNĐ';
  if (upper.includes('FINE_PER_DAY') || (upper.includes('FINE') && upper.includes('DAY'))) return 'VNĐ/ngày';
  if (upper.includes('FINE') || upper.includes('PHAT')) return 'VNĐ/ngày';
  if (upper.includes('FEE') || upper.includes('PRICE') || upper.includes('TIEN')) return 'VNĐ';
  if (upper.includes('DISCOUNT') || upper.includes('PCT') || upper.includes('PERCENT')) return '%';
  if (upper.includes('DAY') || upper.includes('NGAY')) return 'ngày';
  if (upper.includes('EXTENSION') || upper.includes('LAN')) return 'lần';
  if (upper.includes('BOOK') || upper.includes('SACH') || upper.includes('LIMIT')) return 'cuốn';
  return '';
}

/**
 * Định dạng mã số / ID chuyên nghiệp và đồng bộ (VD: 1 -> #0001, 12 -> #0012, 10002 -> #10002)
 * @param {number|string} id 
 * @param {string} prefix Tiền tố hiển thị (mặc định '#')
 * @param {number} minDigits Số lượng chữ số tối thiểu (mặc định 4)
 * @returns {string} ví dụ: "#0001"
 */
export function formatId(id, prefix = '#', minDigits = 4) {
  if (id === undefined || id === null || id === '') return '—';
  const num = Number(id);
  if (isNaN(num)) return `${prefix}${id}`;
  return `${prefix}${String(num).padStart(minDigits, '0')}`;
}

/**
 * Định dạng ngày giờ chuẩn Việt Nam (HH:mm dd/MM/yyyy)
 * @param {string|Date} dateStr
 * @returns {string} ví dụ: "10:30 18/11/2026"
 */
export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${hours}:${minutes} ${day}/${month}/${year}`;
  } catch {
    return String(dateStr);
  }
}
