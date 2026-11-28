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
  Sliders,
  Filter,
  Search,
  Eye,
  X,
  History,
  ShieldAlert,
  Bot,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react';
import adminApi from '../../api/admin';

export const AutoSystemManagement = () => {
  const { showToast } = useOutletContext() || {};

  // Tab: 'tasks' hoặc 'logs'
  const [activeTab, setActiveTab] = useState('tasks');

  // Tasks state
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [executingTaskCode, setExecutingTaskCode] = useState(null);

  // Edit Schedule Modal
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [scheduleMode, setScheduleMode] = useState('fixed_time'); // 'interval' | 'fixed_time'
  const [selectedInterval, setSelectedInterval] = useState('Mỗi 15 phút');
  const [selectedTime, setSelectedTime] = useState('01:30');
  const [scheduleForm, setScheduleForm] = useState({
    isEnabled: true,
    runTime: '',
    cronExpression: '',
    activeDays: 'ALL',
    activeHoursRange: '00:00-23:59',
    description: '',
  });
  const [savingSchedule, setSavingSchedule] = useState(false);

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
      const res = await adminApi.getAutoTasks();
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
      const res = await adminApi.getAutoLogs(params);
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

  // 3. Toggle task enabled
  const handleToggleTask = async (task) => {
    const newStatus = !task.isEnabled;
    try {
      const res = await adminApi.toggleAutoTask(task.taskId, newStatus);
      if (showToast) showToast(res.data?.message || 'Cập nhật trạng thái thành công', 'success');
      fetchTasks();
    } catch (err) {
      console.error('Toggle error:', err);
      if (showToast) showToast(err.response?.data?.message || 'Không thể đổi trạng thái tác vụ', 'error');
    }
  };

  // 4. Trigger task now (Manual execution)
  const handleTriggerNow = async (taskCode) => {
    setExecutingTaskCode(taskCode);
    try {
      const res = await adminApi.triggerAutoTaskNow(taskCode);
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

  // Interval to Cron mapping
  const INTERVAL_OPTIONS = [
    { label: 'Mỗi 5 phút', value: 'Mỗi 5 phút', cron: '0 0/5 * * * ?' },
    { label: 'Mỗi 15 phút (Khuyến nghị)', value: 'Mỗi 15 phút', cron: '0 0/15 * * * ?' },
    { label: 'Mỗi 30 phút', value: 'Mỗi 30 phút', cron: '0 0/30 * * * ?' },
    { label: 'Mỗi 1 giờ', value: 'Mỗi 1 giờ', cron: '0 0 * * * ?' },
    { label: 'Mỗi 2 giờ', value: 'Mỗi 2 giờ', cron: '0 0 0/2 * * ?' },
    { label: 'Mỗi 6 giờ', value: 'Mỗi 6 giờ', cron: '0 0 0/6 * * ?' },
  ];

  // Helper to convert HH:mm to Cron
  const timeToCron = (timeStr) => {
    if (!timeStr || !timeStr.includes(':')) return '0 30 1 * * ?';
    const [hh, mm] = timeStr.split(':').map((x) => Number(x));
    return `0 ${isNaN(mm) ? 0 : mm} ${isNaN(hh) ? 1 : hh} * * ?`;
  };

  // 5. Open Schedule Modal
  const handleOpenScheduleModal = (task) => {
    setSelectedTask(task);

    const isInterval = task.taskCode === 'CANCEL_EXPIRED_RESERVATIONS' || 
                       (task.runTime && (task.runTime.toLowerCase().includes('phút') || task.runTime.toLowerCase().includes('mỗi')));

    const mode = isInterval ? 'interval' : 'fixed_time';
    setScheduleMode(mode);

    if (isInterval) {
      setSelectedInterval(task.runTime || 'Mỗi 15 phút');
    } else {
      const firstTime = task.runTime?.includes(':') ? task.runTime.split(',')[0].trim() : '01:30';
      setSelectedTime(firstTime);
    }

    setScheduleForm({
      isEnabled: task.isEnabled ?? true,
      runTime: task.runTime || '',
      cronExpression: task.cronExpression || '',
      activeDays: task.activeDays || 'ALL',
      activeHoursRange: task.activeHoursRange || '00:00-23:59',
      description: task.description || '',
    });
    setScheduleModalOpen(true);
  };

  // 6. Submit Schedule Form
  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;

    let computedRunTime = selectedTime;
    let computedCron = timeToCron(selectedTime);

    if (scheduleMode === 'interval') {
      computedRunTime = selectedInterval;
      const matched = INTERVAL_OPTIONS.find((opt) => opt.value === selectedInterval);
      computedCron = matched ? matched.cron : '0 0/15 * * * ?';
    }

    const payload = {
      ...scheduleForm,
      runTime: computedRunTime,
      cronExpression: computedCron,
    };

    setSavingSchedule(true);
    try {
      const res = await adminApi.updateAutoTaskSchedule(selectedTask.taskId, payload);
      if (showToast) showToast(res.data?.message || 'Cập nhật lịch trình thành công!', 'success');
      setScheduleModalOpen(false);
      setSelectedTask(null);
      fetchTasks();
    } catch (err) {
      console.error('Save schedule error:', err);
      if (showToast) showToast(err.response?.data?.message || 'Không thể cập nhật lịch trình', 'error');
    } finally {
      setSavingSchedule(false);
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

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-2xl">
              <Cpu className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Tác Vụ Tự Động & Nhật Ký Hệ Thống
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl pl-11">
            Kiểm soát cấu hình lịch trình Cron Job tự động, bật/tắt chức năng và theo dõi nhật ký thực thi (tự động và thủ công) với cơ chế gộp lần chạy liên tiếp.
          </p>
        </div>

        {/* Tab switcher buttons */}
        <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 self-start md:self-auto">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 ${
              activeTab === 'tasks'
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Cấu Hình Tác Vụ</span>
            <span className="ml-1 px-1.5 py-0.2 bg-indigo-50 text-indigo-700 text-[10px] rounded-full font-black">
              {tasks.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 ${
              activeTab === 'logs'
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Nhật Ký Làm Việc</span>
            <span className="ml-1 px-1.5 py-0.2 bg-slate-200 text-slate-700 text-[10px] rounded-full font-black">
              {totalElements}
            </span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: CẤU HÌNH TÁC VỤ TỰ ĐỘNG                                            */}
      {/* ========================================================================= */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center space-x-2 text-xs font-bold text-slate-700">
              <Bot className="w-4 h-4 text-indigo-600" />
              <span>Danh Sách Tác Vụ Cron Job ({tasks.length})</span>
            </div>
            <button
              onClick={() => {
                fetchTasks();
                fetchLogs(0, size);
              }}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 bg-white border border-slate-200 rounded-xl hover:border-indigo-200 shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${loadingTasks || loadingLogs ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {tasks.map((task) => {
              const isExecuting = executingTaskCode === task.taskCode;
              return (
                <div
                  key={task.taskId}
                  className={`bg-white rounded-3xl p-5 border transition-all duration-200 flex flex-col justify-between ${
                    task.isEnabled
                      ? 'border-slate-200/90 shadow-sm hover:shadow-md'
                      : 'border-slate-200/60 bg-slate-50/50 opacity-80'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top Row: Task Name & Toggle */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                          {task.taskCode}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 mt-1 leading-snug">
                          {task.taskName}
                        </h3>
                      </div>

                      {/* Toggle Switch */}
                      <button
                        onClick={() => handleToggleTask(task)}
                        title={task.isEnabled ? 'Bấm để Tắt tự động' : 'Bấm để Bật tự động'}
                        className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 flex-shrink-0 ${
                          task.isEnabled ? 'bg-indigo-600 justify-end' : 'bg-slate-300 justify-start'
                        }`}
                      >
                        <div className="bg-white w-4 h-4 rounded-full shadow-md transform transition-transform" />
                      </button>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-slate-500 leading-relaxed min-h-[36px]">
                      {task.description || 'Chưa có mô tả cho tác vụ này.'}
                    </p>

                    {/* Schedule Badges */}
                    <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="flex items-center space-x-1.5 text-slate-400">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Giờ chạy:</span>
                        </span>
                        <span className="font-semibold text-slate-800 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                          {task.runTime || task.cronExpression || 'Theo lịch'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600">
                        <span className="flex items-center space-x-1.5 text-slate-400">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Ngày hoạt động:</span>
                        </span>
                        <span className="font-semibold text-indigo-700 bg-indigo-50/70 px-2 py-0.5 rounded">
                          {task.activeDays === 'ALL' ? 'Mỗi ngày (T2-CN)' : task.activeDays}
                        </span>
                      </div>
                    </div>

                    {/* Last Run Info */}
                    <div className="pt-2 border-t border-slate-100 text-[11px] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Chạy gần nhất:</span>
                        <span className="font-mono text-slate-700 font-medium">
                          {formatDateTime(task.lastRunAt)}
                        </span>
                      </div>
                      {task.lastRunStatus && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Kết quả:</span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              task.lastRunStatus === 'SUCCESS'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {task.lastRunStatus === 'SUCCESS' ? '✓ Thành công' : '✕ Thất bại'}
                          </span>
                        </div>
                      )}
                      {task.lastRunMessage && (
                        <p className="text-[10px] text-slate-500 italic truncate" title={task.lastRunMessage}>
                          "{task.lastRunMessage}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleOpenScheduleModal(task)}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5 text-slate-500" />
                      <span>Cài đặt lịch</span>
                    </button>

                    <button
                      onClick={() => handleTriggerNow(task.taskCode)}
                      disabled={isExecuting}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold text-white transition-all shadow-sm flex items-center space-x-1.5 ${
                        isExecuting
                          ? 'bg-indigo-400 cursor-not-allowed'
                          : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      {isExecuting ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Đang chạy...</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Chạy ngay</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: NHẬT KÝ HOẠT ĐỘNG (AUTO LOGS)                                      */}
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
                    className="flex items-center space-x-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition-colors"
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
                    className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all ${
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
                              title={`Tác vụ này đã chạy liên tiếp ${log.executionCount} lần mà không bị ngắt bởi tác vụ khác`}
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
                            className="p-1.5 hover:bg-slate-200 text-slate-500 hover:text-indigo-600 rounded-lg transition-colors"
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
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all"
                    >
                      <ChevronsLeft className="w-4 h-4" />
                    </button>

                    {/* Previous Page */}
                    <button
                      type="button"
                      onClick={() => fetchLogs(Math.max(0, page - 1))}
                      disabled={page <= 0}
                      title="Trang trước"
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {/* Page Numbers */}
                    {getPageNumbers().map((pNum) => (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => fetchLogs(pNum)}
                        className={`min-w-[32px] h-8 px-2 text-xs font-bold rounded-lg transition-all ${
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
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    {/* Last Page */}
                    <button
                      type="button"
                      onClick={() => fetchLogs(totalPages - 1)}
                      disabled={page >= totalPages - 1}
                      title="Trang cuối"
                      className="p-1.5 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-white text-slate-600 rounded-lg border border-slate-200 transition-all"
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
      {/* MODAL 1: CÀI ĐẶT LỊCH TRÌNH TÁC VỤ                                        */}
      {/* ========================================================================= */}
      {scheduleModalOpen && selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200/80 animate-in zoom-in-95 duration-200 overflow-hidden">
            {/* Modal Header (Fixed) */}
            <div className="flex items-center justify-between p-5 sm:p-6 pb-4 border-b border-slate-100 flex-shrink-0 bg-white">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Cài Đặt Lịch Trình Tác Vụ</h3>
                  <p className="text-xs text-slate-500 font-mono">{selectedTask.taskCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveSchedule} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              {/* Scrollable Form Body */}
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tên Tác Vụ</label>
                  <input
                    type="text"
                    value={selectedTask.taskName}
                    disabled
                    className="w-full text-xs px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-600 font-medium"
                  />
                </div>

                {/* Bật / Tắt */}
                <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
                  <div>
                    <div className="text-xs font-bold text-slate-800">Trạng Thái Chạy Tự Động</div>
                    <div className="text-[11px] text-slate-500">
                      {scheduleForm.isEnabled ? 'Đang bật Cron tự động' : 'Tạm tắt (chỉ chạy khi kích hoạt thủ công)'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScheduleForm({ ...scheduleForm, isEnabled: !scheduleForm.isEnabled })}
                    className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${
                      scheduleForm.isEnabled ? 'bg-indigo-600 justify-end' : 'bg-slate-300 justify-start'
                    }`}
                  >
                    <div className="bg-white w-4 h-4 rounded-full shadow-md" />
                  </button>
                </div>

                {/* Chế độ thiết lập lịch trình */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">Loại Lịch Trình Hoạt Động</label>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setScheduleMode('fixed_time')}
                      className={`py-2 px-3 text-xs font-bold rounded-xl transition-all ${
                        scheduleMode === 'fixed_time'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ⏰ Theo giờ trong ngày
                    </button>

                    <button
                      type="button"
                      onClick={() => setScheduleMode('interval')}
                      className={`py-2 px-3 text-xs font-bold rounded-xl transition-all ${
                        scheduleMode === 'interval'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      🔁 Lặp lại theo chu kỳ
                    </button>
                  </div>
                </div>

                {/* Input tùy theo chế độ */}
                {scheduleMode === 'interval' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Chu Kỳ Lặp Lại
                    </label>
                    <select
                      value={selectedInterval}
                      onChange={(e) => setSelectedInterval(e.target.value)}
                      className="w-full text-xs font-bold px-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    >
                      {INTERVAL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700">
                      Giờ Khởi Chạy Trong Ngày (Giờ : Phút)
                    </label>
                    <input
                      type="time"
                      value={selectedTime}
                      onChange={(e) => setSelectedTime(e.target.value)}
                      required
                      className="w-full text-sm font-mono font-bold px-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />

                    {/* Quick presets */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] text-slate-400 font-semibold mr-1">Gợi ý nhanh:</span>
                      {['00:05', '01:00', '01:30', '08:00', '08:30', '18:00'].map((time) => (
                        <button
                          key={time}
                          type="button"
                          onClick={() => setSelectedTime(time)}
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-lg border transition-all ${
                            selectedTime === time
                              ? 'bg-indigo-600 text-white border-indigo-600 font-bold'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          {time}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Hộp xem trước thời gian chạy thực tế */}
                <div className="p-3 bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-100 rounded-2xl space-y-1">
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-sky-900">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Thời Gian Chạy Thực Tế Dự Kiến:</span>
                  </div>
                  <div className="text-xs text-indigo-950 pl-5 font-semibold">
                    {scheduleMode === 'interval'
                      ? `Hệ thống sẽ chạy tự động định kỳ: ${selectedInterval}`
                      : `Hệ thống sẽ chạy tự động vào lúc: ${selectedTime} hằng ngày`}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono pl-5 pt-0.5">
                    Cú pháp Cron tương ứng:{' '}
                    <span className="font-bold text-slate-700 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                      {scheduleMode === 'interval'
                        ? (INTERVAL_OPTIONS.find((o) => o.value === selectedInterval)?.cron || '0 0/15 * * * ?')
                        : timeToCron(selectedTime)}
                    </span>
                  </div>
                </div>

                {/* Ngày hoạt động */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ngày Hoạt Động Trong Tuần
                  </label>
                  <select
                    value={scheduleForm.activeDays}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, activeDays: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="ALL">Mỗi ngày trong tuần (T2 - CN)</option>
                    <option value="MON,TUE,WED,THU,FRI">Chỉ các ngày làm việc (Thứ 2 đến Thứ 6)</option>
                    <option value="SAT,SUN">Chỉ cuối tuần (Thứ 7 & Chủ nhật)</option>
                  </select>
                </div>

                {/* Khung giờ hoạt động */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Khung Giờ Cho Phép Hoạt Động
                  </label>
                  <select
                    value={scheduleForm.activeHoursRange}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, activeHoursRange: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="00:00-23:59">Cả ngày 24/7 (00:00 - 23:59)</option>
                    <option value="08:00-18:00">Giờ hành chính (08:00 - 18:00)</option>
                    <option value="18:00-06:00">Ban đêm ngoài giờ làm việc (18:00 - 06:00)</option>
                  </select>
                </div>

                {/* Mô tả */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mô Tả Nghiệp Vụ</label>
                  <textarea
                    rows="2"
                    value={scheduleForm.description}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, description: e.target.value })}
                    className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Modal Footer (Sticky / Always Visible) */}
              <div className="p-4 sm:px-6 bg-slate-50 border-t border-slate-100 flex items-center justify-end space-x-2.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setScheduleModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-200/70 rounded-xl transition-all"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-100 transition-all flex items-center space-x-1.5"
                >
                  {savingSchedule && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>Lưu Cấu Hình</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: CHI TIẾT NHẬT KÝ THỰC THI                                       */}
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
                className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-slate-700"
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
                className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all"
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

export default AutoSystemManagement;
