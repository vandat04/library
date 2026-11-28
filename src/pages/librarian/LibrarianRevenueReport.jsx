import React, { useState, useEffect, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  BarChart3,
  Search,
  Filter,
  CreditCard,
  Banknote,
  RotateCcw,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Award,
  Sparkles,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Clock,
  BookOpen,
  Users,
  PieChart
} from 'lucide-react';
import adminApi from '../../api/admin';

export const LibrarianRevenueReport = () => {
  const { showToast } = useOutletContext() || {};

  // Active view: 'chart' | 'ledger' | 'top-books' | 'memberships'
  const [activeTab, setActiveTab] = useState('chart');

  // Helper: Ngày 1 và ngày cuối tháng hiện tại
  const getMonthDateRange = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const pad = (n) => String(n).padStart(2, '0');
    const firstDay = `${year}-${pad(month + 1)}-01`;
    const lastDate = new Date(year, month + 1, 0).getDate();
    const lastDay = `${year}-${pad(month + 1)}-${pad(lastDate)}`;
    return { firstDay, lastDay };
  };

  // ── Revenue Chart State ──────────────────────────────────────
  const [chartData, setChartData] = useState(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartGroupBy, setChartGroupBy] = useState('DAILY');
  const [chartPreset, setChartPreset] = useState('THIS_MONTH');
  const [chartFromDate, setChartFromDate] = useState(() => getMonthDateRange().firstDay);
  const [chartToDate, setChartToDate] = useState(() => getMonthDateRange().lastDay);
  const [chartDateError, setChartDateError] = useState('');
  const [hoveredChartItem, setHoveredChartItem] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const chartContainerRef = useRef(null);

  const handleChartMouseMove = (e) => {
    if (!chartContainerRef.current) return;
    const rect = chartContainerRef.current.getBoundingClientRect();
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const getTooltipStyle = () => {
    if (!chartContainerRef.current) return {};
    const cw = chartContainerRef.current.clientWidth || 800;
    const ch = chartContainerRef.current.clientHeight || 320;
    const tw = 264, th = 145;
    let left = Math.max(8, Math.min(cw - tw - 8, mousePos.x + 16));
    if (mousePos.x + 16 + tw > cw - 12) left = mousePos.x - tw - 12;
    left = Math.max(8, Math.min(cw - tw - 8, left));
    let top = Math.max(8, Math.min(ch - th - 8, mousePos.y - 70));
    return { left: `${left}px`, top: `${top}px` };
  };

  // ── Ledger State ─────────────────────────────────────────────
  const [payments, setPayments] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [paymentType, setPaymentType] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [ledgerDateError, setLedgerDateError] = useState('');

  // ── Top Books State ──────────────────────────────────────────
  const [topBooks, setTopBooks] = useState([]);
  const [topBooksLoading, setTopBooksLoading] = useState(false);
  const [topLimit, setTopLimit] = useState(15);
  const [topBooksPreset, setTopBooksPreset] = useState('THIS_MONTH');
  const [topBooksFromDate, setTopBooksFromDate] = useState(() => getMonthDateRange().firstDay);
  const [topBooksToDate, setTopBooksToDate] = useState(() => getMonthDateRange().lastDay);
  const [topBooksDateError, setTopBooksDateError] = useState('');
  const [borrowTrendData, setBorrowTrendData] = useState(null);
  const [borrowTrendLoading, setBorrowTrendLoading] = useState(false);
  const [hoveredBorrowItem, setHoveredBorrowItem] = useState(null);
  const [mousePosBorrow, setMousePosBorrow] = useState({ x: 0, y: 0 });
  const borrowChartContainerRef = useRef(null);

  // ── Membership State ─────────────────────────────────────────
  const [membershipData, setMembershipData] = useState(null);
  const [memberLoading, setMemberLoading] = useState(false);
  const [memberPreset, setMemberPreset] = useState('THIS_MONTH');
  const [memberFromDate, setMemberFromDate] = useState(() => getMonthDateRange().firstDay);
  const [memberToDate, setMemberToDate] = useState(() => getMonthDateRange().lastDay);
  const [memberDateError, setMemberDateError] = useState('');
  const [hoveredMemberItem, setHoveredMemberItem] = useState(null);
  const [mousePosMember, setMousePosMember] = useState({ x: 0, y: 0 });
  const memberChartContainerRef = useRef(null);

  // Mouse helpers
  const handleBorrowMouseMove = (e) => {
    if (!borrowChartContainerRef.current) return;
    const rect = borrowChartContainerRef.current.getBoundingClientRect();
    setMousePosBorrow({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };
  const getBorrowTooltipStyle = () => {
    if (!borrowChartContainerRef.current) return {};
    const cw = borrowChartContainerRef.current.clientWidth || 800;
    const ch = borrowChartContainerRef.current.clientHeight || 320;
    const tw = 220, th = 90;
    let left = mousePosBorrow.x + 16;
    if (left + tw > cw - 12) left = mousePosBorrow.x - tw - 12;
    left = Math.max(8, Math.min(cw - tw - 8, left));
    let top = Math.max(8, Math.min(ch - th - 8, mousePosBorrow.y - 50));
    return { left: `${left}px`, top: `${top}px` };
  };
  const handleMemberMouseMove = (e) => {
    if (!memberChartContainerRef.current) return;
    const rect = memberChartContainerRef.current.getBoundingClientRect();
    setMousePosMember({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };
  const getMemberTooltipStyle = () => {
    if (!memberChartContainerRef.current) return {};
    const cw = memberChartContainerRef.current.clientWidth || 800;
    const ch = memberChartContainerRef.current.clientHeight || 320;
    const tw = 240, th = 100;
    let left = mousePosMember.x + 16;
    if (left + tw > cw - 12) left = mousePosMember.x - tw - 12;
    left = Math.max(8, Math.min(cw - tw - 8, left));
    let top = Math.max(8, Math.min(ch - th - 8, mousePosMember.y - 50));
    return { left: `${left}px`, top: `${top}px` };
  };

  // ── Fetchers ─────────────────────────────────────────────────
  const fetchRevenueChart = async (customParams = {}) => {
    const from = customParams.fromDate !== undefined ? customParams.fromDate : chartFromDate;
    const to = customParams.toDate !== undefined ? customParams.toDate : chartToDate;
    const group = customParams.groupBy !== undefined ? customParams.groupBy : chartGroupBy;
    if (from && to && from > to) {
      setChartDateError('Khoảng thời gian không hợp lệ: "Đến ngày" phải lớn hơn hoặc bằng "Từ ngày"!');
      if (showToast) showToast('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu!', 'error');
      return;
    }
    setChartDateError('');
    setChartLoading(true);
    try {
      const res = await adminApi.getRevenueChart({ fromDate: from || undefined, toDate: to || undefined, groupBy: group });
      if (res.data?.success) setChartData(res.data.data);
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Không thể tải dữ liệu biểu đồ doanh thu', 'error');
    } finally {
      setChartLoading(false);
    }
  };

  const handleQuickDatePreset = (preset) => {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    let fromStr = todayStr, toStr = todayStr, group = chartGroupBy;
    if (preset === '7DAYS') { const d = new Date(); d.setDate(d.getDate() - 6); fromStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; group = 'DAILY'; }
    else if (preset === '30DAYS') { const d = new Date(); d.setDate(d.getDate() - 29); fromStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; group = 'DAILY'; }
    else if (preset === 'THIS_MONTH') { const r = getMonthDateRange(); fromStr = r.firstDay; toStr = r.lastDay; group = 'DAILY'; }
    else if (preset === 'THIS_QUARTER') { const y = today.getFullYear(), qm = Math.floor(today.getMonth() / 3) * 3; fromStr = `${y}-${pad(qm + 1)}-01`; const ld = new Date(y, qm + 3, 0).getDate(); toStr = `${y}-${pad(qm + 3)}-${pad(ld)}`; group = 'MONTHLY'; }
    else if (preset === 'THIS_YEAR') { const y = today.getFullYear(); fromStr = `${y}-01-01`; toStr = `${y}-12-31`; group = 'QUARTERLY'; }
    setChartPreset(preset); setChartFromDate(fromStr); setChartToDate(toStr); setChartGroupBy(group);
    fetchRevenueChart({ fromDate: fromStr, toDate: toStr, groupBy: group });
  };

  const fetchLedger = async (pageIdx = page) => {
    setLedgerLoading(true);
    try {
      const params = {
        page: pageIdx, size: 12,
        keyword: keyword.trim() || undefined,
        paymentType: paymentType !== '' ? Number(paymentType) : undefined,
        paymentMethod: paymentMethod !== '' ? Number(paymentMethod) : undefined,
        status: status !== '' ? Number(status) : undefined,
        fromDate: fromDate ? new Date(fromDate).toISOString() : undefined,
        toDate: toDate ? new Date(toDate).toISOString() : undefined,
      };
      const res = await adminApi.getPaymentReport(params);
      if (res.data?.success) {
        const d = res.data.data;
        setPayments(d.content || []); setTotalPages(d.totalPages || 1);
        setTotalElements(d.totalElements || 0); setPage(d.page || 0);
      }
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Không thể tải dữ liệu báo cáo doanh thu', 'error');
    } finally {
      setLedgerLoading(false);
    }
  };

  const fetchTopBooksAndTrend = async (customFrom = topBooksFromDate, customTo = topBooksToDate, customLimit = topLimit) => {
    if (customFrom && customTo && customFrom > customTo) {
      setTopBooksDateError('Khoảng thời gian không hợp lệ!');
      if (showToast) showToast('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu!', 'error');
      return;
    }
    setTopBooksDateError(''); setTopBooksLoading(true); setBorrowTrendLoading(true);
    try {
      const [booksRes, trendRes] = await Promise.all([
        adminApi.getTopBorrowedBooks({ fromDate: customFrom || undefined, toDate: customTo || undefined, limit: customLimit }),
        adminApi.getBorrowTrend({ fromDate: customFrom || undefined, toDate: customTo || undefined })
      ]);
      if (booksRes.data?.success) setTopBooks(booksRes.data.data || []);
      if (trendRes.data?.success) setBorrowTrendData(trendRes.data.data);
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Không thể tải báo cáo top sách & xu hướng', 'error');
    } finally {
      setTopBooksLoading(false); setBorrowTrendLoading(false);
    }
  };

  const handleTopBooksPreset = (preset) => {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    let fromStr = todayStr, toStr = todayStr;
    if (preset === 'TODAY') { fromStr = todayStr; }
    else if (preset === '7DAYS') { const d = new Date(); d.setDate(d.getDate() - 6); fromStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    else if (preset === '30DAYS') { const d = new Date(); d.setDate(d.getDate() - 29); fromStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    else if (preset === 'THIS_MONTH') { const r = getMonthDateRange(); fromStr = r.firstDay; toStr = r.lastDay; }
    else if (preset === 'THIS_YEAR') { const y = today.getFullYear(); fromStr = `${y}-01-01`; toStr = `${y}-12-31`; }
    else if (preset === 'ALL') { fromStr = ''; toStr = ''; }
    setTopBooksPreset(preset); setTopBooksFromDate(fromStr); setTopBooksToDate(toStr);
    fetchTopBooksAndTrend(fromStr, toStr, topLimit);
  };

  const fetchMembershipReport = async (customFrom = memberFromDate, customTo = memberToDate) => {
    if (customFrom && customTo && customFrom > customTo) {
      setMemberDateError('Khoảng thời gian không hợp lệ!');
      if (showToast) showToast('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu!', 'error');
      return;
    }
    setMemberDateError(''); setMemberLoading(true);
    try {
      const res = await adminApi.getMembershipReport({ fromDate: customFrom || undefined, toDate: customTo || undefined });
      if (res.data?.success) setMembershipData(res.data.data);
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Không thể tải báo cáo hội viên', 'error');
    } finally {
      setMemberLoading(false);
    }
  };

  const handleMemberPreset = (preset) => {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    let fromStr = todayStr, toStr = todayStr;
    if (preset === 'TODAY') { fromStr = todayStr; }
    else if (preset === '7DAYS') { const d = new Date(); d.setDate(d.getDate() - 6); fromStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    else if (preset === '30DAYS') { const d = new Date(); d.setDate(d.getDate() - 29); fromStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    else if (preset === 'THIS_MONTH') { const r = getMonthDateRange(); fromStr = r.firstDay; toStr = r.lastDay; }
    else if (preset === 'THIS_YEAR') { const y = today.getFullYear(); fromStr = `${y}-01-01`; toStr = `${y}-12-31`; }
    else if (preset === 'ALL') { fromStr = ''; toStr = ''; }
    setMemberPreset(preset); setMemberFromDate(fromStr); setMemberToDate(toStr);
    fetchMembershipReport(fromStr, toStr);
  };

  useEffect(() => {
    if (activeTab === 'chart') fetchRevenueChart();
    else if (activeTab === 'ledger') fetchLedger(0);
    else if (activeTab === 'top-books') fetchTopBooksAndTrend();
    else if (activeTab === 'memberships') fetchMembershipReport();
  }, [activeTab, paymentType, paymentMethod, status]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (fromDate && toDate && fromDate > toDate) {
      setLedgerDateError('Khoảng thời gian không hợp lệ: "Đến ngày" phải lớn hơn hoặc bằng "Từ ngày"!');
      if (showToast) showToast('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu!', 'error');
      return;
    }
    setLedgerDateError('');
    fetchLedger(0);
  };

  const formatVND = (amt) => {
    if (amt === undefined || amt === null) return '0 ₫';
    return Number(amt).toLocaleString('vi-VN') + ' ₫';
  };

  const getPaymentTypeBadge = (type) => {
    switch (type) {
      case 1: return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">Phạt vi phạm</span>;
      case 2: return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">Gói hội viên</span>;
      default: return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">Khác</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-600" />
            <span>Báo Cáo Doanh Thu & Thống Kê</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tra cứu dòng tiền doanh thu, phân tích gói hội viên và theo dõi tần suất mượn sách.
          </p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'chart', label: 'Biểu Đồ Doanh Thu', icon: TrendingUp },
          { id: 'ledger', label: 'Giao Dịch Tài Chính', icon: Receipt },
          { id: 'top-books', label: 'Top Sách Mượn Nhiều', icon: Award },
          { id: 'memberships', label: 'Phân Tích Hội Viên', icon: Sparkles },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === id
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════
          TAB 0: BIỂU ĐỒ DOANH THU
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'chart' && (
        <div className="space-y-6">
          {/* Controls */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Group By */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700">Chế độ xem:</span>
                <div className="inline-flex p-1 bg-slate-100 rounded-2xl">
                  {[{ id: 'DAILY', label: 'Theo Ngày' }, { id: 'MONTHLY', label: 'Theo Tháng' }, { id: 'QUARTERLY', label: 'Theo Quý' }].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => { setChartGroupBy(mode.id); fetchRevenueChart({ groupBy: mode.id }); }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${chartGroupBy === mode.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-bold text-slate-400 mr-1">Khoảng nhanh:</span>
                {[{ id: '7DAYS', label: '7 ngày qua' }, { id: '30DAYS', label: '30 ngày qua' }, { id: 'THIS_MONTH', label: 'Tháng này' }, { id: 'THIS_QUARTER', label: 'Quý này' }, { id: 'THIS_YEAR', label: 'Năm nay' }].map((p) => (
                  <button key={p.id} type="button" onClick={() => handleQuickDatePreset(p.id)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${chartPreset === p.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}
                  >{p.label}</button>
                ))}
              </div>
            </div>

            {/* Custom Date Range */}
            <div className="pt-3 border-t border-slate-100 text-xs space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Từ ngày:</span>
                  <input type="date" value={chartFromDate} max={chartToDate || undefined}
                    onChange={(e) => { const v = e.target.value; setChartFromDate(v); setChartPreset(''); if (chartToDate && v > chartToDate) setChartToDate(v); setChartDateError(''); }}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Đến ngày:</span>
                  <input type="date" value={chartToDate} min={chartFromDate || undefined}
                    onChange={(e) => { const v = e.target.value; setChartToDate(v); setChartPreset(''); if (chartFromDate && v < chartFromDate) setChartFromDate(v); setChartDateError(''); }}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold" />
                </div>
                <button type="button" onClick={() => fetchRevenueChart()} disabled={chartLoading}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer ml-auto">
                  <RotateCcw className={`w-3.5 h-3.5 ${chartLoading ? 'animate-spin' : ''}`} />
                  <span>{chartLoading ? 'Đang phân tích...' : 'Xem Biểu Đồ'}</span>
                </button>
              </div>
              {chartDateError && (
                <div className="text-rose-600 font-semibold text-xs flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" /><span>{chartDateError}</span>
                </div>
              )}
            </div>
          </div>

          {/* KPI Cards */}
          {chartData && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Tổng Doanh Thu Toàn Kỳ', value: formatVND(chartData.totalRevenue), sub: `${chartData.totalTransactions || 0} giao dịch thanh toán thành công`, color: 'emerald', bg: 'bg-emerald-50' },
                { label: 'Doanh Thu Gói Hội Viên', value: formatVND(chartData.totalMembershipRevenue), sub: chartData.totalRevenue > 0 ? `${((chartData.totalMembershipRevenue / chartData.totalRevenue) * 100).toFixed(1)}% cơ cấu doanh thu` : 'Chưa có phát sinh', color: 'indigo', bg: 'bg-indigo-50' },
                { label: 'Thu Tiền Phạt Trễ Hạn', value: formatVND(chartData.totalFineRevenue), sub: chartData.totalRevenue > 0 ? `${((chartData.totalFineRevenue / chartData.totalRevenue) * 100).toFixed(1)}% cơ cấu doanh thu` : 'Chưa có phát sinh', color: 'rose', bg: 'bg-rose-50' },
                { label: 'Đỉnh Doanh Thu Cao Nhất', value: formatVND(chartData.peakRevenue), sub: chartData.peakTimeBucket ? `Ghi nhận vào ${chartData.peakTimeBucket}` : 'Không có', color: 'amber', bg: 'bg-amber-50' },
              ].map((card) => (
                <div key={card.label} className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden">
                  <div className={`absolute top-0 right-0 w-24 h-24 ${card.bg} rounded-full blur-2xl -mr-6 -mt-6`}></div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">{card.label}</span>
                  <div className={`text-2xl font-black text-${card.color}-700 mt-1`}>{card.value}</div>
                  <span className={`text-[11px] text-${card.color}-600 font-semibold mt-1 block truncate`}>{card.sub}</span>
                </div>
              ))}
            </div>
          )}

          {/* Bar Chart */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600" />
                  <span>Sơ Đồ Biểu Đồ Doanh Thu</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thống kê doanh thu theo {chartGroupBy === 'DAILY' ? 'từng ngày' : chartGroupBy === 'MONTHLY' ? 'từng tháng' : 'từng quý'} từ {chartFromDate} đến {chartToDate}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-md bg-indigo-600"></span><span className="text-slate-600">Gói Hội Viên</span></div>
                <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-md bg-rose-500"></span><span className="text-slate-600">Tiền Phạt</span></div>
                <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-md bg-emerald-500"></span><span className="text-slate-600">Tổng Cộng</span></div>
              </div>
            </div>

            {chartLoading ? (
              <div className="h-72 flex flex-col items-center justify-center text-slate-400 gap-2">
                <RotateCcw className="w-6 h-6 animate-spin text-indigo-500" />
                <span className="text-xs font-semibold">Đang tổng hợp dữ liệu biểu đồ doanh thu...</span>
              </div>
            ) : !chartData || !chartData.chartData || chartData.chartData.length === 0 ? (
              <div className="h-72 flex flex-col items-center justify-center text-slate-400">
                <BarChart3 className="w-12 h-12 stroke-1 text-slate-300 mb-2" />
                <span className="text-xs font-semibold">Không có dữ liệu phát sinh trong khoảng thời gian này</span>
              </div>
            ) : (
              <div className="space-y-4">
                <div ref={chartContainerRef} onMouseMove={handleChartMouseMove} onMouseLeave={() => setHoveredChartItem(null)} className="relative pt-4 pb-2">
                  {hoveredChartItem !== null && chartData.chartData[hoveredChartItem] && (
                    <div style={getTooltipStyle()} className="absolute z-30 pointer-events-none p-3.5 bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl text-xs space-y-1.5 border border-slate-700/80 w-64 animate-in fade-in duration-100">
                      <div className="font-bold text-amber-300 pb-1 border-b border-slate-800 flex items-center justify-between">
                        <span>{chartData.chartData[hoveredChartItem].label}</span>
                        <span className="text-[10px] text-slate-400 font-normal">Chi tiết</span>
                      </div>
                      <div className="flex justify-between gap-4"><span className="text-slate-400">Tổng doanh thu:</span><b className="text-emerald-400">{formatVND(chartData.chartData[hoveredChartItem].totalRevenue)}</b></div>
                      <div className="flex justify-between gap-4"><span className="text-slate-400">Gói hội viên:</span><span className="text-indigo-300 font-semibold">{formatVND(chartData.chartData[hoveredChartItem].membershipRevenue)}</span></div>
                      <div className="flex justify-between gap-4"><span className="text-slate-400">Tiền phạt:</span><span className="text-rose-300 font-semibold">{formatVND(chartData.chartData[hoveredChartItem].fineRevenue)}</span></div>
                      <div className="flex justify-between gap-4 text-[11px] pt-1 border-t border-slate-800"><span className="text-slate-400">Số giao dịch:</span><span className="text-slate-300">{chartData.chartData[hoveredChartItem].transactionCount} GD</span></div>
                    </div>
                  )}
                  <div className="overflow-x-auto pb-4 custom-scrollbar">
                    <div style={{ minWidth: `${Math.max(650, (chartData.chartData?.length || 0) * (chartGroupBy === 'DAILY' ? 38 : 64))}px` }}
                      className="h-64 flex items-end gap-1.5 sm:gap-2 px-2 border-b border-slate-200">
                      {(() => {
                        const maxVal = Math.max(10000, Number(chartData.peakRevenue || 0) * 1.15);
                        return chartData.chartData.map((item, idx) => {
                          const total = Number(item.totalRevenue || 0);
                          const heightPct = Math.max(4, Math.round((total / maxVal) * 100));
                          const isHovered = hoveredChartItem === idx;
                          return (
                            <div key={item.timeBucket} className="flex-1 min-w-[28px] sm:min-w-[34px] flex flex-col items-center h-full justify-end group relative cursor-pointer"
                              onMouseEnter={(e) => { setHoveredChartItem(idx); handleChartMouseMove(e); }}
                              onMouseLeave={() => setHoveredChartItem(null)}>
                              <div style={{ height: `${heightPct}%` }}
                                className={`w-full rounded-t-xl transition-all duration-200 flex flex-col justify-end overflow-hidden ${total > 0 ? isHovered ? 'bg-gradient-to-t from-indigo-700 via-indigo-600 to-emerald-500 shadow-md scale-y-105' : 'bg-gradient-to-t from-indigo-600 to-indigo-500 hover:from-indigo-700 hover:to-indigo-600' : 'bg-slate-100 hover:bg-slate-200'}`}>
                                {item.fineRevenue > 0 && total > 0 && (
                                  <div style={{ height: `${Math.min(100, Math.round((Number(item.fineRevenue) / total) * 100))}%` }} className="w-full bg-rose-500/80"></div>
                                )}
                              </div>
                              <span className="text-[10px] font-mono font-bold text-slate-500 mt-2 whitespace-nowrap text-center">
                                {chartGroupBy === 'DAILY' ? item.label.slice(0, 5) : chartGroupBy === 'MONTHLY' ? item.label.replace('Tháng ', 'T') : item.label}
                              </span>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </div>

                {/* Detail table */}
                <div className="pt-4 border-t border-slate-100">
                  <h4 className="font-bold text-xs text-slate-800 mb-3 flex items-center justify-between">
                    <span>Bảng Dữ Liệu Chi Tiết Theo Mốc Thời Gian</span>
                    <span className="text-[11px] font-normal text-slate-500">Hiển thị {chartData.chartData.length} mốc dữ liệu</span>
                  </h4>
                  <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-2xl border border-slate-100">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 text-[11px] font-extrabold uppercase text-slate-500 sticky top-0 z-10">
                        <tr>
                          <th className="py-2.5 px-3">Mốc Thời Gian</th>
                          <th className="py-2.5 px-3 text-right">Phạt Vi Phạm</th>
                          <th className="py-2.5 px-3 text-right">Gói Hội Viên</th>
                          <th className="py-2.5 px-3 text-right">Tổng Doanh Thu</th>
                          <th className="py-2.5 px-3 text-center">Số GD</th>
                          <th className="py-2.5 px-3 text-right">Tỷ Trọng (%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {chartData.chartData.map((row) => {
                          const pct = chartData.totalRevenue > 0 ? ((Number(row.totalRevenue || 0) / Number(chartData.totalRevenue)) * 100).toFixed(1) : '0.0';
                          return (
                            <tr key={row.timeBucket} className="hover:bg-indigo-50/40 transition-colors">
                              <td className="py-2 px-3 font-bold text-slate-800">{row.label}</td>
                              <td className="py-2 px-3 text-right font-mono text-rose-600">{formatVND(row.fineRevenue)}</td>
                              <td className="py-2 px-3 text-right font-mono text-indigo-600">{formatVND(row.membershipRevenue)}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">{formatVND(row.totalRevenue)}</td>
                              <td className="py-2 px-3 text-center text-slate-600 font-bold">{row.transactionCount || 0}</td>
                              <td className="py-2 px-3 text-right text-slate-500 font-mono text-[11px]">{pct}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 1: GIAO DỊCH TÀI CHÍNH
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-sm space-y-3">
            <form onSubmit={handleSearchSubmit} className="space-y-3">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <input type="text" placeholder="Mã giao dịch, Gateway ID, email hoặc tên bạn đọc..."
                    value={keyword} onChange={(e) => setKeyword(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:outline-none focus:border-indigo-500 focus:bg-white" />
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select value={paymentType} onChange={(e) => setPaymentType(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700">
                    <option value="">Tất cả loại giao dịch</option>
                    <option value="1">Tiền phạt (Fine)</option>
                    <option value="2">Gói hội viên (Membership)</option>
                  </select>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700">
                    <option value="">Tất cả phương thức</option>
                    <option value="1">Tiền mặt tại quầy (CASH)</option>
                    <option value="2">Cổng trực tuyến (VNPAY)</option>
                  </select>
                  <select value={status} onChange={(e) => setStatus(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700">
                    <option value="">Tất cả trạng thái</option>
                    <option value="1">Thành công</option>
                    <option value="0">Chờ xử lý</option>
                    <option value="2">Thất bại</option>
                  </select>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 font-bold">Từ ngày:</span>
                    <input type="date" value={fromDate} max={toDate || undefined}
                      onChange={(e) => { const v = e.target.value; setFromDate(v); if (toDate && v > toDate) setToDate(v); setLedgerDateError(''); }}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl" />
                    <span className="text-slate-400 font-bold">Đến ngày:</span>
                    <input type="date" value={toDate} min={fromDate || undefined}
                      onChange={(e) => { const v = e.target.value; setToDate(v); if (fromDate && v < fromDate) setFromDate(v); setLedgerDateError(''); }}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl" />
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => { setKeyword(''); setPaymentType(''); setPaymentMethod(''); setStatus(''); setFromDate(''); setToDate(''); setLedgerDateError(''); }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl">Đặt lại</button>
                    <button type="submit" className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-sm">Lọc dữ liệu</button>
                  </div>
                </div>
                {ledgerDateError && (
                  <div className="mt-2 text-rose-600 font-semibold text-xs flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" /><span>{ledgerDateError}</span>
                  </div>
                )}
              </div>
            </form>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Mã Giao Dịch</th>
                    <th className="py-3 px-3">Người Nộp / Bạn Đọc</th>
                    <th className="py-3 px-3">Loại Giao Dịch</th>
                    <th className="py-3 px-3">Số Tiền</th>
                    <th className="py-3 px-3">Phương Thức</th>
                    <th className="py-3 px-3">Trạng Thái</th>
                    <th className="py-3 px-3">Thời Gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerLoading ? (
                    <tr><td colSpan="7" className="py-12 text-center text-slate-400">
                      <RotateCcw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-500" />
                      Đang truy xuất dữ liệu doanh thu...
                    </td></tr>
                  ) : payments.length === 0 ? (
                    <tr><td colSpan="7" className="py-12 text-center text-slate-400">Không tìm thấy giao dịch nào thỏa điều kiện</td></tr>
                  ) : payments.map((p) => (
                    <tr key={p.paymentId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-mono font-bold text-slate-800">{p.txnRef || `#PAY-${p.paymentId}`}</p>
                        {p.gatewayTxnNo && <span className="text-[10px] text-slate-400 font-mono">GW: {p.gatewayTxnNo}</span>}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-800">{p.userFullName || '—'}</p>
                        <span className="text-[11px] text-slate-400">{p.userEmail}</span>
                      </td>
                      <td className="py-3 px-3">
                        {getPaymentTypeBadge(p.paymentType)}
                        {p.membershipPlanName && <span className="block text-[10px] text-slate-500 mt-0.5">{p.membershipPlanName}</span>}
                      </td>
                      <td className="py-3 px-3"><span className="font-black text-xs text-slate-900">+{formatVND(p.amount)}</span></td>
                      <td className="py-3 px-3">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                          {p.paymentMethod === 2 ? <><CreditCard className="w-3.5 h-3.5 text-blue-600" /><span>VNPay</span></> : <><Banknote className="w-3.5 h-3.5 text-emerald-600" /><span>Tiền mặt</span></>}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${p.status === 1 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : p.status === 2 ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                          {p.status === 1 ? 'Thành công' : p.status === 2 ? 'Thất bại' : 'Chờ xử lý'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        {p.paidAt ? new Date(p.paidAt).toLocaleString('vi-VN') : p.createdAt ? new Date(p.createdAt).toLocaleString('vi-VN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Hiển thị {payments.length} / <b>{totalElements}</b> bản ghi giao dịch</span>
              <div className="flex items-center space-x-1">
                <button onClick={() => fetchLedger(page - 1)} disabled={page === 0 || ledgerLoading}
                  className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 disabled:opacity-40">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-bold text-slate-800 px-2">Trang {page + 1} / {totalPages}</span>
                <button onClick={() => fetchLedger(page + 1)} disabled={page >= totalPages - 1 || ledgerLoading}
                  className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 disabled:opacity-40">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 2: TOP SÁCH MƯỢN NHIỀU
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'top-books' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                <span className="text-sm font-extrabold text-slate-800">Lọc Thống Kê Mượn Sách:</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-bold text-slate-400 mr-1">Khoảng nhanh:</span>
                {[{ id: 'TODAY', label: 'Hôm nay' }, { id: '7DAYS', label: '7 ngày qua' }, { id: '30DAYS', label: '30 ngày qua' }, { id: 'THIS_MONTH', label: 'Tháng này' }, { id: 'THIS_YEAR', label: 'Năm nay' }, { id: 'ALL', label: 'Toàn bộ' }].map((p) => (
                  <button key={p.id} type="button" onClick={() => handleTopBooksPreset(p.id)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${topBooksPreset === p.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}
                  >{p.label}</button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Từ ngày:</span>
                  <input type="date" value={topBooksFromDate} max={topBooksToDate || undefined}
                    onChange={(e) => { const v = e.target.value; setTopBooksFromDate(v); setTopBooksPreset(''); if (topBooksToDate && v > topBooksToDate) setTopBooksToDate(v); setTopBooksDateError(''); }}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Đến ngày:</span>
                  <input type="date" value={topBooksToDate} min={topBooksFromDate || undefined}
                    onChange={(e) => { const v = e.target.value; setTopBooksToDate(v); setTopBooksPreset(''); if (topBooksFromDate && v < topBooksFromDate) setTopBooksFromDate(v); setTopBooksDateError(''); }}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Số lượng:</span>
                  <select value={topLimit} onChange={(e) => { const lim = Number(e.target.value); setTopLimit(lim); fetchTopBooksAndTrend(topBooksFromDate, topBooksToDate, lim); }}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold">
                    <option value="10">Top 10 cuốn</option>
                    <option value="15">Top 15 cuốn</option>
                    <option value="30">Top 30 cuốn</option>
                    <option value="50">Top 50 cuốn</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <button type="button" onClick={() => { setTopBooksPreset('ALL'); setTopBooksFromDate(''); setTopBooksToDate(''); setTopBooksDateError(''); fetchTopBooksAndTrend('', '', topLimit); }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl cursor-pointer">Đặt lại</button>
                  <button type="button" onClick={() => fetchTopBooksAndTrend(topBooksFromDate, topBooksToDate, topLimit)} disabled={topBooksLoading || borrowTrendLoading}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm cursor-pointer">
                    <RotateCcw className={`w-3.5 h-3.5 ${topBooksLoading || borrowTrendLoading ? 'animate-spin' : ''}`} />
                    <span>{topBooksLoading || borrowTrendLoading ? 'Đang lọc...' : 'Lọc Dữ Liệu'}</span>
                  </button>
                </div>
              </div>
              {topBooksDateError && (
                <div className="mt-2 text-rose-600 font-semibold text-xs flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" /><span>{topBooksDateError}</span>
                </div>
              )}
            </div>
          </div>

          {/* KPI Cards Mượn Sách */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Tổng Lượt Mượn Trong Kỳ', value: borrowTrendData?.totalBorrows || 0, sub: 'Số cuốn sách đã được độc giả mượn', color: 'indigo', bg: 'bg-indigo-50', big: true },
              { label: 'Trung Bình Mỗi Ngày', value: borrowTrendData?.dailyAverage || 0, sub: 'Lượt mượn sách / ngày', color: 'emerald', bg: 'bg-emerald-50', big: true },
              { label: 'Ngày Cao Điểm Nhất', value: borrowTrendData?.peakDate || '—', sub: `Kỷ lục: ${borrowTrendData?.peakCount || 0} cuốn / ngày`, color: 'amber', bg: 'bg-amber-50', big: false },
              { label: 'Sách Dẫn Đầu (#1)', value: topBooks[0]?.title || 'Chưa có dữ liệu', sub: topBooks[0] ? `${topBooks[0].borrowCount} lượt mượn` : '—', color: 'violet', bg: 'bg-violet-50', big: false },
            ].map((card) => (
              <div key={card.label} className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden">
                <div className={`absolute top-0 right-0 w-24 h-24 ${card.bg} rounded-full blur-2xl -mr-6 -mt-6`}></div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">{card.label}</span>
                <div className={`${card.big ? 'text-3xl' : 'text-xl'} font-black text-${card.color}-${card.big ? '900' : '700'} mt-1 truncate`}>{card.value}</div>
                <span className={`text-xs text-${card.color}-600 font-semibold mt-1 inline-block`}>{card.sub}</span>
              </div>
            ))}
          </div>

          {/* Borrow Trend Chart */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-600" /><span>Biểu Đồ Lượng Sách Mượn Từng Ngày</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Thống kê tần suất và biến động số lượng sách được mượn theo từng ngày cụ thể</p>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <span className="w-3 h-3 rounded-md bg-gradient-to-t from-indigo-600 to-violet-500"></span>
                <span>Số lượng sách mượn (cuốn)</span>
              </div>
            </div>

            {borrowTrendLoading ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400 gap-2">
                <RotateCcw className="w-6 h-6 animate-spin text-indigo-500" />
                <span className="text-xs font-semibold">Đang tổng hợp dữ liệu mượn sách từng ngày...</span>
              </div>
            ) : !borrowTrendData?.items || borrowTrendData.items.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                <BarChart3 className="w-12 h-12 stroke-1 text-slate-300 mb-2" />
                <span className="text-xs font-semibold">Không có dữ liệu mượn sách trong khoảng thời gian này</span>
              </div>
            ) : (
              <div ref={borrowChartContainerRef} onMouseMove={handleBorrowMouseMove} onMouseLeave={() => setHoveredBorrowItem(null)} className="relative pt-4 pb-2">
                {hoveredBorrowItem !== null && borrowTrendData.items[hoveredBorrowItem] && (
                  <div style={getBorrowTooltipStyle()} className="absolute z-30 pointer-events-none p-3 bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl text-xs space-y-1 border border-slate-700/80 w-52 animate-in fade-in duration-100">
                    <div className="font-bold text-amber-300 pb-1 border-b border-slate-800 flex items-center justify-between">
                      <span>{borrowTrendData.items[hoveredBorrowItem].label}</span>
                      <span className="text-[10px] text-slate-400">{borrowTrendData.items[hoveredBorrowItem].date}</span>
                    </div>
                    <div className="flex justify-between gap-2 pt-0.5">
                      <span className="text-slate-400">Lượng sách mượn:</span>
                      <b className="text-indigo-300 text-sm">{borrowTrendData.items[hoveredBorrowItem].borrowCount} cuốn</b>
                    </div>
                    {borrowTrendData.totalBorrows > 0 && (
                      <div className="flex justify-between gap-2 text-[10px] text-slate-400">
                        <span>Tỷ trọng kỳ:</span>
                        <span className="text-emerald-400 font-semibold">{((borrowTrendData.items[hoveredBorrowItem].borrowCount / borrowTrendData.totalBorrows) * 100).toFixed(1)}%</span>
                      </div>
                    )}
                  </div>
                )}
                <div className="overflow-x-auto pb-4 custom-scrollbar">
                  <div style={{ minWidth: `${Math.max(650, (borrowTrendData.items.length || 0) * 36)}px` }}
                    className="h-56 flex items-end gap-1.5 sm:gap-2 px-2 border-b border-slate-200">
                    {(() => {
                      const maxVal = Math.max(5, (borrowTrendData.peakCount || 0) * 1.2);
                      return borrowTrendData.items.map((item, idx) => {
                        const count = Number(item.borrowCount || 0);
                        const heightPct = count > 0 ? Math.max(6, Math.round((count / maxVal) * 100)) : 3;
                        const isHovered = hoveredBorrowItem === idx;
                        return (
                          <div key={item.date || idx} className="flex-1 min-w-[26px] sm:min-w-[32px] flex flex-col items-center h-full justify-end group relative cursor-pointer"
                            onMouseEnter={(e) => { setHoveredBorrowItem(idx); handleBorrowMouseMove(e); }}
                            onMouseLeave={() => setHoveredBorrowItem(null)}>
                            <div style={{ height: `${heightPct}%` }}
                              className={`w-full rounded-t-xl transition-all duration-200 flex flex-col justify-end overflow-hidden ${count > 0 ? isHovered ? 'bg-gradient-to-t from-indigo-700 to-violet-500 shadow-md scale-y-105 ring-2 ring-indigo-400' : 'bg-gradient-to-t from-indigo-600 to-violet-400 hover:from-indigo-700 hover:to-violet-500' : 'bg-slate-100 hover:bg-slate-200'}`}>
                              {count > 0 && <span className="text-[10px] font-black text-white text-center pb-1 drop-shadow-sm select-none">{count}</span>}
                            </div>
                            <div className="h-6 flex items-center justify-center w-full mt-2">
                              <span className={`text-[10px] tracking-tight truncate select-none ${isHovered ? 'text-indigo-700 font-bold scale-110' : 'text-slate-400 font-semibold'}`}>{item.label}</span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Top Books List */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" /><span>Danh Sách Tựa Sách Có Tần Suất Mượn Cao Nhất</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Thống kê căn cứ trên số lượng cuốn sách mượn thực tế tại quầy theo khoảng thời gian đã lọc.</p>
              </div>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-xl">Hiển thị {topBooks.length} cuốn</span>
            </div>
            <div className="divide-y divide-slate-100">
              {topBooksLoading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  <RotateCcw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />Đang thống kê danh sách tựa sách...
                </div>
              ) : topBooks.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">Không có lượt mượn nào được ghi nhận trong khoảng thời gian đã chọn</div>
              ) : topBooks.map((b, idx) => {
                const maxBorrow = topBooks[0]?.borrowCount || 1;
                const pct = Math.max(5, Math.round((b.borrowCount / maxBorrow) * 100));
                return (
                  <div key={b.bookId || idx} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center space-x-3.5 truncate flex-1">
                      <span className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black flex-shrink-0 ${idx === 0 ? 'bg-amber-100 text-amber-800 ring-2 ring-amber-300' : idx === 1 ? 'bg-slate-200 text-slate-800' : idx === 2 ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-600'}`}>{idx + 1}</span>
                      <div className="truncate flex-1">
                        <h4 className="font-extrabold text-sm text-slate-900 truncate">{b.title}</h4>
                        <p className="text-xs text-slate-500 truncate mt-0.5">Tác giả: <b>{b.authorName}</b> • Thể loại: <span className="text-indigo-600">{b.categoryName}</span> • ISBN: <span className="font-mono text-[11px]">{b.isbn}</span></p>
                        <div className="w-full max-w-xs bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
                          <div style={{ width: `${pct}%` }} className={`h-full rounded-full ${idx === 0 ? 'bg-amber-500' : idx === 1 ? 'bg-slate-400' : idx === 2 ? 'bg-amber-400' : 'bg-indigo-500'}`}></div>
                        </div>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="text-sm font-black text-indigo-700 bg-indigo-50 px-3.5 py-1.5 rounded-2xl border border-indigo-100">{b.borrowCount} lượt mượn</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 3: PHÂN TÍCH HỘI VIÊN
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'memberships' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                <span className="text-sm font-extrabold text-slate-800">Lọc Doanh Thu Gói Hội Viên:</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-bold text-slate-400 mr-1">Khoảng nhanh:</span>
                {[{ id: 'TODAY', label: 'Hôm nay' }, { id: '7DAYS', label: '7 ngày qua' }, { id: '30DAYS', label: '30 ngày qua' }, { id: 'THIS_MONTH', label: 'Tháng này' }, { id: 'THIS_YEAR', label: 'Năm nay' }, { id: 'ALL', label: 'Toàn bộ' }].map((p) => (
                  <button key={p.id} type="button" onClick={() => handleMemberPreset(p.id)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${memberPreset === p.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}>{p.label}</button>
                ))}
              </div>
            </div>
            <div className="pt-3 border-t border-slate-100 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Từ ngày:</span>
                  <input type="date" value={memberFromDate} max={memberToDate || undefined}
                    onChange={(e) => { const v = e.target.value; setMemberFromDate(v); setMemberPreset(''); if (memberToDate && v > memberToDate) setMemberToDate(v); setMemberDateError(''); }}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Đến ngày:</span>
                  <input type="date" value={memberToDate} min={memberFromDate || undefined}
                    onChange={(e) => { const v = e.target.value; setMemberToDate(v); setMemberPreset(''); if (memberFromDate && v < memberFromDate) setMemberFromDate(v); setMemberDateError(''); }}
                    className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold" />
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <button type="button" onClick={() => { setMemberPreset('ALL'); setMemberFromDate(''); setMemberToDate(''); setMemberDateError(''); fetchMembershipReport('', ''); }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl cursor-pointer">Đặt lại</button>
                  <button type="button" onClick={() => fetchMembershipReport(memberFromDate, memberToDate)} disabled={memberLoading}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm cursor-pointer">
                    <RotateCcw className={`w-3.5 h-3.5 ${memberLoading ? 'animate-spin' : ''}`} />
                    <span>{memberLoading ? 'Đang phân tích...' : 'Lọc Dữ Liệu'}</span>
                  </button>
                </div>
              </div>
              {memberDateError && (
                <div className="mt-2 text-rose-600 font-semibold text-xs flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" /><span>{memberDateError}</span>
                </div>
              )}
            </div>
          </div>

          {memberLoading ? (
            <div className="py-16 text-center text-xs text-slate-400">
              <RotateCcw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />
              Đang tổng hợp báo cáo và biểu đồ hội viên...
            </div>
          ) : (
            <>
              {/* KPI Cards Hội Viên */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Doanh Thu Gói Trong Kỳ', value: formatVND(membershipData?.totalPeriodRevenue || 0), sub: `+${membershipData?.totalPeriodSales || 0} lượt giao dịch đã bán`, color: 'emerald', bg: 'bg-emerald-50' },
                  { label: 'Tổng Hội Viên Đang Hiệu Lực', value: membershipData?.totalActiveMemberships || 0, sub: 'Đang được hưởng đặc quyền cọc', color: 'indigo', bg: 'bg-indigo-50' },
                  { label: 'Đăng Ký Mới Trong Kỳ', value: `+${membershipData?.newMembershipsInPeriod || 0}`, sub: 'Gia nhập mới trong khoảng thời gian lọc', color: 'blue', bg: 'bg-blue-50' },
                  { label: 'Sắp Hết Hạn (30 Ngày Tới)', value: membershipData?.expiringSoon || 0, sub: 'Cần gửi thông báo nhắc gia hạn', color: 'amber', bg: 'bg-amber-50' },
                ].map((card) => (
                  <div key={card.label} className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden">
                    <div className={`absolute top-0 right-0 w-24 h-24 ${card.bg} rounded-full blur-2xl -mr-6 -mt-6`}></div>
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">{card.label}</span>
                    <div className={`text-2xl font-black text-${card.color}-700 mt-1`}>{card.value}</div>
                    <span className={`text-xs text-${card.color}-600 font-semibold mt-1 inline-block`}>{card.sub}</span>
                  </div>
                ))}
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Plan Revenue Bars */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                        <PieChart className="w-5 h-5 text-indigo-600" /><span>Cơ Cấu Doanh Thu Từng Gói Hội Viên</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">Tỷ trọng doanh số và số lượng giao dịch phân bổ theo gói trong kỳ</p>
                    </div>
                  </div>
                  <div className="space-y-4 pt-2">
                    {membershipData?.revenueByPlan?.map((plan, idx) => {
                      const colors = [
                        { bar: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50' },
                        { bar: 'bg-indigo-500', text: 'text-indigo-700', bg: 'bg-indigo-50' },
                        { bar: 'bg-purple-500', text: 'text-purple-700', bg: 'bg-purple-50' },
                      ];
                      const theme = colors[idx % colors.length];
                      return (
                        <div key={plan.planId} className="space-y-1.5 p-3.5 rounded-2xl bg-slate-50/60 border border-slate-100">
                          <div className="flex items-center justify-between">
                            <span className="font-black text-xs text-slate-900 flex items-center gap-2">
                              <span className={`w-2.5 h-2.5 rounded-full ${theme.bar}`}></span>{plan.planName}
                            </span>
                            <div className="text-right">
                              <span className="font-black text-xs text-slate-900">{formatVND(plan.totalRevenue)}</span>
                              <span className="text-[11px] font-bold text-slate-400 ml-2">({plan.revenuePercentage || 0}%)</span>
                            </div>
                          </div>
                          <div className="w-full bg-slate-200/80 h-2 rounded-full overflow-hidden">
                            <div style={{ width: `${Math.max(2, plan.revenuePercentage || 0)}%` }} className={`h-full rounded-full transition-all duration-500 ${theme.bar}`}></div>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                            <span>{plan.activeUserCount} hội viên đang dùng</span>
                            <span>{plan.soldCount || 0} lượt giao dịch</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Daily Trend Chart */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-emerald-600" /><span>Diễn Biến Doanh Thu Hội Viên Từng Ngày</span>
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">Biểu đồ phát sinh doanh số bán gói hội viên theo từng mốc thời gian</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <span className="w-3 h-3 rounded-md bg-gradient-to-t from-emerald-600 to-teal-400"></span><span>Doanh thu (VNĐ)</span>
                    </div>
                  </div>

                  {!membershipData?.dailyTrends || membershipData.dailyTrends.length === 0 ? (
                    <div className="h-56 flex flex-col items-center justify-center text-slate-400">
                      <BarChart3 className="w-10 h-10 stroke-1 text-slate-300 mb-2" />
                      <span className="text-xs font-semibold">Chưa có phát sinh doanh thu hội viên</span>
                    </div>
                  ) : (
                    <div ref={memberChartContainerRef} onMouseMove={handleMemberMouseMove} onMouseLeave={() => setHoveredMemberItem(null)} className="relative pt-3 pb-2">
                      {hoveredMemberItem !== null && membershipData.dailyTrends[hoveredMemberItem] && (
                        <div style={getMemberTooltipStyle()} className="absolute z-30 pointer-events-none p-3 bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl text-xs space-y-1 border border-slate-700/80 w-56 animate-in fade-in duration-100">
                          <div className="font-bold text-amber-300 pb-1 border-b border-slate-800 flex items-center justify-between">
                            <span>{membershipData.dailyTrends[hoveredMemberItem].label}</span>
                            <span className="text-[10px] text-slate-400">{membershipData.dailyTrends[hoveredMemberItem].date}</span>
                          </div>
                          <div className="flex justify-between gap-2 pt-0.5">
                            <span className="text-slate-400">Doanh thu gói:</span>
                            <b className="text-emerald-400">{formatVND(membershipData.dailyTrends[hoveredMemberItem].revenue)}</b>
                          </div>
                          <div className="flex justify-between gap-2 text-[10px] text-slate-400">
                            <span>Số giao dịch:</span>
                            <span className="text-slate-300">{membershipData.dailyTrends[hoveredMemberItem].transactionCount} GD</span>
                          </div>
                        </div>
                      )}
                      <div className="overflow-x-auto pb-4 custom-scrollbar">
                        <div style={{ minWidth: `${Math.max(450, (membershipData.dailyTrends.length || 0) * 34)}px` }}
                          className="h-48 flex items-end gap-1.5 px-2 border-b border-slate-200">
                          {(() => {
                            const peak = membershipData.dailyTrends.reduce((acc, curr) => Math.max(acc, Number(curr.revenue || 0)), 0);
                            const maxVal = Math.max(50000, peak * 1.15);
                            return membershipData.dailyTrends.map((item, idx) => {
                              const rev = Number(item.revenue || 0);
                              const heightPct = rev > 0 ? Math.max(6, Math.round((rev / maxVal) * 100)) : 3;
                              const isHovered = hoveredMemberItem === idx;
                              return (
                                <div key={item.date || idx} className="flex-1 min-w-[24px] sm:min-w-[28px] flex flex-col items-center h-full justify-end group relative cursor-pointer"
                                  onMouseEnter={(e) => { setHoveredMemberItem(idx); handleMemberMouseMove(e); }}
                                  onMouseLeave={() => setHoveredMemberItem(null)}>
                                  <div style={{ height: `${heightPct}%` }}
                                    className={`w-full rounded-t-xl transition-all duration-200 flex flex-col justify-end overflow-hidden ${rev > 0 ? isHovered ? 'bg-gradient-to-t from-emerald-700 to-teal-400 shadow-md scale-y-105 ring-2 ring-emerald-400' : 'bg-gradient-to-t from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600' : 'bg-slate-100 hover:bg-slate-200'}`}>
                                  </div>
                                  <div className="h-6 flex items-center justify-center w-full mt-2">
                                    <span className={`text-[9px] tracking-tight truncate select-none ${isHovered ? 'text-emerald-700 font-bold scale-110' : 'text-slate-400 font-semibold'}`}>{item.label}</span>
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Plan Detail Table */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-extrabold text-sm text-slate-900">Bảng Chi Tiết Doanh Thu Từng Gói Hội Viên</h3>
                  <span className="text-xs text-slate-500 font-semibold">Cập nhật theo khoảng thời gian đã lọc</span>
                </div>
                <div className="divide-y divide-slate-100 mt-2">
                  {membershipData?.revenueByPlan?.map((plan) => (
                    <div key={plan.planId} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-black text-sm text-slate-900">{plan.planName}</h4>
                          {plan.revenuePercentage > 0 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">{plan.revenuePercentage}% doanh thu</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{plan.activeUserCount} hội viên đang kích hoạt • {plan.soldCount || 0} lượt giao dịch đã bán trong kỳ</p>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-slate-400 font-bold block">Doanh thu kỳ này</span>
                        <span className="text-lg font-black text-emerald-700">{formatVND(plan.totalRevenue)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default LibrarianRevenueReport;
