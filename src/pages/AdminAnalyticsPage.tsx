import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Clock,
  Download,
  FilterX,
  MapPin,
  Printer,
  TrendingUp,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { fetchAllComplaints } from '../services/complaintService';
import { fetchAllMaintenanceStaff } from '../services/staffService';
import {
  computeCampusAnalytics,
  computeStaffPerformance,
  exportComplaintsToCsv,
  filterComplaintsByTimeRange,
  formatAvgDuration,
  STATUS_COLORS,
  type TimeRangeFilter,
} from '../services/analyticsService';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  UserProfile,
} from '../types';
import {
  formatCategoryLabel,
  formatDateShort,
  formatShortCategory,
} from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { EmptyState } from '../components/EmptyState';
import { PageLoadingState } from '../components/LoadingSkeleton';
import { useToast } from '../context/ToastContext';

interface ActiveFilters {
  category: ComplaintCategory | null;
  status: ComplaintStatus | null;
  severity: ComplaintSeverity | null;
  location: string | null;
}

const EMPTY_FILTERS: ActiveFilters = {
  category: null,
  status: null,
  severity: null,
  location: null,
};

function TooltipCard({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-md text-xs">
      {label ? <p className="font-semibold text-slate-900 mb-1">{label}</p> : null}
      <ul className="space-y-1">
        {payload.map((entry, idx) => (
          <li key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="h-2 w-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#4338ca' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {entry.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminAnalyticsPage() {
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [includeDemo, setIncludeDemo] = useState(true);
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('all');
  const [filters, setFilters] = useState<ActiveFilters>(EMPTY_FILTERS);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [rows, staff] = await Promise.all([
        fetchAllComplaints(250),
        fetchAllMaintenanceStaff(),
      ]);
      setComplaints(rows);
      setStaffList(staff);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load analytics data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Step 1: dataset scope + time window (keeps overview charts interactive)
  const baseComplaints = useMemo(() => {
    const byDemo = includeDemo ? complaints : complaints.filter((c) => !c.isDemo);
    return filterComplaintsByTimeRange(byDemo, timeRange);
  }, [complaints, includeDemo, timeRange]);

  // Step 2: apply cross-filters for drill-down table & KPI updates
  const filteredComplaints = useMemo(() => {
    return baseComplaints.filter((c) => {
      if (filters.category && c.category !== filters.category) return false;
      if (filters.status && c.status !== filters.status) return false;
      if (filters.severity && c.severity !== filters.severity) return false;
      if (filters.location && c.location.trim() !== filters.location) return false;
      return true;
    });
  }, [baseComplaints, filters]);

  const baseAnalytics = useMemo(
    () => computeCampusAnalytics(baseComplaints),
    [baseComplaints]
  );

  const filteredAnalytics = useMemo(
    () => computeCampusAnalytics(filteredComplaints),
    [filteredComplaints]
  );

  const staffPerformance = useMemo(
    () => computeStaffPerformance(filteredComplaints, staffList),
    [filteredComplaints, staffList]
  );

  const hasActiveFilter = Boolean(
    filters.category || filters.status || filters.severity || filters.location
  );

  const toggleFilter = <K extends keyof ActiveFilters>(
    key: K,
    value: NonNullable<ActiveFilters[K]>
  ) => {
    setFilters((prev) => ({
      ...prev,
      [key]: prev[key] === value ? null : value,
    }));
  };

  const handleExportCsv = () => {
    if (filteredComplaints.length === 0) return;
    exportComplaintsToCsv(filteredComplaints, 'campuseye-analytics');
    showToast({
      title: 'CSV report exported',
      description: `Downloaded ${filteredComplaints.length} complaint record${filteredComplaints.length === 1 ? '' : 's'}.`,
      variant: 'success',
    });
  };

  const demoCount = complaints.filter((c) => c.isDemo).length;
  const realCount = complaints.length - demoCount;
  const maxLocationCount = baseAnalytics.locationHotspots[0]?.total ?? 1;

  return (
    <DashboardLayout
      title="Interactive Complaint Analytics"
      breadcrumb="Administrator Console / Analytics"
      actions={
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={loading || baseComplaints.length === 0}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || filteredComplaints.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      }
    >
      {loading ? (
        <PageLoadingState label="Computing interactive campus analytics..." />
      ) : errorMsg ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {errorMsg}
        </div>
      ) : complaints.length === 0 ? (
        <EmptyState
          title="No complaint data available yet"
          description="Interactive charts, hotspot rankings, and CSV exports populate automatically from live Firestore complaints."
          action={
            <Link
              to="/admin/dashboard"
              className="inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
            >
              Return to Overview
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Interactive Controls Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
            <div className="flex flex-wrap items-center gap-3">
              {/* Time Window */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { key: 'all', label: 'All Time' },
                    { key: '30d', label: 'Last 30 Days' },
                    { key: '7d', label: 'Last 7 Days' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTimeRange(item.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      timeRange === item.key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Dataset Scope */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setIncludeDemo(true)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    includeDemo
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({complaints.length})
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeDemo(false)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    !includeDemo
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Student Only ({realCount})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>
                Click any chart bar, donut slice, or location to cross-filter
              </span>
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition-colors whitespace-nowrap"
                >
                  <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Filters
                </button>
              ) : null}
            </div>
          </div>

          {/* Active Cross-Filter Strip */}
          {hasActiveFilter ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Active view:</span>
              {filters.category ? (
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, category: null }))}
                  className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-medium hover:bg-indigo-100"
                >
                  Category: {formatShortCategory(filters.category)} &times;
                </button>
              ) : null}
              {filters.status ? (
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, status: null }))}
                  className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-medium hover:bg-indigo-100"
                >
                  Status: {filters.status} &times;
                </button>
              ) : null}
              {filters.severity ? (
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, severity: null }))}
                  className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-medium hover:bg-indigo-100"
                >
                  Severity: {filters.severity} &times;
                </button>
              ) : null}
              {filters.location ? (
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, location: null }))}
                  className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-medium hover:bg-indigo-100"
                >
                  Location: {filters.location} &times;
                </button>
              ) : null}
              <span className="text-slate-500 ml-1 tabular-nums">
                ({filteredComplaints.length} of {baseComplaints.length} matching records)
              </span>
            </div>
          ) : includeDemo && demoCount > 0 ? (
            <p className="text-xs text-slate-500">
              Showing metrics across{' '}
              <span className="font-semibold text-slate-800 tabular-nums">
                {baseAnalytics.total}
              </span>{' '}
              record{baseAnalytics.total === 1 ? '' : 's'} (includes {demoCount} marked Demo Data).
            </p>
          ) : null}

          {/* Executive Operational KPI Row */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Resolution Rate</p>
              <p className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums font-display">
                {filteredAnalytics.kpis.resolutionRate}%
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                  style={{ width: `${filteredAnalytics.kpis.resolutionRate}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                {filteredAnalytics.kpis.resolved} of {filteredAnalytics.kpis.total} closed
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Avg. Resolution Time</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums font-display">
                {formatAvgDuration(filteredAnalytics.kpis.avgResolutionHours)}
              </p>
              <p className="mt-2 text-[11px] text-slate-500 flex items-center gap-1">
                <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                Submission to verification
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Active Assigned Rate</p>
              <p className="mt-1.5 text-2xl font-bold text-indigo-700 tabular-nums font-display">
                {filteredAnalytics.kpis.assignmentRate}%
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                  style={{ width: `${filteredAnalytics.kpis.assignmentRate}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                {filteredAnalytics.kpis.active} unresolved in queue
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">SLA Overdue (&gt;48h)</p>
              <p
                className={`mt-1.5 text-2xl font-bold tabular-nums font-display ${
                  filteredAnalytics.kpis.overdueCount > 0
                    ? 'text-rose-700'
                    : 'text-slate-900'
                }`}
              >
                {filteredAnalytics.kpis.overdueCount}
              </p>
              <p className="mt-2 text-[11px] text-slate-500">
                Pending beyond 48 hours
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Avg. Priority Score</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums font-display">
                {filteredAnalytics.kpis.avgPriorityScore}
                <span className="text-sm font-medium text-slate-400"> / 100</span>
              </p>
              <p className="mt-2 text-[11px] text-slate-500 flex items-center gap-1">
                <TrendingUp className="h-3 w-3 text-slate-400" aria-hidden="true" />
                Severity + duplicate boost
              </p>
            </div>
          </div>

          {baseComplaints.length === 0 ? (
            <EmptyState
              title="No records in this time range"
              description="Switch back to All Time or include Demo Data to inspect full campus trends."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setTimeRange('all');
                    setIncludeDemo(true);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-700 rounded-lg"
                >
                  Show All Records
                </button>
              }
            />
          ) : (
            <>
              {/* Row 1: Volume Trend + Interactive Status Donut */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 font-display">
                        Submission &amp; Resolution Trend
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Daily complaints reported versus resolved in selected scope.
                      </p>
                    </div>
                  </div>
                  {filteredAnalytics.overTime.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-slate-500">
                      No dated records match your current selection.
                    </div>
                  ) : (
                    <div className="mt-4 h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={filteredAnalytics.overTime}
                          margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient id="reportedGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#4338ca" stopOpacity={0.22} />
                              <stop offset="95%" stopColor="#4338ca" stopOpacity={0.02} />
                            </linearGradient>
                            <linearGradient id="resolvedGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#16a34a" stopOpacity={0.22} />
                              <stop offset="95%" stopColor="#16a34a" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                          <Tooltip content={<TooltipCard />} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Area
                            type="monotone"
                            dataKey="complaints"
                            name="Reported"
                            stroke="#4338ca"
                            strokeWidth={2}
                            fill="url(#reportedGrad)"
                          />
                          <Area
                            type="monotone"
                            dataKey="resolved"
                            name="Resolved"
                            stroke="#16a34a"
                            strokeWidth={2}
                            fill="url(#resolvedGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Interactive Status Donut */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 font-display">
                      Status Breakdown
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Click a slice or status row to filter the dashboard.
                    </p>
                  </div>
                  <div className="mt-4 flex-1 min-h-[240px] flex flex-col sm:flex-row items-center gap-4">
                    <div className="w-full sm:w-1/2 h-56 relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={baseAnalytics.byStatus}
                            dataKey="count"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={54}
                            outerRadius={84}
                            paddingAngle={3}
                            className="cursor-pointer"
                            onClick={(data) => {
                              if (data?.name) {
                                toggleFilter('status', data.name as ComplaintStatus);
                              }
                            }}
                          >
                            {baseAnalytics.byStatus.map((entry) => {
                              const dimmed =
                                filters.status !== null && filters.status !== entry.name;
                              return (
                                <Cell
                                  key={entry.name}
                                  fill={entry.fill || '#4338ca'}
                                  opacity={dimmed ? 0.3 : 1}
                                  stroke={filters.status === entry.name ? '#0f172a' : '#fff'}
                                  strokeWidth={filters.status === entry.name ? 2 : 1}
                                />
                              );
                            })}
                          </Pie>
                          <Tooltip content={<TooltipCard />} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-xl font-bold text-slate-900 tabular-nums font-display">
                          {baseAnalytics.total}
                        </span>
                        <span className="text-[10px] text-slate-500">Total</span>
                      </div>
                    </div>

                    <div className="w-full sm:w-1/2 space-y-1.5">
                      {baseAnalytics.byStatus.map((entry) => {
                        const selected = filters.status === entry.name;
                        const pct =
                          baseAnalytics.total > 0
                            ? Math.round((entry.count / baseAnalytics.total) * 100)
                            : 0;
                        return (
                          <button
                            key={entry.name}
                            type="button"
                            onClick={() =>
                              toggleFilter('status', entry.name as ComplaintStatus)
                            }
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                              selected
                                ? 'bg-slate-900 text-white'
                                : 'hover:bg-slate-100 text-slate-700'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="h-2.5 w-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: entry.fill }}
                              />
                              <span className="truncate font-medium">{entry.name}</span>
                            </span>
                            <span
                              className={`font-mono font-semibold tabular-nums shrink-0 ${
                                selected ? 'text-white' : 'text-slate-900'
                              }`}
                            >
                              {entry.count} ({pct}%)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: Category × Status Stacked Bar + Location Hotspots */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 font-display">
                      Category &times; Status Distribution
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Click a category bar to filter by issue type.
                    </p>
                  </div>
                  <div className="mt-4 h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={baseAnalytics.byCategoryStatus}
                        margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                        onClick={(state) => {
                          const label =
                            typeof state?.activeLabel === 'string' ? state.activeLabel : undefined;
                          const idx =
                            typeof state?.activeTooltipIndex === 'number'
                              ? state.activeTooltipIndex
                              : typeof state?.activeTooltipIndex === 'string'
                                ? Number(state.activeTooltipIndex)
                                : NaN;
                          const entry =
                            (Number.isInteger(idx) ? baseAnalytics.byCategoryStatus[idx] : undefined) ??
                            (label
                              ? baseAnalytics.byCategoryStatus.find((d) => d.name === label)
                              : undefined);
                          if (entry?.category) toggleFilter('category', entry.category);
                        }}
                        className="cursor-pointer"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip content={<TooltipCard />} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="Pending" stackId="a" fill={STATUS_COLORS.Pending} />
                        <Bar dataKey="In Progress" stackId="a" fill={STATUS_COLORS['In Progress']} />
                        <Bar
                          dataKey="Awaiting Verification"
                          stackId="a"
                          fill={STATUS_COLORS['Awaiting Verification']}
                        />
                        <Bar
                          dataKey="Resolved"
                          stackId="a"
                          fill={STATUS_COLORS.Resolved}
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Campus Location Hotspots */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                        Location Hotspots
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Top campus zones by complaint volume. Click to inspect.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2.5 flex-1">
                    {baseAnalytics.locationHotspots.map((loc) => {
                      const widthPct = Math.max(6, Math.round((loc.total / maxLocationCount) * 100));
                      const activeWidthPct =
                        loc.total > 0 ? Math.round((loc.active / loc.total) * 100) : 0;
                      const selected = filters.location === loc.location;

                      return (
                        <button
                          key={loc.location}
                          type="button"
                          onClick={() => toggleFilter('location', loc.location)}
                          className={`w-full text-left rounded-lg px-3 py-2 border transition-colors ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50/70'
                              : 'border-slate-100 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-900 truncate">
                              {loc.location}
                            </span>
                            <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                              {loc.total} total &middot; {loc.active} open
                              {loc.highCritical > 0 ? ` · ${loc.highCritical} high+` : ''}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500 overflow-hidden flex"
                              style={{ width: `${widthPct}%` }}
                            >
                              <div
                                className="h-full bg-indigo-600"
                                style={{ width: `${activeWidthPct}%` }}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-4 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-xs bg-indigo-600" />
                      Active
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                      Resolved
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 3: Severity Interactive Bars + Maintenance Staff Throughput */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
                  <h2 className="text-sm font-bold text-slate-900 font-display">
                    Complaints by Severity
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click a severity bar to isolate matching issues.
                  </p>
                  <div className="mt-4 h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={baseAnalytics.bySeverity}
                        margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                        onClick={(state) => {
                          const label =
                            typeof state?.activeLabel === 'string' ? state.activeLabel : undefined;
                          const idx =
                            typeof state?.activeTooltipIndex === 'number'
                              ? state.activeTooltipIndex
                              : typeof state?.activeTooltipIndex === 'string'
                                ? Number(state.activeTooltipIndex)
                                : NaN;
                          const entry =
                            (Number.isInteger(idx) ? baseAnalytics.bySeverity[idx] : undefined) ??
                            (label
                              ? baseAnalytics.bySeverity.find((d) => d.name === label)
                              : undefined);
                          if (entry?.name) toggleFilter('severity', entry.name as ComplaintSeverity);
                        }}
                        className="cursor-pointer"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip content={<TooltipCard />} />
                        <Bar dataKey="count" name="Complaints" radius={[6, 6, 0, 0]}>
                          {baseAnalytics.bySeverity.map((entry) => {
                            const dimmed =
                              filters.severity !== null && filters.severity !== entry.name;
                            return (
                              <Cell
                                key={entry.name}
                                fill={entry.fill || '#4338ca'}
                                opacity={dimmed ? 0.3 : 1}
                              />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Staff Throughput */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 font-display flex items-center gap-1.5">
                        <Users className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                        Maintenance Staff Workload &amp; Throughput
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Assigned complaints grouped by resolution stage per staff member.
                      </p>
                    </div>
                    <Link
                      to="/admin/staff"
                      className="text-xs font-semibold text-indigo-700 hover:underline whitespace-nowrap"
                    >
                      Manage Staff
                    </Link>
                  </div>

                  {staffPerformance.length === 0 ? (
                    <div className="h-60 flex flex-col items-center justify-center text-center text-xs text-slate-500">
                      <p>No maintenance staff workload data yet.</p>
                      <Link
                        to="/admin/staff/add"
                        className="mt-2 font-semibold text-indigo-700 hover:underline"
                      >
                        Add maintenance staff &rarr;
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-4 h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={staffPerformance.slice(0, 7)}
                          layout="vertical"
                          margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                          <XAxis
                            type="number"
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#475569' }}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={105}
                            tick={{ fontSize: 11, fill: '#334155' }}
                          />
                          <Tooltip content={<TooltipCard />} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Bar dataKey="Pending" stackId="s" fill={STATUS_COLORS.Pending} />
                          <Bar
                            dataKey="In Progress"
                            stackId="s"
                            fill={STATUS_COLORS['In Progress']}
                          />
                          <Bar
                            dataKey="Awaiting Verification"
                            stackId="s"
                            fill={STATUS_COLORS['Awaiting Verification']}
                          />
                          <Bar
                            dataKey="Resolved"
                            stackId="s"
                            fill={STATUS_COLORS.Resolved}
                            radius={[0, 4, 4, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Drill-Down Records Table */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 font-display">
                      Drill-Down Complaint Records ({filteredComplaints.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {hasActiveFilter
                        ? 'Filtered directly by your chart selection above.'
                        : 'Showing all records in the selected dataset and time window.'}
                    </p>
                  </div>
                  <Link
                    to="/admin/complaints"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800 whitespace-nowrap"
                  >
                    Open Full Queue
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {filteredComplaints.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No complaints match this combination of chart filters. Clear one or more filters to view records.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-2.5 px-4">ID</th>
                          <th className="py-2.5 px-4">Issue &amp; Location</th>
                          <th className="py-2.5 px-4 hidden md:table-cell">Category</th>
                          <th className="py-2.5 px-4">Priority</th>
                          <th className="py-2.5 px-4 hidden lg:table-cell">Assigned Staff</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 hidden xl:table-cell text-right">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                        {filteredComplaints.slice(0, 15).map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                              <Link
                                to={`/admin/complaint/${item.id}`}
                                className="text-indigo-700 hover:underline"
                              >
                                {item.complaintId}
                              </Link>
                            </td>
                            <td className="py-3 px-4">
                              <Link
                                to={`/admin/complaint/${item.id}`}
                                className="font-medium text-slate-900 hover:text-indigo-700 line-clamp-1"
                              >
                                {item.title}
                              </Link>
                              <p className="text-xs text-slate-500">{item.location}</p>
                            </td>
                            <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-600 whitespace-nowrap">
                              {formatCategoryLabel(item.category)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <SeverityLabel
                                severity={item.priorityLabel}
                                score={item.priorityScore}
                              />
                            </td>
                            <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-600 whitespace-nowrap">
                              {item.assignedStaffName || (
                                <span className="text-slate-400">Unassigned</span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <StatusLabel status={item.status} />
                            </td>
                            <td className="py-3 px-4 hidden xl:table-cell text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
                              {formatDateShort(item.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {filteredComplaints.length > 15 ? (
                      <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 text-center">
                        Showing first 15 of {filteredComplaints.length} matching records. Export CSV for the full filtered dataset.
                      </div>
                    ) : null}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
