import React, { useState, useEffect } from 'react';
import {
  ShieldBan,
  Search,
  CheckCircle2,
  Lock,
  Unlock,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Clock,
  User,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { librarianApi } from '../../api/librarian';
import { formatId } from '../../utils/format';

export const BlacklistManagement = () => {
  const [selectedActive, setSelectedActive] = useState(''); // '' means all, 'true', 'false'
  const [keyword, setKeyword] = useState('');
  const [blacklists, setBlacklists] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // Add Blacklist Modal & Reader Selection
  const [showAddModal, setShowAddModal] = useState(false);
  const [addUserId, setAddUserId] = useState('');
  const [addReason, setAddReason] = useState('');
  const [readerSearchKeyword, setReaderSearchKeyword] = useState('');
  const [readerSearchResults, setReaderSearchResults] = useState([]);
  const [loadingReaders, setLoadingReaders] = useState(false);
  const [selectedReader, setSelectedReader] = useState(null);
  const [isReaderDropdownOpen, setIsReaderDropdownOpen] = useState(false);

  // Unlock Modal
  const [unlockModalId, setUnlockModalId] = useState(null);
  const [unlockNote, setUnlockNote] = useState('');

  const filterTabs = [
    { label: 'Tất cả hồ sơ', value: '' },
    { label: 'Đang bị khóa (Active)', value: 'true' },
    { label: 'Đã mở khóa (Unlocked)', value: 'false' },
  ];

  const fetchBlacklists = async () => {
    setLoading(true);
    try {
      const params = { page, size: 10 };
      if (selectedActive !== '') params.isActive = selectedActive === 'true';
      if (keyword.trim()) params.keyword = keyword.trim();

      const res = await librarianApi.getBlacklists(params);
      const pageData = res.data?.data;
      if (pageData) {
        setBlacklists(pageData.content || []);
        setTotalPages(pageData.totalPages || 0);
      } else {
        setBlacklists([]);
        setTotalPages(0);
      }
    } catch (err) {
      console.error('Error fetching blacklists:', err);
      setBlacklists([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlacklists();
  }, [selectedActive, page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(0);
    fetchBlacklists();
  };

  const fetchReaders = async (kw = '') => {
    setLoadingReaders(true);
    try {
      const res = await librarianApi.searchReaders({ keyword: kw ? kw.trim() : '', limit: 15 });
      setReaderSearchResults(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching readers for blacklist modal:', err);
      setReaderSearchResults([]);
    } finally {
      setLoadingReaders(false);
    }
  };

  const handleOpenAddModal = () => {
    setSelectedReader(null);
    setReaderSearchKeyword('');
    setReaderSearchResults([]);
    setIsReaderDropdownOpen(false);
    setAddUserId('');
    setAddReason('');
    setShowAddModal(true);
    fetchReaders('');
  };

  const handleSelectReader = (reader) => {
    setSelectedReader(reader);
    setAddUserId(reader.userId);
    setIsReaderDropdownOpen(false);
    setReaderSearchKeyword('');
  };

  const handleClearSelectedReader = () => {
    setSelectedReader(null);
    setAddUserId('');
    setReaderSearchKeyword('');
    fetchReaders('');
  };

  // Add to Blacklist
  const handleSubmitAdd = async (e) => {
    e.preventDefault();
    if (!addUserId || !addReason.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng chọn độc giả và nhập lý do vi phạm' });
      return;
    }
    setActionLoading(true);
    try {
      const payload = {
        userId: Number(addUserId),
        reason: addReason.trim(),
      };
      const res = await librarianApi.addBlacklist(payload);
      setMessage({ type: 'success', text: res.data?.message || 'Đã thêm độc giả vào danh sách hạn chế!' });
      setShowAddModal(false);
      setSelectedReader(null);
      setAddUserId('');
      setAddReason('');
      await fetchBlacklists();
    } catch (err) {
      console.error('Error adding to blacklist:', err);
      setMessage({ type: 'error', text: err.response?.data?.message || 'Thêm vào danh sách hạn chế thất bại' });
    } finally {
      setActionLoading(false);
    }
  };

  // Unlock Reader
  const handleSubmitUnlock = async () => {
    if (!unlockModalId) return;
    setActionLoading(true);
    try {
      const res = await librarianApi.unlockBlacklist(unlockModalId, { note: unlockNote.trim() });
      setMessage({ type: 'success', text: res.data?.message || 'Mở khóa độc giả thành công!' });
      setUnlockModalId(null);
      setUnlockNote('');
      await fetchBlacklists();
    } catch (err) {
      console.error('Error unlocking reader:', err);
      setMessage({ type: 'error', text: err.response?.data?.message || 'Mở khóa độc giả thất bại' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <ShieldBan className="w-7 h-7 text-slate-700" />
            Danh Sách Độc Giả Bị Hạn Chế (Blacklist)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Quản lý độc giả vi phạm nhiều lần, chặn đặt mượn sách và mở khóa sau khi hoàn tất bồi hoàn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm độc giả vào Blacklist</span>
          </button>
        </div>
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

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex items-center space-x-1.5 overflow-x-auto w-full md:w-auto scrollbar-none pb-1 md:pb-0">
          {filterTabs.map((t) => (
            <button
              key={t.value}
              onClick={() => {
                setSelectedActive(t.value);
                setPage(0);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedActive === t.value
                  ? 'bg-slate-900 text-white shadow-sm'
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
            placeholder="Tìm tên, email, SĐT độc giả..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-slate-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        </form>
      </div>

      {/* Table */}
      {loading ? (
        <div className="min-h-[350px] bg-white rounded-3xl border border-slate-200/80 p-8 flex flex-col items-center justify-center space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-slate-700 border-t-transparent"></div>
          <p className="text-xs font-semibold text-slate-500">Đang tải danh sách hạn chế...</p>
        </div>
      ) : blacklists.length === 0 ? (
        <div className="min-h-[350px] bg-white rounded-3xl border border-slate-200/80 p-8 flex flex-col items-center justify-center space-y-3 text-center">
          <ShieldCheck className="w-12 h-12 text-emerald-500" />
          <h3 className="text-sm font-bold text-slate-800">Không có độc giả nào bị hạn chế</h3>
          <p className="text-xs text-slate-500">Toàn bộ độc giả hiện tại đều có tư cách bình thường.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Mã</th>
                    <th className="py-3.5 px-4">Độc giả</th>
                    <th className="py-3.5 px-4">Lý do bị hạn chế</th>
                    <th className="py-3.5 px-4">Người lập</th>
                    <th className="py-3.5 px-4">Ngày ghi nhận</th>
                    <th className="py-3.5 px-4 text-center">Trạng thái</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {blacklists.map((b) => (
                    <tr key={b.blacklistId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                        #{b.blacklistId}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{b.userName}</span>
                          {b.userId && (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              {formatId(b.userId)}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 block mt-0.5">{b.userEmail} • {b.userPhone || 'Chưa cập nhật SĐT'}</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-[220px]">
                        <span className="line-clamp-2">{b.reason}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        {b.createdByType === 1 || !b.createdByUserName ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                            🤖 Hệ thống tự động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            👤 {b.createdByUserName}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {b.createdAt ? new Date(b.createdAt).toLocaleString('vi-VN') : 'N/A'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {b.isActive ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <Lock className="w-3 h-3 mr-1" /> Đang khóa
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Unlock className="w-3 h-3 mr-1" /> Đã mở
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {b.isActive && (
                          <button
                            onClick={() => setUnlockModalId(b.blacklistId)}
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg text-xs flex items-center gap-1 ml-auto cursor-pointer transition-colors"
                          >
                            <Unlock className="w-3.5 h-3.5" /> Mở khóa
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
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

      {/* ADD BLACKLIST MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitAdd}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldBan className="w-5 h-5 text-rose-600" />
                Thêm Độc Giả Vào Blacklist
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chọn độc giả */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Chọn Độc Giả Cần Hạn Chế *
              </label>

              {selectedReader ? (
                <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-2xl flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {selectedReader.avatarUrl ? (
                      <img
                        src={selectedReader.avatarUrl}
                        alt={selectedReader.fullName}
                        className="w-9 h-9 rounded-full object-cover border border-rose-300 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-rose-200 text-rose-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {selectedReader.fullName?.charAt(0) || <User className="w-4 h-4" />}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {selectedReader.fullName}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-rose-100 text-rose-700 rounded-md font-semibold">
                          {formatId(selectedReader.userId)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {selectedReader.email || selectedReader.phone || 'Chưa có thông tin liên hệ'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClearSelectedReader}
                    className="px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-100 rounded-lg transition-colors flex-shrink-0 cursor-pointer"
                  >
                    Đổi độc giả
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Tìm theo tên, email, SĐT hoặc Mã độc giả..."
                      value={readerSearchKeyword}
                      onChange={(e) => {
                        const val = e.target.value;
                        setReaderSearchKeyword(val);
                        setIsReaderDropdownOpen(true);
                        fetchReaders(val);
                      }}
                      onFocus={() => {
                        setIsReaderDropdownOpen(true);
                        if (readerSearchResults.length === 0) {
                          fetchReaders(readerSearchKeyword);
                        }
                      }}
                      className="w-full text-xs pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    {readerSearchKeyword && (
                      <button
                        type="button"
                        onClick={() => {
                          setReaderSearchKeyword('');
                          fetchReaders('');
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Dropdown danh sách kết quả */}
                  {isReaderDropdownOpen && (
                    <div className="absolute z-20 left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl divide-y divide-slate-100">
                      {loadingReaders ? (
                        <div className="p-3 text-center text-xs text-slate-400">
                          Đang tìm kiếm độc giả...
                        </div>
                      ) : readerSearchResults.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-400">
                          Không tìm thấy độc giả phù hợp
                        </div>
                      ) : (
                        readerSearchResults.map((u) => (
                          <button
                            key={u.userId}
                            type="button"
                            onClick={() => handleSelectReader(u)}
                            className="w-full p-2.5 text-left hover:bg-rose-50/60 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {u.avatarUrl ? (
                                <img
                                  src={u.avatarUrl}
                                  alt={u.fullName}
                                  className="w-7 h-7 rounded-full object-cover border border-slate-200 flex-shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                                  {u.fullName?.charAt(0) || <User className="w-3.5 h-3.5" />}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-slate-900 truncate">
                                    {u.fullName}
                                  </span>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded font-semibold">
                                    {formatId(u.userId)}
                                  </span>
                                </div>
                                <span className="text-[11px] text-slate-400 block truncate">
                                  {u.email} {u.phone ? `• ${u.phone}` : ''}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] text-rose-600 font-bold whitespace-nowrap flex-shrink-0">
                              Chọn
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Lý do đưa vào danh sách hạn chế *
              </label>
              <textarea
                rows={3}
                required
                placeholder="Ví dụ: Làm mất sách nhiều lần và không hợp tác nộp phạt tại quầy..."
                value={addReason}
                onChange={(e) => setAddReason(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
              >
                {actionLoading ? 'Đang thêm...' : 'Khóa Độc Giả'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* UNLOCK MODAL */}
      {unlockModalId && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Unlock className="w-5 h-5 text-emerald-600" />
                Mở Khóa Độc Giả #{unlockModalId}
              </h3>
              <button
                onClick={() => setUnlockModalId(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Xác nhận mở khóa tư cách mượn sách cho độc giả này sau khi đã giải quyết xong các vi phạm.
            </p>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Ghi chú mở khóa (Lưu vết):
              </label>
              <textarea
                rows={2}
                value={unlockNote}
                onChange={(e) => setUnlockNote(e.target.value)}
                placeholder="Ví dụ: Độc giả đã hoàn tất nộp phạt và bồi hoàn sách..."
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                onClick={() => setUnlockModalId(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Hủy
              </button>
              <button
                onClick={handleSubmitUnlock}
                disabled={actionLoading}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
              >
                {actionLoading ? 'Đang mở...' : 'Xác Nhận Mở Khóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BlacklistManagement;
