import React, { useState, useEffect } from 'react';
import { useSearchParams, useOutletContext } from 'react-router-dom';
import {
  BookOpen,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Check,
  UserCheck,
  RotateCcw,
  ShieldCheck,
  FileText,
  Mail,
  Calendar,
  Percent,
  Lock,
  Calculator
} from 'lucide-react';
import { librarianApi } from '../../api/librarian';
import { membershipApi } from '../../api/membership';
import { formatVND, formatId } from '../../utils/format';

export const BorrowManagement = () => {
  const { showToast } = useOutletContext() || {};
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || '';
  const [selectedStatus, setSelectedStatus] = useState(initialStatus);
  const [keyword, setKeyword] = useState('');
  const [borrowRecords, setBorrowRecords] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // Email Warning Confirmation Modal
  const [emailModalRecord, setEmailModalRecord] = useState(null);

  // Detail Modal
  const [activeDetail, setActiveDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Handover Modal
  const [handoverModalId, setHandoverModalId] = useState(null);
  const [handoverNote, setHandoverNote] = useState('');
  const [handoverBorrowDays, setHandoverBorrowDays] = useState(14);
  const [handoverCustomDueDate, setHandoverCustomDueDate] = useState('');

  // Edit Due Date Modal (Chỉnh sửa thời gian mượn sách)
  const [editDueDateRecord, setEditDueDateRecord] = useState(null);
  const [editBorrowDays, setEditBorrowDays] = useState(null);
  const [editNewDueDate, setEditNewDueDate] = useState('');
  const [editDueDateReason, setEditDueDateReason] = useState('');

  // Return Modal
  const [returnModalRecord, setReturnModalRecord] = useState(null); // borrowRecord object with details
  const [returnItemsState, setReturnItemsState] = useState({}); // { [copyId]: { returnStatus: 1, fineAmount: 0, damagePercent: '', damageNote: '' } }
  const [returnGeneralNote, setReturnGeneralNote] = useState('');
  const [damageMultiplier, setDamageMultiplier] = useState(3); // DAMAGED_BOOK_FINE_MULTIPLIER from settings

  // Load system settings (multiplier for lost books)
  useEffect(() => {
    const fetchRules = async () => {
      try {
        const res = await membershipApi.getRules();
        const rules = res.data?.data || res.data || [];
        if (Array.isArray(rules)) {
          const multRule = rules.find((r) => r.settingKey === 'DAMAGED_BOOK_FINE_MULTIPLIER');
          if (multRule && multRule.settingValue) {
            const parsed = parseFloat(multRule.settingValue);
            if (!isNaN(parsed) && parsed > 0) {
              setDamageMultiplier(parsed);
            }
          }
        }
      } catch (err) {
        console.warn('Could not load DAMAGED_BOOK_FINE_MULTIPLIER setting:', err);
      }
    };
    fetchRules();
  }, []);

  const statusTabs = [
    { label: 'Tất cả', value: '' },
    { label: 'Đang mượn', value: '1' },
    { label: 'Chờ nhận sách tại quầy', value: '0' },
    { label: 'Quá hạn', value: '3' },
    { label: 'Đã hoàn tất trả', value: '2' },
    { label: 'Đã huỷ', value: '4' },
  ];

  const fetchBorrowRecords = async () => {
    setLoading(true);
    try {
      const params = { page, size: 10 };
      if (selectedStatus !== '') params.status = selectedStatus;
      if (keyword.trim()) params.keyword = keyword.trim();

      const res = await librarianApi.getBorrowRecords(params);
      const pageData = res.data?.data;
      if (pageData) {
        setBorrowRecords(pageData.content || []);
        setTotalPages(pageData.totalPages || 0);
      } else {
        setBorrowRecords([]);
        setTotalPages(0);
      }
    } catch (err) {
      console.error('Error fetching borrow records:', err);
      setBorrowRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBorrowRecords();
  }, [selectedStatus, page]);

  useEffect(() => {
    const statusFromUrl = searchParams.get('status') || '';
    if (statusFromUrl !== selectedStatus) {
      setSelectedStatus(statusFromUrl);
      setPage(0);
    }
  }, [searchParams]);

  const handleTabChange = (val) => {
    setSelectedStatus(val);
    setPage(0);
    if (val !== '') {
      setSearchParams({ status: val });
    } else {
      setSearchParams({});
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(0);
    fetchBorrowRecords();
  };

  // Open Detail
  const handleOpenDetail = async (id) => {
    setLoadingDetail(true);
    try {
      const res = await librarianApi.getBorrowRecordDetail(id);
      setActiveDetail(res.data?.data || null);
    } catch (err) {
      console.error('Error fetching detail:', err);
      setMessage({ type: 'error', text: 'Không thể tải chi tiết phiếu mượn' });
    } finally {
      setLoadingDetail(false);
    }
  };

  // Lấy ngày hôm nay dạng YYYY-MM-DD theo giờ địa phương
  const getTodayLocalDateStr = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Submit Handover
  const handleSubmitHandover = async () => {
    if (!handoverModalId) return;

    // Kiểm tra không cho phép chọn ngày trước thời điểm hiện tại
    const todayStr = getTodayLocalDateStr();
    if (handoverCustomDueDate && handoverCustomDueDate < todayStr) {
      const errMsg = 'Hạn trả sách không hợp lệ: Phải sau thời điểm hiện tại, không được chọn ngày trong quá khứ!';
      setMessage({ type: 'error', text: errMsg });
      if (showToast) showToast(errMsg, 'error');
      return;
    }

    setActionLoading(true);
    try {
      const payload = {
        note: handoverNote.trim(),
        borrowDays: handoverBorrowDays ? Number(handoverBorrowDays) : undefined,
        customDueDate: handoverCustomDueDate || undefined,
      };
      const res = await librarianApi.handoverBooks(handoverModalId, payload);
      const successMsg = res.data?.message || 'Bàn giao sách cho độc giả thành công!';
      setMessage({ type: 'success', text: successMsg });
      if (showToast) showToast(successMsg, 'success');
      setHandoverModalId(null);
      setHandoverNote('');
      setHandoverBorrowDays(14);
      setHandoverCustomDueDate('');
      setActiveDetail(null);
      await fetchBorrowRecords();
    } catch (err) {
      console.error('Error handover:', err);
      const errMsg = err.response?.data?.message || 'Bàn giao sách thất bại.';
      setMessage({ type: 'error', text: errMsg });
      if (showToast) showToast(errMsg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Open Edit Due Date Modal
  const handleOpenEditDueDate = (record) => {
    setEditDueDateRecord(record);
    setEditBorrowDays(null);
    const todayStr = getTodayLocalDateStr();
    const currentDueStr = record.dueDate ? record.dueDate.split('T')[0] : '';
    // Nếu hạn trả hiện tại đã nằm trong quá khứ (quá hạn) thì không điền ngày quá khứ vào ô chọn ngày mới
    setEditNewDueDate(currentDueStr && currentDueStr >= todayStr ? currentDueStr : '');
    setEditDueDateReason('');
  };

  // Submit Update Due Date
  const handleSubmitUpdateDueDate = async () => {
    if (!editDueDateRecord) return;
    if (!editNewDueDate && !editBorrowDays) {
      const errMsg = 'Vui lòng chọn số ngày gia hạn hoặc ngày hết hạn mới.';
      setMessage({ type: 'error', text: errMsg });
      if (showToast) showToast(errMsg, 'error');
      return;
    }

    // Kiểm tra không cho phép chọn ngày trước thời điểm hiện tại
    const todayStr = getTodayLocalDateStr();
    if (editNewDueDate && editNewDueDate < todayStr) {
      const errMsg = 'Hạn trả sách mới không hợp lệ: Phải sau thời điểm hiện tại, không được chọn ngày trong quá khứ!';
      setMessage({ type: 'error', text: errMsg });
      if (showToast) showToast(errMsg, 'error');
      return;
    }

    setActionLoading(true);
    try {
      const recordId = editDueDateRecord.borrowId || editDueDateRecord.borrowRecordId;
      const payload = {
        borrowDays: editBorrowDays ? Number(editBorrowDays) : undefined,
        newDueDate: editNewDueDate || undefined,
        reason: editDueDateReason.trim() || undefined,
      };
      const res = await librarianApi.updateBorrowDueDate(recordId, payload);
      const successMsg = res.data?.message || 'Điều chỉnh thời gian mượn sách thành công!';
      setMessage({ type: 'success', text: successMsg });
      if (showToast) showToast(successMsg, 'success');
      setEditDueDateRecord(null);
      setActiveDetail(null);
      await fetchBorrowRecords();
    } catch (err) {
      console.error('Error updating due date:', err);
      const errMsg = err.response?.data?.message || 'Điều chỉnh hạn mượn thất bại.';
      setMessage({ type: 'error', text: errMsg });
      if (showToast) showToast(errMsg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Send Overdue Warning Email (Confirm and Send via Custom Floating Modal)
  const handleConfirmSendEmail = async () => {
    if (!emailModalRecord) return;
    const borrowId = emailModalRecord.borrowId || emailModalRecord.borrowRecordId;
    setActionLoading(true);
    try {
      const res = await librarianApi.sendOverdueEmail(borrowId);
      const successMsg = res.data?.message || 'Đã gửi email cảnh báo quá hạn tới độc giả thành công!';
      setMessage({ type: 'success', text: successMsg });
      if (showToast) showToast(successMsg, 'success');
      setEmailModalRecord(null);
    } catch (err) {
      console.error('Error sending overdue email:', err);
      const errMsg = err.response?.data?.message || 'Không thể gửi email cảnh báo.';
      setMessage({ type: 'error', text: errMsg });
      if (showToast) showToast(errMsg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Open Return Modal
  const handleOpenReturnModal = async (borrowId) => {
    setActionLoading(true);
    try {
      const res = await librarianApi.getBorrowRecordDetail(borrowId);
      const detail = res.data?.data;
      setReturnModalRecord(detail);
      setReturnGeneralNote('Trả sách tại quầy');

      // Initialize return state for each book copy
      const initialItems = {};
      detail?.listBorrowDetail?.forEach((item) => {
        initialItems[item.copyId] = {
          copyId: item.copyId,
          returnStatus: 1, // 1: GOOD, 2: DAMAGED, 3: LOST
          fineAmount: '',
          damagePercent: '',
          damageNote: '',
        };
      });
      setReturnItemsState(initialItems);
    } catch (err) {
      console.error('Error fetching detail for return:', err);
      setMessage({ type: 'error', text: 'Không thể tải thông tin phiếu mượn' });
    } finally {
      setActionLoading(false);
    }
  };

  // Change Book Condition Handler
  const handleConditionChange = (item, newStatus) => {
    const bookPrice = Number(item.price) || 0;
    setReturnItemsState((prev) => {
      const current = prev[item.copyId] || {};
      let fineAmount = current.fineAmount || '';
      let damagePercent = current.damagePercent || '';
      let damageNote = current.damageNote || '';

      if (newStatus === 1) {
        // Tốt (Bình thường): Xóa tiền phạt
        fineAmount = '';
        damagePercent = '';
        damageNote = '';
      } else if (newStatus === 2) {
        // Hư hỏng / Rách:
        if (current.returnStatus === 3) {
          fineAmount = '';
          damagePercent = '';
          damageNote = '';
        }
        if (!damageNote || damageNote.startsWith('Làm mất sách')) {
          damageNote = 'Sách bị hư hỏng / rách bìa';
        }
      } else if (newStatus === 3) {
        // Làm mất sách: Tự động dùng DAMAGED_BOOK_FINE_MULTIPLIER trong setting nhân giá sách
        const autoFine = Math.round(bookPrice * damageMultiplier);
        fineAmount = autoFine > 0 ? String(autoFine) : '0';
        damagePercent = String(Math.round(damageMultiplier * 100));
        damageNote = `Làm mất sách (Bồi thường x${damageMultiplier} giá sách)`;
      }

      return {
        ...prev,
        [item.copyId]: {
          ...current,
          returnStatus: newStatus,
          fineAmount,
          damagePercent,
          damageNote,
        },
      };
    });
  };

  // Handle % damage change for DAMAGED book
  const handleDamagePercentChange = (item, pctVal) => {
    const bookPrice = Number(item.price) || 0;
    const numPct = parseFloat(pctVal);
    let fineAmount = '';
    if (!isNaN(numPct) && numPct >= 0) {
      fineAmount = String(Math.round(bookPrice * (numPct / 100)));
    }
    setReturnItemsState((prev) => ({
      ...prev,
      [item.copyId]: {
        ...prev[item.copyId],
        damagePercent: pctVal,
        fineAmount,
      },
    }));
  };

  // Handle direct fine amount change for DAMAGED book
  const handleFineAmountChange = (item, amtVal) => {
    const bookPrice = Number(item.price) || 0;
    const numAmt = parseFloat(amtVal);
    let damagePercent = '';
    if (!isNaN(numAmt) && numAmt >= 0 && bookPrice > 0) {
      damagePercent = String(Math.round((numAmt / bookPrice) * 100));
    }
    setReturnItemsState((prev) => ({
      ...prev,
      [item.copyId]: {
        ...prev[item.copyId],
        fineAmount: amtVal,
        damagePercent,
      },
    }));
  };

  // Submit Return Books
  const handleSubmitReturn = async () => {
    if (!returnModalRecord) return;
    setActionLoading(true);
    try {
      const items = Object.values(returnItemsState).map((item) => ({
        copyId: item.copyId,
        returnStatus: Number(item.returnStatus),
        fineAmount: item.fineAmount ? Number(item.fineAmount) : null,
        damageNote: item.damageNote ? item.damageNote.trim() : null,
      }));

      const payload = {
        note: returnGeneralNote.trim() || 'Tiếp nhận trả sách',
        items,
      };

      const res = await librarianApi.returnBooks(returnModalRecord.borrowId, payload);
      const successMsg = res.data?.message || 'Tiếp nhận trả sách thành công!';
      setMessage({
        type: 'success',
        text: successMsg,
      });
      if (showToast) showToast(successMsg, 'success');
      setReturnModalRecord(null);
      setActiveDetail(null);
      await fetchBorrowRecords();
    } catch (err) {
      console.error('Error returning books:', err);
      const errMsg = err.response?.data?.message || 'Tiếp nhận trả sách thất bại';
      setMessage({ type: 'error', text: errMsg });
      if (showToast) showToast(errMsg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const renderStatusBadge = (status) => {
    switch (Number(status)) {
      case 0:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 mr-1" /> Chờ nhận sách
          </span>
        );
      case 1:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <BookOpen className="w-3.5 h-3.5 mr-1" /> Đang mượn
          </span>
        );
      case 2:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Đã hoàn trả
          </span>
        );
      case 3:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Quá hạn
          </span>
        );
      case 4:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Đã huỷ
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <BookOpen className="w-7 h-7 text-indigo-600" />
          Quản Lý Mượn Trả Tại Quầy
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Thực hiện bàn giao sách vật lý, tiếp nhận trả sách và kiểm tra tình trạng tài liệu thư viện.
        </p>
      </div>

      {/* Message alert */}
      {message && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between text-xs font-semibold ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="p-1 hover:text-slate-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex items-center space-x-1.5 overflow-x-auto w-full md:w-auto scrollbar-none pb-1 md:pb-0">
          {statusTabs.map((t) => (
            <button
              key={t.value}
              onClick={() => handleTabChange(t.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedStatus === t.value
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
          <input
            type="text"
            placeholder="Tìm tên, email độc giả..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </form>
      </div>

      {/* Table */}
      {loading ? (
        <div className="min-h-[350px] bg-white rounded-3xl border border-slate-200/80 p-8 flex flex-col items-center justify-center space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-indigo-600 border-t-transparent"></div>
          <p className="text-xs font-semibold text-slate-500">Đang tải danh sách mượn trả...</p>
        </div>
      ) : borrowRecords.length === 0 ? (
        <div className="min-h-[350px] bg-white rounded-3xl border border-slate-200/80 p-8 flex flex-col items-center justify-center space-y-3 text-center">
          <BookOpen className="w-12 h-12 text-slate-300" />
          <h3 className="text-sm font-bold text-slate-800">Không tìm thấy phiếu mượn nào</h3>
          <p className="text-xs text-slate-500">Không có bản ghi phù hợp với tiêu chí lọc.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Mã phiếu</th>
                    <th className="py-3.5 px-4">Độc giả</th>
                    <th className="py-3.5 px-4">Hạn trả (Due date)</th>
                    <th className="py-3.5 px-4 text-center">Gia hạn</th>
                    <th className="py-3.5 px-4 text-center">Trạng thái</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {borrowRecords.map((r) => {
                    const isPending = Number(r.status) === 0;
                    const isBorrowing = Number(r.status) === 1 || Number(r.status) === 3; // borrowing or overdue

                    return (
                      <tr key={r.borrowId || r.borrowRecordId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">
                          {formatId(r.reservationId || r.borrowId || r.borrowRecordId)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-slate-900 block">{r.userName || r.readerName || `User #${r.userId}`}</span>
                          <span className="text-[11px] text-slate-400 block">
                            Mượn: {r.borrowDate ? new Date(r.borrowDate).toLocaleDateString('vi-VN') : 'Chưa lấy'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {r.dueDate ? (
                            <span className="font-bold text-slate-800">
                              {new Date(r.dueDate).toLocaleDateString('vi-VN')}
                            </span>
                          ) : (
                            <span className="text-slate-400">Chưa bắt đầu</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="text-xs font-semibold text-slate-600">
                            {r.extensionCount || 0}/1
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">{renderStatusBadge(r.status)}</td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenDetail(r.borrowId || r.borrowRecordId)}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Xem
                            </button>

                            {isPending && (
                              <button
                                onClick={() => {
                                  setHandoverModalId(r.borrowId || r.borrowRecordId);
                                  setHandoverBorrowDays(14);
                                  setHandoverCustomDueDate('');
                                }}
                                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer shadow-sm"
                              >
                                <UserCheck className="w-3.5 h-3.5" /> Bàn giao
                              </button>
                            )}

                            {isBorrowing && (
                              <>
                                <button
                                  onClick={() => handleOpenEditDueDate(r)}
                                  className="px-2 py-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors"
                                  title="Chỉnh sửa hạn trả / thời gian mượn sách"
                                >
                                  <Calendar className="w-3.5 h-3.5 text-indigo-500" /> Hạn trả
                                </button>

                                {(Number(r.status) === 3 || (r.dueDate && new Date(r.dueDate) < new Date())) && (
                                  <button
                                    onClick={() => setEmailModalRecord(r)}
                                    className="px-2 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                                    title="Gửi email cảnh báo quá hạn cho độc giả"
                                  >
                                    <Mail className="w-3.5 h-3.5 text-amber-600" /> Báo mail
                                  </button>
                                )}

                                <button
                                  onClick={() => handleOpenReturnModal(r.borrowId || r.borrowRecordId)}
                                  className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer shadow-sm"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Trả sách
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center space-x-2 pt-4">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-slate-600 px-3">
                Trang {page + 1} / {totalPages}
              </span>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
                className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* DETAIL MODAL */}
      {activeDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Phiếu mượn {formatId(activeDetail.reservationId || activeDetail.borrowId || activeDetail.borrowRecordId)}</span>
                  {renderStatusBadge(activeDetail.status)}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Độc giả: {activeDetail.userName} | Thủ thư phụ trách: {activeDetail.librarianName || 'Quầy 1'}
                </p>
              </div>
              <button
                onClick={() => setActiveDetail(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Hạn trả</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-bold text-slate-800 text-sm">
                    {activeDetail.dueDate ? new Date(activeDetail.dueDate).toLocaleDateString('vi-VN') : 'Chưa bàn giao'}
                  </span>
                  {(Number(activeDetail.status) === 1 || Number(activeDetail.status) === 3) && (
                    <button
                      type="button"
                      onClick={() => handleOpenEditDueDate(activeDetail)}
                      className="px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold rounded-md border border-indigo-200 transition-colors"
                    >
                      Đổi hạn trả
                    </button>
                  )}
                </div>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Trạng thái phiếu</span>
                <div className="mt-0.5">{renderStatusBadge(activeDetail.status)}</div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Danh sách sách mượn ({activeDetail.listBorrowDetail?.length || 0})
              </h4>
              <div className="space-y-2.5">
                {activeDetail.listBorrowDetail?.map((item) => (
                  <div
                    key={item.detailId || item.copyId}
                    className="p-3 bg-white rounded-2xl border border-slate-100 flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <img
                        src={item.coverImageUrl || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200'}
                        alt={item.bookTitle}
                        className="w-10 h-14 object-cover rounded-lg flex-shrink-0"
                      />
                      <div className="truncate">
                        <h5 className="text-xs font-bold text-slate-900 truncate">{item.bookTitle}</h5>
                        <p className="text-[11px] text-slate-500">{item.authorName}</p>
                        <span className="inline-block mt-0.5 font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                          Mã vạch: {item.barcode}
                        </span>
                      </div>
                    </div>

                    <div className="text-right text-xs">
                      {item.returnDate ? (
                        <span className="text-emerald-600 font-semibold block">
                          Đã trả: {new Date(item.returnDate).toLocaleDateString('vi-VN')}
                        </span>
                      ) : (
                        <span className="text-indigo-600 font-semibold block">Đang giữ</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setActiveDetail(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HANDOVER MODAL */}
      {handoverModalId && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-indigo-600" />
                Bàn Giao Sách Tại Quầy #{handoverModalId}
              </h3>
              <button
                onClick={() => setHandoverModalId(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Xác nhận đã kiểm tra sách thực tế nguyên vẹn và độc giả đã có mặt tại quầy để nhận sách.
            </p>

            {/* Tùy chỉnh thời gian mượn sách */}
            <div className="p-3.5 bg-indigo-50/60 rounded-2xl border border-indigo-100 space-y-2">
              <label className="text-xs font-bold text-slate-800 block">
                Thời gian mượn sách (Quy định thư viện):
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[7, 10, 14, 21].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setHandoverBorrowDays(days);
                      setHandoverCustomDueDate('');
                    }}
                    className={`py-1.5 text-xs font-bold rounded-xl border transition-all ${
                      handoverBorrowDays === days && !handoverCustomDueDate
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {days} ngày
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <span className="text-[11px] text-slate-500 whitespace-nowrap">Hoặc chọn hạn trả:</span>
                <input
                  type="date"
                  value={handoverCustomDueDate}
                  min={getTodayLocalDateStr()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val < getTodayLocalDateStr()) {
                      if (showToast) showToast('Hạn trả sách không được trước ngày hiện tại!', 'error');
                      setHandoverCustomDueDate(getTodayLocalDateStr());
                    } else {
                      setHandoverCustomDueDate(val);
                    }
                    setHandoverBorrowDays(null);
                  }}
                  className="w-full text-xs p-1.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                />
              </div>

              <div className="text-[11px] text-indigo-700 font-semibold flex items-center justify-between">
                <span>Hạn trả dự kiến:</span>
                <span className="font-extrabold font-mono text-xs">
                  {handoverCustomDueDate
                    ? new Date(handoverCustomDueDate).toLocaleDateString('vi-VN')
                    : new Date(Date.now() + (handoverBorrowDays || 14) * 86400000).toLocaleDateString('vi-VN')}
                </span>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Ghi chú bàn giao (Tùy chọn):
              </label>
              <textarea
                rows={2}
                value={handoverNote}
                onChange={(e) => setHandoverNote(e.target.value)}
                placeholder="Ví dụ: Bàn giao nguyên vẹn tại quầy số 1..."
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                onClick={() => setHandoverModalId(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Hủy
              </button>
              <button
                onClick={handleSubmitHandover}
                disabled={actionLoading}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
              >
                {actionLoading ? 'Đang bàn giao...' : 'Xác nhận bàn giao'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT DUE DATE MODAL */}
      {editDueDateRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                Chỉnh Sửa Thời Gian Mượn #{formatId(editDueDateRecord.reservationId || editDueDateRecord.borrowId || editDueDateRecord.borrowRecordId)}
              </h3>
              <button
                onClick={() => setEditDueDateRecord(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Độc giả:</span>
                <b className="text-slate-900">{editDueDateRecord.userName || editDueDateRecord.readerName || `User #${editDueDateRecord.userId}`}</b>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Hạn trả hiện tại:</span>
                <b className="text-rose-600 font-mono">
                  {editDueDateRecord.dueDate ? new Date(editDueDateRecord.dueDate).toLocaleDateString('vi-VN') : 'Chưa có'}
                </b>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">
                Gia hạn nhanh theo số ngày:
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[7, 10, 14, 30].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setEditBorrowDays(days);
                      const now = new Date();
                      const currentDue = editDueDateRecord.dueDate ? new Date(editDueDateRecord.dueDate) : null;
                      const base = currentDue && currentDue > now ? currentDue : now;
                      const target = new Date(base.getTime() + days * 86400000);
                      const year = target.getFullYear();
                      const month = String(target.getMonth() + 1).padStart(2, '0');
                      const day = String(target.getDate()).padStart(2, '0');
                      setEditNewDueDate(`${year}-${month}-${day}`);
                    }}
                    className={`py-1.5 text-xs font-bold rounded-xl border transition-all ${
                      editBorrowDays === days
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    +{days} ngày
                  </button>
                ))}
              </div>

              <div className="space-y-1 pt-1">
                <label className="text-xs font-bold text-slate-700 block">Hạn trả sách mới:</label>
                <input
                  type="date"
                  value={editNewDueDate}
                  min={getTodayLocalDateStr()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val < getTodayLocalDateStr()) {
                      if (showToast) showToast('Hạn trả sách mới không được trước ngày hiện tại!', 'error');
                      setEditNewDueDate(getTodayLocalDateStr());
                    } else {
                      setEditNewDueDate(val);
                    }
                    setEditBorrowDays(null);
                  }}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Lý do điều chỉnh (Tùy chọn):
              </label>
              <input
                type="text"
                value={editDueDateReason}
                onChange={(e) => setEditDueDateReason(e.target.value)}
                placeholder="VD: Độc giả có nhu cầu nghiên cứu đề tài dài ngày..."
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                onClick={() => setEditDueDateRecord(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Hủy
              </button>
              <button
                onClick={handleSubmitUpdateDueDate}
                disabled={actionLoading}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
              >
                {actionLoading ? 'Đang lưu...' : 'Lưu Thay Đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RETURN BOOKS MODAL */}
      {returnModalRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-emerald-600" />
                Tiếp Nhận Trả Sách {formatId(returnModalRecord.reservationId || returnModalRecord.borrowId || returnModalRecord.borrowRecordId)}
              </h3>
              <button
                onClick={() => setReturnModalRecord(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Book items condition check */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Kiểm tra hiện trạng từng cuốn sách:
              </h4>

              {returnModalRecord.listBorrowDetail?.map((item) => {
                const currentItem = returnItemsState[item.copyId] || { returnStatus: 1 };
                const isDamagedOrLost = currentItem.returnStatus === 2 || currentItem.returnStatus === 3;

                return (
                  <div
                    key={item.copyId}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3"
                  >
                    <div className="flex items-center space-x-3">
                      <img
                        src={item.coverImageUrl || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=200'}
                        alt={item.bookTitle}
                        className="w-10 h-14 object-cover rounded-lg flex-shrink-0"
                      />
                      <div className="truncate">
                        <h5 className="text-xs font-bold text-slate-900 truncate">{item.bookTitle}</h5>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span>Mã vạch: <b className="font-mono text-slate-700">{item.barcode}</b></span>
                          <span>•</span>
                          <span>Giá sách: <b className="text-indigo-600 font-bold">{formatVND(item.price || 0)}</b></span>
                        </div>
                      </div>
                    </div>

                    {/* Condition Selector */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Tốt (Bình thường)', val: 1, color: 'text-emerald-700 border-emerald-300' },
                        { label: 'Hư hỏng / Rách', val: 2, color: 'text-amber-700 border-amber-300' },
                        { label: 'Làm mất sách', val: 3, color: 'text-rose-700 border-rose-300' },
                      ].map((cond) => (
                        <button
                          key={cond.val}
                          type="button"
                          onClick={() => handleConditionChange(item, cond.val)}
                          className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all text-center cursor-pointer ${
                            currentItem.returnStatus === cond.val
                              ? 'bg-white shadow-sm ring-2 ring-indigo-500/20 ' + cond.color
                              : 'bg-white/50 border-slate-200 text-slate-500 hover:bg-white'
                          }`}
                        >
                          {cond.label}
                        </button>
                      ))}
                    </div>

                    {/* TRƯỜNG HỢP 1: HƯ HỎNG / RÁCH (Nhập % tự tính hoặc nhập sẵn số tiền) */}
                    {currentItem.returnStatus === 2 && (
                      <div className="space-y-3 pt-3 border-t border-slate-200/80">
                        <div className="flex items-center justify-between text-xs bg-amber-50/80 p-2.5 rounded-xl border border-amber-200/70">
                          <span className="text-amber-900 font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                            Nhập % hư hại để tự nhân giá sách hoặc nhập trực tiếp số tiền phạt:
                          </span>
                          <span className="font-mono font-bold text-amber-900 bg-white px-2 py-0.5 rounded border border-amber-200 text-[11px] whitespace-nowrap">
                            Giá sách: {formatVND(item.price || 0)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* Nhập % và số tiền phạt */}
                          <div className="space-y-2.5">
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                                  <Percent className="w-3.5 h-3.5 text-indigo-600" />
                                  Tỷ lệ hư hại (%):
                                </label>
                                {item.price > 0 && currentItem.damagePercent && (
                                  <span className="text-[10px] text-slate-500 font-mono">
                                    = {formatVND(item.price)} × {currentItem.damagePercent}%
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <div className="relative flex-1">
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    placeholder="Nhập %..."
                                    value={currentItem.damagePercent ?? ''}
                                    onChange={(e) => handleDamagePercentChange(item, e.target.value)}
                                    className="w-full text-xs p-2 pr-6 bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                                  />
                                  <span className="absolute right-2.5 top-2 text-xs font-bold text-slate-400">%</span>
                                </div>
                                {[20, 50, 100].map((pct) => (
                                  <button
                                    key={pct}
                                    type="button"
                                    onClick={() => handleDamagePercentChange(item, String(pct))}
                                    className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
                                      Number(currentItem.damagePercent) === pct
                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                    }`}
                                  >
                                    {pct}%
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                                Tiền phạt bồi hoàn (đ):
                              </label>
                              <div className="relative">
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="Nhập số tiền..."
                                  value={currentItem.fineAmount || ''}
                                  onChange={(e) => handleFineAmountChange(item, e.target.value)}
                                  className="w-full text-xs p-2 pr-8 bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 font-extrabold text-amber-700 font-mono"
                                />
                                <span className="absolute right-2.5 top-2 text-xs font-bold text-slate-400">₫</span>
                              </div>
                            </div>
                          </div>

                          {/* Mô tả lỗi */}
                          <div className="flex flex-col">
                            <label className="text-[11px] font-bold text-slate-700 block mb-1">
                              Mô tả lỗi / thiệt hại:
                            </label>
                            <textarea
                              rows="4"
                              placeholder="Ví dụ: Rách trang 10-15, hỏng gáy sách..."
                              value={currentItem.damageNote || ''}
                              onChange={(e) =>
                                setReturnItemsState((prev) => ({
                                  ...prev,
                                  [item.copyId]: { ...prev[item.copyId], damageNote: e.target.value },
                                }))
                              }
                              className="w-full text-xs p-2 bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500 flex-1 resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TRƯỜNG HỢP 2: LÀM MẤT SÁCH (Tự động nhân DAMAGED_BOOK_FINE_MULTIPLIER không cần nhập) */}
                    {currentItem.returnStatus === 3 && (
                      <div className="space-y-3 pt-3 border-t border-slate-200/80">
                        <div className="bg-rose-50/80 p-3 rounded-2xl border border-rose-200 space-y-2">
                          <div className="flex items-center justify-between flex-wrap gap-1">
                            <span className="text-xs font-black text-rose-800 flex items-center gap-1.5">
                              <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                              Tự động áp dụng hệ số phạt mất sách theo Settings:
                            </span>
                            <span className="text-[10px] font-mono font-bold bg-white text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md">
                              DAMAGED_BOOK_FINE_MULTIPLIER = {damageMultiplier}
                            </span>
                          </div>

                          <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-rose-100 text-xs">
                            <span className="text-slate-600">
                              Công thức: <b className="text-slate-800">{formatVND(item.price || 0)}</b> × <b className="text-rose-600 font-mono">{damageMultiplier}</b>
                            </span>
                            <div className="text-right">
                              <span className="text-[10px] text-slate-400 block font-semibold">Tiền phạt tự tính:</span>
                              <span className="text-base font-black text-rose-700 font-mono">
                                {formatVND(currentItem.fineAmount || (Number(item.price) || 0) * damageMultiplier)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-bold text-slate-700 block mb-1">
                              Tiền phạt bồi hoàn (đ) - Tự động tính:
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                readOnly
                                value={currentItem.fineAmount || ''}
                                className="w-full text-xs p-2 pr-8 bg-slate-100 rounded-xl border border-slate-300 font-extrabold text-rose-700 font-mono cursor-not-allowed select-all"
                                title="Đã tự động tính theo hệ số quy định trong Settings, không cần nhập"
                              />
                              <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                            </div>
                            <span className="text-[10px] text-emerald-600 font-semibold block mt-1">
                              ✓ Đã tự động áp dụng hệ số x{damageMultiplier}, không cần nhập tiền
                            </span>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-slate-700 block mb-1">
                              Mô tả lỗi / thiệt hại:
                            </label>
                            <input
                              type="text"
                              value={currentItem.damageNote || ''}
                              onChange={(e) =>
                                setReturnItemsState((prev) => ({
                                  ...prev,
                                  [item.copyId]: { ...prev[item.copyId], damageNote: e.target.value },
                                }))
                              }
                              className="w-full text-xs p-2 bg-white rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* General Note */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Ghi chú chung cho phiếu trả:
              </label>
              <input
                type="text"
                value={returnGeneralNote}
                onChange={(e) => setReturnGeneralNote(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>

            <div className="pt-2 flex gap-3 border-t border-slate-100">
              <button
                onClick={() => setReturnModalRecord(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Hủy
              </button>
              <button
                onClick={handleSubmitReturn}
                disabled={actionLoading}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 cursor-pointer"
              >
                {actionLoading ? 'Đang hoàn tất...' : 'Xác Nhận Trả Sách'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EMAIL WARNING CONFIRMATION MODAL (Hộp thoại nổi xác nhận gửi email cảnh báo) */}
      {emailModalRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200/80 space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center border border-amber-100 flex-shrink-0">
                  <Mail className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Gửi Email Cảnh Báo Quá Hạn
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Phiếu mượn {formatId(emailModalRecord.borrowId || emailModalRecord.borrowRecordId)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEmailModalRecord(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Info Card */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2.5 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500">Độc giả:</span>
                <span className="font-bold text-slate-800">
                  {emailModalRecord.userName || emailModalRecord.readerName || `User #${emailModalRecord.userId}`}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500">Hạn trả sách (Due Date):</span>
                <span className="font-bold text-rose-600">
                  {emailModalRecord.dueDate ? new Date(emailModalRecord.dueDate).toLocaleDateString('vi-VN') : '—'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                Hệ thống sẽ gửi email trực tiếp thông báo tình trạng quá hạn và đôn đốc bạn đọc mang sách đến thư viện hoàn trả hoặc nộp phạt theo quy định.
              </p>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEmailModalRecord(null)}
                disabled={actionLoading}
                className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                Huỷ bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmSendEmail}
                disabled={actionLoading}
                className="flex-1 py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-amber-200 flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                {actionLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang gửi mail...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>Gửi Email Ngay</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BorrowManagement;
