import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Cpu,
  Clock,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Calendar,
  CalendarDays,
  Filter,
  Search,
  Eye,
  X,
  History,
  Bot,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw
} from 'lucide-react';
import { librarianApi } from '../../api/librarian';

export const LibrarianAutoTasks = () => {
  const { showToast } = useOutletContext() || {};

  // Tab: 'tasks' hoặc 'logs'
  const [activeTab, setActiveTab] = useState('tasks');

  // Tasks state
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [executingTaskCode, setExecutingTaskCode] = useState(null);

  // Logs state
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  // Log filter
  const [filterTaskCode, setFilterTaskCode] = useState('');
  const [filterTriggerType, setFilterTriggerType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [activeDatePreset, setActiveDatePreset] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Log Detail Modal
  const [selectedLog, setSelectedLog] = useState(null);

  // 1. Fetch tasks
  const fetchTasks = async () => {
    setLoadingTasks(true);
    try {
      const res = await librarianApi.getAutoTasks();
      if (res.data?.success) {
        setTasks(res.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching auto tasks:', err);
      if (showToast) showToast('Không thể tải danh sách tác vụ tự động', 'error');
    } finally {
      setLoadingTasks(false);
    }
  };

  // 2. Fetch logs with pagination & date filter
  const fetchLogs = async (targetPage = page, customSize = size) => {
    setLoadingLogs(true);
    try {
      const params = {
        taskCode: filterTaskCode || undefined,
        triggerType: filterTriggerType || undefined,
        status: filterStatus || undefined,
        fromDate: filterFromDate || undefined,
        toDate: filterToDate || undefined,
        keyword: searchKeyword.trim() || undefined,
        page: targetPage,
        size: customSize,
      };
      const res = await librarianApi.getAutoLogs(params);
      if (res.data?.success) {
        const pageData = res.data.data;
        setLogs(pageData.content || []);
        setTotalPages(pageData.totalPages || 1);
        setTotalElements(pageData.totalElements || 0);
        setPage(pageData.page || 0);
      }
    } catch (err) {
      console.error('Error fetching auto logs:', err);
      if (showToast) showToast('Không thể tải nhật ký tác vụ', 'error');
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchLogs(0, size);
  }, []);

  useEffect(() => {
    if (activeTab === 'logs') {
      fetchLogs(0, size);
    }
  }, [activeTab, filterTaskCode, filterTriggerType, filterStatus, filterFromDate, filterToDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchLogs(0, size);
  };

  // Helper date format YYYY-MM-DD
  const formatYMD = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Date Presets Handler
  const handleApplyDatePreset = (presetKey) => {
    setActiveDatePreset(presetKey);
    const today = new Date();

    if (presetKey === 'ALL') {
      setFilterFromDate('');
      setFilterToDate('');
    } else if (presetKey === 'TODAY') {
      const dStr = formatYMD(today);
      setFilterFromDate(dStr);
      setFilterToDate(dStr);
    } else if (presetKey === 'YESTERDAY') {
      const y = new Date();
      y.setDate(today.getDate() - 1);
      const dStr = formatYMD(y);
      setFilterFromDate(dStr);
      setFilterToDate(dStr);
    } else if (presetKey === '7_DAYS') {
      const past = new Date();
      past.setDate(today.getDate() - 6);
      setFilterFromDate(formatYMD(past));
      setFilterToDate(formatYMD(today));
    } else if (presetKey === '30_DAYS') {
      const past = new Date();
      past.setDate(today.getDate() - 29);
      setFilterFromDate(formatYMD(past));
      setFilterToDate(formatYMD(today));
    } else if (presetKey === 'THIS_MONTH') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setFilterFromDate(formatYMD(firstDay));
      setFilterToDate(formatYMD(today));
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setFilterTaskCode('');
    setFilterTriggerType('');
    setFilterStatus('');
    setFilterFromDate('');
    setFilterToDate('');
    setActiveDatePreset('ALL');
    setSearchKeyword('');
  };

  const hasActiveFilters = Boolean(
    filterTaskCode || filterTriggerType || filterStatus || filterFromDate || filterToDate || searchKeyword
  );

  // 3. Trigger task now (Manual execution by Librarian)
  const handleTriggerNow = async (taskCode) => {
    setExecutingTaskCode(taskCode);
    try {
      const res = await librarianApi.triggerAutoTask(taskCode);
      if (showToast) showToast(res.data?.message || 'Kích hoạt tác vụ thành công!', 'success');
      fetchTasks();
      fetchLogs(0, size);
    } catch (err) {
      console.error('Trigger now error:', err);
      if (showToast) showToast(err.response?.data?.message || 'Kích hoạt tác vụ thất bại', 'error');
    } finally {
      setExecutingTaskCode(null);
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'Chưa chạy';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const formatActiveDays = (days) => {
    if (!days || days === 'ALL') return 'Mỗi ngày (T2 - CN)';
    if (days === 'MON,TUE,WED,THU,FRI') return 'Thứ 2 đến Thứ 6';
    if (days === 'SAT,SUN') return 'Cuối tuần (T7, CN)';
    return days;
  };

  // Pagination page numbers generator
  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    let start = Math.max(0, page - 2);
    let end = Math.min(totalPages - 1, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(0, end - maxVisible + 1);
    }
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-full mb-1">
            <Cpu className="w-3.5 h-3.5" />
            <span>Khu Vực Nghiệp Vụ Thủ Thư</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Tác Vụ Tự Động & Nhật Ký Hệ Thống
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Xem trạng thái các Cron Job định kỳ của hệ thống, kích hoạt chạy quét kiểm tra tức thì và theo dõi toàn bộ lịch sử hoạt động chi tiết.
          </p>
        </div>

        {/* Tab switch buttons */}
        <div className="flex items-center space-x-1.5 p-1.5 bg-slate-100 rounded-2xl border border-slate-200 self-start md:self-auto">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'tasks'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cpu className="w-4 h-4" />
            <span>Danh Sách Tác Vụ</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-extrabold">
              {tasks.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'logs'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Nhật Ký Làm Việc</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-extrabold">
              {totalElements}
            </span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: DANH SÁCH TÁC VỤ (CHỈ CHO PHÉP CHẠY, KHÔNG CHO PHÉP SỬA)           */}
      {/* ========================================================================= */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1 text-xs text-slate-500 font-medium">
            <span className="flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
              <span>
                Thủ thư có thể chủ động bấm <b>"Chạy ngay"</b> để hệ thống kiểm tra và cập nhật dữ liệu tự động tức thì.
              </span>
            </span>

            <button
              onClick={() => {
                fetchTasks();
                fetchLogs(0, size);
              }}
              disabled={loadingTasks || loadingLogs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 shadow-xs transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${loadingTasks || loadingLogs ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>

          {loadingTasks && tasks.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="animate-pulse bg-white rounded-3xl p-6 h-60 border border-slate-200/80" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {tasks.map((task) => (
                <div
                  key={task.taskId}
                  className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  {/* Header: Code + Read-only Status Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md font-semibold tracking-wide uppercase">
                      {task.taskCode}
                    </span>

                    {task.isEnabled ? (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Đang bật Cron</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        <span>Tạm tắt</span>
                      </span>
                    )}
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug mb-1">
                      {task.taskName}
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed line-clamp-2" title={task.description}>
                      {task.description}
                    </p>
                  </div>

                  {/* Schedule Info Box */}
                  <div className="p-3 bg-slate-50/80 rounded-2xl border border-slate-100 text-[11px] space-y-1.5">
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Clock className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Giờ chạy:</span>
                      </span>
                      <span className="font-mono font-bold text-slate-800">{task.runTime || 'Theo cấu hình'}</span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Ngày hoạt động:</span>
                      </span>
                      <span className="font-semibold text-slate-700">{formatActiveDays(task.activeDays)}</span>
                    </div>

                    <div className="pt-1.5 border-t border-slate-200/60 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">Chạy gần nhất:</span>
                      <span className="text-[10px] font-mono text-slate-600 font-semibold">
                        {formatDateTime(task.lastRunAt)}
                      </span>
                    </div>

                    {task.lastRunStatus && (
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-[10px] text-slate-400">Kết quả:</span>
                        <span
                          className={`text-[10px] font-bold flex items-center gap-1 ${
                            task.lastRunStatus === 'SUCCESS' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {task.lastRunStatus === 'SUCCESS' ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              <span>Thành công</span>
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-3 h-3 text-rose-500" />
                              <span>Thất bại</span>
                            </>
                          )}
                        </span>
                      </div>
                    )}

                    {task.lastRunMessage && (
                      <p className="text-[10px] text-slate-500 italic truncate pt-0.5" title={task.lastRunMessage}>
                        "{task.lastRunMessage}"
                      </p>
                    )}
                  </div>

                  {/* Action: CHỈ CHO PHÉP CHẠY, KHÔNG CHO PHÉP CHỈNH SỬA */}
                  <button
                    type="button"
                    onClick={() => handleTriggerNow(task.taskCode)}
                    disabled={executingTaskCode === task.taskCode}
                    className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-100 flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    {executingTaskCode === task.taskCode ? (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    <span>{executingTaskCode === task.taskCode ? 'Đang thực thi...' : 'Chạy ngay'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: NHẬT KÝ LÀM VIỆC (LOGS VIEWER)                                     */}
      {/* ========================================================================= */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 text-xs font-bold text-slate-700">
              <div className="flex items-center space-x-2">
                <Filter className="w-4 h-4 text-indigo-600" />
                <span>Bộ Lọc Nhật Ký Làm Việc</span>
              </div>
              <div className="flex items-center space-x-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="flex items-center space-x-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Đặt lại bộ lọc</span>
                  </button>
                )}
                <span className="text-[11px] text-slate-400 font-normal">
                  Tổng cộng: <b className="text-slate-700">{totalElements}</b> phiên thực thi
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Task select */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Tác vụ</label>
                <select
                  value={filterTaskCode}
                  onChange={(e) => setFilterTaskCode(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="">-- Tất cả tác vụ --</option>
                  {tasks.map((t) => (
                    <option key={t.taskCode} value={t.taskCode}>
                      {t.taskName} ({t.taskCode})
                    </option>
                  ))}
                </select>
              </div>

              {/* Trigger Type select */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Hình thức</label>
                <select
                  value={filterTriggerType}
                  onChange={(e) => setFilterTriggerType(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="">-- Tất cả hình thức --</option>
                  <option value="AUTO">🤖 Tự động (Cron Job)</option>
                  <option value="MANUAL">👤 Thủ công (Librarian/Admin)</option>
                </select>
              </div>

              {/* Status select */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Trạng thái</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="">-- Tất cả trạng thái --</option>
                  <option value="SUCCESS">Thành công</option>
                  <option value="FAILED">Thất bại</option>
                </select>
              </div>

              {/* Search input */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Từ khóa</label>
                <form onSubmit={handleSearchSubmit} className="relative">
                  <input
                    type="text"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    placeholder="Tìm theo nội dung, người quét..."
                    className="w-full text-xs px-3 py-2 pr-8 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </div>

            {/* Date filter row: From Date, To Date & Quick Presets */}
            <div className="pt-2 border-t border-slate-100/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center space-x-1.5 text-xs text-slate-600">
                  <CalendarDays className="w-4 h-4 text-indigo-600" />
                  <span className="font-bold text-[11px]">Từ ngày:</span>
                  <input
                    type="date"
                    value={filterFromDate}
                    onChange={(e) => {
                      setActiveDatePreset('CUSTOM');
                      setFilterFromDate(e.target.value);
                    }}
                    className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center space-x-1.5 text-xs text-slate-600">
                  <span className="font-bold text-[11px]">Đến ngày:</span>
                  <input
                    type="date"
                    value={filterToDate}
                    onChange={(e) => {
                      setActiveDatePreset('CUSTOM');
                      setFilterToDate(e.target.value);
                    }}
                    className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[10px] text-slate-400 font-semibold mr-1">Lọc nhanh:</span>
                {[
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'TODAY', label: 'Hôm nay' },
                  { key: 'YESTERDAY', label: 'Hôm qua' },
                  { key: '7_DAYS', label: '7 ngày' },
                  { key: '30_DAYS', label: '30 ngày' },
                  { key: 'THIS_MONTH', label: 'Tháng này' },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleApplyDatePreset(item.key)}
                    className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all cursor-pointer ${
                      activeDatePreset === item.key
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Logs Table Card */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                  <tr>
                    <th className="py-3.5 px-4">Thời Gian & Cập Nhật</th>
                    <th className="py-3.5 px-4">Tác Vụ</th>
                    <th className="py-3.5 px-4">Hình Thức Kích Hoạt</th>
                    <th className="py-3.5 px-4 text-center">Số Lần Chạy</th>
                    <th className="py-3.5 px-4 text-center">Trạng Thái</th>
                    <th className="py-3.5 px-4">Tóm Tắt Kết Quả</th>
                    <th className="py-3.5 px-4 text-right">Chi Tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {loadingLogs ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center space-y-2">
                          <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                          <span>Đang tải danh sách nhật ký...</span>
                        </div>
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        <History className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <span>Chưa có bản ghi nhật ký nào phù hợp với bộ lọc</span>
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.logId} className="hover:bg-slate-50/70 transition-colors">
                        {/* Time */}
                        <td className="py-3.5 px-4 font-mono text-[11px] space-y-0.5">
                          <div className="text-slate-900 font-semibold">
                            {formatDateTime(log.createdAt)}
                          </div>
                          {log.executionCount > 1 && (
                            <div className="text-[10px] text-slate-400">
                              Lần cuối: {formatDateTime(log.updatedAt)}
                            </div>
                          )}
                        </td>

                        {/* Task */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{log.taskName}</div>
                          <span className="font-mono text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded">
                            {log.taskCode}
                          </span>
                        </td>

                        {/* Trigger Type */}
                        <td className="py-3.5 px-4">
                          {log.triggerType === 'AUTO' ? (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-100">
                              <Bot className="w-3 h-3 text-purple-600" />
                              <span>Hệ Thống (Cron)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-100">
                              <UserCheck className="w-3 h-3 text-sky-600" />
                              <span title={`Người quét: ${log.triggeredByName}`}>
                                Thủ công: {log.triggeredByName}
                              </span>
                            </span>
                          )}
                        </td>

                        {/* Execution Count with Badge */}
                        <td className="py-3.5 px-4 text-center">
                          {log.executionCount > 1 ? (
                            <span
                              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-black bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shadow-orange-100"
                              title={`Tác vụ này đã chạy liên tiếp ${log.executionCount} lần`}
                            >
                              <RotateCcw className="w-3 h-3 animate-spin" style={{ animationDuration: '6s' }} />
                              <span>x{log.executionCount} lần</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                              1 lần
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 text-center">
                          {log.status === 'SUCCESS' ? (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Thành công</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-100">
                              <AlertCircle className="w-3 h-3 text-rose-600" />
                              <span>Thất bại</span>
                            </span>
                          )}
                        </td>

                        {/* Summary */}
                        <td className="py-3.5 px-4 max-w-xs truncate text-slate-600 text-[11px]" title={log.resultSummary}>
                          {log.resultSummary || 'Hoàn thành tác vụ'}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="p-1.5 hover:bg-slate-200 text-slate-500 hover:text-indigo-600 rounded-lg transition-colors cursor-pointer"
                            title="Xem chi tiết log"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Toolbar */}
            {totalElements > 0 && (
              <div className="px-5 py-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs font-semibold text-slate-600 bg-slate-50/40">
                {/* Left: Summary & Page Size */}
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Hiển thị{' '}
                    <strong className="text-slate-900 font-bold">
                      {page * size + 1} - {Math.min((page + 1) * size, totalElements)}
                    </strong>{' '}
                    trên tổng số <strong className="text-slate-900 font-bold">{totalElements}</strong> bản ghi
                  </span>

                  <div className="flex items-center space-x-1.5 pl-3 border-l border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium">Số dòng:</span>
                    <select
                      value={size}
                      onChange={(e) => {
                        const newSize = Number(e.target.value);
                        setSize(newSize);
                        fetchLogs(0, newSize);
                      }}
                      className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value={10}>10 dòng</option>
                      <option value={15}>15 dòng</option>
                      <option value={25}>25 dòng</option>
                      <option value={50}>50 dòng</option>
                      <option value={100}>100 dòng</option>
                    </select>
                  </div>
                </div>

                {/* Right: Page Navigation */}
                {totalPages > 1 && (
                  <div className="flex items-center space-x-1 self-center md:self-auto">
                    {/* First Page */}
                    <button
                      type="button"
                      onClick={() => fetchLogs(0)}
                      disabled={page <= 0}
                      title="Trang đầu"
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all cursor-pointer"
                    >
                      <ChevronsLeft className="w-4 h-4" />
                    </button>

                    {/* Previous Page */}
                    <button
                      type="button"
                      onClick={() => fetchLogs(Math.max(0, page - 1))}
                      disabled={page <= 0}
                      title="Trang trước"
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {/* Page Numbers */}
                    {getPageNumbers().map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => fetchLogs(pNum)}
                        className={`min-w-[32px] h-8 px-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                          page === pNum
                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {pNum + 1}
                      </button>
                    ))}

                    {/* Next Page */}
                    <button
                      type="button"
                      onClick={() => fetchLogs(Math.min(totalPages - 1, page + 1))}
                      disabled={page >= totalPages - 1}
                      title="Trang sau"
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    {/* Last Page */}
                    <button
                      type="button"
                      onClick={() => fetchLogs(totalPages - 1)}
                      disabled={page >= totalPages - 1}
                      title="Trang cuối"
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all cursor-pointer"
                    >
                      <ChevronsRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CHI TIẾT NHẬT KÝ THỰC THI                                         */}
      {/* ========================================================================= */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-slate-200/80 animate-in zoom-in-95 duration-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <History className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Chi Tiết Phiên Làm Việc #{selectedLog.logId}</h3>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-400">Tác vụ:</span>
                <span className="font-bold text-slate-900">{selectedLog.taskName} ({selectedLog.taskCode})</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-400">Hình thức:</span>
                <span className="font-bold">
                  {selectedLog.triggerType === 'AUTO' ? '🤖 Tự động (System Cron)' : `👤 Thủ công (${selectedLog.triggeredByName})`}
                </span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-400">Số lần chạy liên tiếp:</span>
                <span className="font-black text-amber-600 text-sm">
                  {selectedLog.executionCount} lần
                </span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-400">Thời gian bắt đầu:</span>
                <span className="font-mono text-slate-700">{formatDateTime(selectedLog.createdAt)}</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-400">Cập nhật lần cuối:</span>
                <span className="font-mono text-slate-700">{formatDateTime(selectedLog.updatedAt)}</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-400">Trạng thái:</span>
                <span
                  className={`font-bold ${
                    selectedLog.status === 'SUCCESS' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {selectedLog.status === 'SUCCESS' ? 'Thành công' : 'Thất bại'}
                </span>
              </div>

              <div>
                <span className="text-slate-400 block mb-1">Kết quả tóm tắt:</span>
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-slate-800 leading-relaxed font-sans">
                  {selectedLog.resultSummary || 'Không có ghi chú kết quả.'}
                </div>
              </div>

              {selectedLog.errorMessage && (
                <div>
                  <span className="text-rose-500 font-bold block mb-1">Chi tiết lỗi:</span>
                  <div className="p-3 bg-rose-50 rounded-2xl border border-rose-200 text-rose-700 font-mono text-[11px] break-all">
                    {selectedLog.errorMessage}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LibrarianAutoTasks;