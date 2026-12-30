import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  Layers,
  Trash2,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  assignStaffToComplaint,
  clearDemoComplaints,
  fetchAllComplaints,
  seedDemoComplaints,
} from '../services/complaintService';
import {
  computeStaffWorkloadMap,
  fetchAllMaintenanceStaff,
} from '../services/staffService';
import {
  computeCampusAnalytics,
  formatAvgDuration,
  STATUS_COLORS,
} from '../services/analyticsService';
import { getOverduePendingComplaints } from '../services/notificationService';
import type { Complaint, ComplaintCategory, UserProfile } from '../types';
import { formatDateShort, formatShortCategory } from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AssignStaffDialog } from '../components/AssignStaffDialog';

export function AdminDashboardPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [seedDialogOpen, setSeedDialogOpen] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  // Interactive queue quick-filters
  const [categoryFilter, setCategoryFilter] = useState<'all' | ComplaintCategory>('all');
  const [assignTarget, setAssignTarget] = useState<Complaint | null>(null);
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [rows, staff] = await Promise.all([
        fetchAllComplaints(250),
        fetchAllMaintenanceStaff(),
      ]);
      setComplaints(rows);
      setStaffList(staff);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to load campus operations data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const workloadMap = useMemo(() => computeStaffWorkloadMap(complaints), [complaints]);
  const analytics = useMemo(() => computeCampusAnalytics(complaints), [complaints]);
  const overduePending = useMemo(
    () => getOverduePendingComplaints(complaints),
    [complaints]
  );

  const total = complaints.length;
  const pending = complaints.filter((c) => c.status === 'Pending').length;
  const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
  const awaitingVerification = complaints.filter(
    (c) => c.status === 'Awaiting Verification'
  ).length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;
  const unassigned = complaints.filter(
    (c) => !c.assignedStaffId && c.status !== 'Resolved'
  ).length;
  const highAndCritical = complaints.filter(
    (c) => c.priorityLabel === 'High' || c.priorityLabel === 'Critical'
  ).length;
  const demoCount = complaints.filter((c) => c.isDemo).length;

  const urgentQueue = useMemo(() => {
    return complaints
      .filter((c) => c.status !== 'Resolved')
      .filter((c) => categoryFilter === 'all' || c.category === categoryFilter)
      .sort((a, b) => {
        if (a.status === 'Awaiting Verification' && b.status !== 'Awaiting Verification') {
          return -1;
        }
        if (b.status === 'Awaiting Verification' && a.status !== 'Awaiting Verification') {
          return 1;
        }
        return b.priorityScore - a.priorityScore;
      })
      .slice(0, 8);
  }, [complaints, categoryFilter]);

  const handleSeedDemo = async () => {
    if (!profile) return;
    setDemoBusy(true);
    try {
      const count = await seedDemoComplaints(profile);
      showToast({
        title: `Added ${count} demo complaints`,
        description: 'Demo records are clearly marked and contain no fabricated AI predictions.',
        variant: 'success',
      });
      setSeedDialogOpen(false);
      await loadData();
    } catch (err) {
      showToast({
        title: 'Demo seed failed',
        description: err instanceof Error ? err.message : 'Unable to create demo data.',
        variant: 'error',
      });
    } finally {
      setDemoBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setDemoBusy(true);
    try {
      const removed = await clearDemoComplaints();
      showToast({
        title: `Removed ${removed} demo record${removed === 1 ? '' : 's'}`,
        variant: 'info',
      });
      setClearDialogOpen(false);
      await loadData();
    } catch (err) {
      showToast({
        title: 'Failed to clear demo records',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setDemoBusy(false);
    }
  };

  const handleQuickAssign = async (staff: UserProfile, remark: string) => {
    if (!assignTarget || !profile) return;
    setAssigning(true);
    try {
      await assignStaffToComplaint({
        complaint: assignTarget,
        staff,
        admin: profile,
        remark,
      });
      showToast({
        title: 'Staff assigned',
        description: `${assignTarget.complaintId} assigned to ${staff.fullName}.`,
        variant: 'success',
      });
      setAssignTarget(null);
      await loadData();
    } catch (err) {
      showToast({
        title: 'Assignment failed',
        description: err instanceof Error ? err.message : 'Unable to assign staff.',
        variant: 'error',
      });
    } finally {
      setAssigning(false);
    }
  };

  return (
    <DashboardLayout
      title="Admin Operations Overview"
      breadcrumb="Administrator Console"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSeedDialogOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Add Demo
          </button>
          {demoCount > 0 ? (
            <button
              type="button"
              onClick={() => setClearDialogOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear ({demoCount})
            </button>
          ) : null}
          <Link
            to="/admin/complaints"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Manage Queue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      }
    >
      {/* Alert Banners */}
      {!loading && overduePending.length > 0 ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-xs sm:text-sm">
                {overduePending.length} complaint{overduePending.length === 1 ? ' has' : 's have'} been Pending for over 48 hours
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Assign maintenance staff to prevent SLA delays.
              </p>
            </div>
          </div>
          <Link
            to="/admin/complaints"
            className="text-xs font-semibold text-amber-900 underline underline-offset-4 whitespace-nowrap"
          >
            Review Pending &rarr;
          </Link>
        </div>
      ) : null}

      {!loading && awaitingVerification > 0 ? (
        <div className="mb-5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-sky-900">
            <ClipboardCheck className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-xs sm:text-sm">
                {awaitingVerification} completion report{awaitingVerification === 1 ? ' awaits' : 's await'} your verification
              </p>
              <p className="text-xs text-sky-800 mt-0.5">
                Inspect completion photos and approve or reject before marking Resolved.
              </p>
            </div>
          </div>
          <Link
            to="/admin/complaints"
            className="text-xs font-semibold text-sky-900 underline underline-offset-4 whitespace-nowrap"
          >
            Verify Now &rarr;
          </Link>
        </div>
      ) : null}

      {/* 7 Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total</span>
            <Layers className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : total}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Pending</span>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums font-display">
            {loading ? '—' : pending}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">In Progress</span>
            <Wrench className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-indigo-700 tabular-nums font-display">
            {loading ? '—' : inProgress}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Resolved</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums font-display">
            {loading ? '—' : resolved}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Unassigned</span>
            <UserPlus className="h-4 w-4 text-orange-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-orange-700 tabular-nums font-display">
            {loading ? '—' : unassigned}
          </p>
        </div>

        <Link
          to="/admin/staff"
          className="rounded-xl bg-white border border-slate-200 p-4 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Staff</span>
            <Users className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : staffList.length}
          </p>
        </Link>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">High / Crit.</span>
            <AlertOctagon className="h-4 w-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums font-display">
            {loading ? '—' : highAndCritical}
          </p>
        </div>
      </div>

      {/* Live Visual Health Strip */}
      {!loading && total > 0 ? (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Resolution Pipeline Bar */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 font-display">
                  Campus Resolution Pipeline
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Resolution rate <span className="font-semibold text-emerald-700 tabular-nums">{analytics.kpis.resolutionRate}%</span>
                  {' · '}
                  Active assigned <span className="font-semibold text-indigo-700 tabular-nums">{analytics.kpis.assignmentRate}%</span>
                  {' · '}
                  Avg. close time <span className="font-semibold text-slate-800 tabular-nums">{formatAvgDuration(analytics.kpis.avgResolutionHours)}</span>
                </p>
              </div>
              <Link
                to="/admin/analytics"
                className="text-xs font-semibold text-indigo-700 hover:underline whitespace-nowrap"
              >
                Interactive Analytics &rarr;
              </Link>
            </div>

            <div className="mt-4 h-3.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
              {analytics.byStatus.map((s) => {
                const pct = total > 0 ? (s.count / total) * 100 : 0;
                if (pct === 0) return null;
                return (
                  <div
                    key={s.name}
                    title={`${s.name}: ${s.count}`}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: STATUS_COLORS[s.name as keyof typeof STATUS_COLORS],
                    }}
                    className="h-full transition-all duration-300"
                  />
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {analytics.byStatus.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <span className="flex items-center gap-1.5 text-slate-600 truncate">
                    <span
                      className="h-2 w-2 rounded-xs shrink-0"
                      style={{ backgroundColor: s.fill }}
                    />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {s.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Category Filter Mini Chart */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Issues by Category
              </h2>
              {categoryFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="text-xs font-medium text-indigo-700 hover:underline"
                >
                  Show all
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">Click bar to filter queue</span>
              )}
            </div>
            <div className="mt-3 h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.byCategory}
                  margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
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
                      (Number.isInteger(idx) ? analytics.byCategory[idx] : undefined) ??
                      (label ? analytics.byCategory.find((d) => d.name === label) : undefined);
                    if (entry?.key) {
                      const key = entry.key as ComplaintCategory;
                      setCategoryFilter((prev) => (prev === key ? 'all' : key));
                    }
                  }}
                  className="cursor-pointer"
                >
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                    }}
                  />
                  <Bar dataKey="count" name="Complaints" radius={[4, 4, 0, 0]}>
                    {analytics.byCategory.map((entry) => {
                      const dimmed =
                        categoryFilter !== 'all' && categoryFilter !== entry.key;
                      return (
                        <Cell
                          key={entry.name}
                          fill={categoryFilter === entry.key ? '#312e81' : '#4338ca'}
                          opacity={dimmed ? 0.3 : 1}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : null}

      {/* Priority Triage Queue */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-display">
              Active Priority &amp; Verification Queue
              {categoryFilter !== 'all' ? (
                <span className="ml-2 text-xs font-medium text-indigo-700">
                  ({formatShortCategory(categoryFilter)})
                </span>
              ) : null}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Reports awaiting verification appear first, followed by highest priority score.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs sm:text-sm font-semibold">
            <Link to="/admin/staff" className="text-slate-700 hover:text-indigo-700">
              Manage Staff
            </Link>
            <Link to="/admin/analytics" className="text-indigo-700 hover:text-indigo-800">
              Full Analytics &rarr;
            </Link>
          </div>
        </div>

        {loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {loadError}
          </div>
        ) : loading ? (
          <TableSkeleton rows={5} />
        ) : urgentQueue.length === 0 ? (
          <EmptyState
            title={
              categoryFilter === 'all'
                ? 'No unresolved complaints in queue'
                : `No active ${formatShortCategory(categoryFilter)} complaints`
            }
            description={
              categoryFilter === 'all'
                ? 'All submitted complaints are resolved, or no complaints have been logged yet.'
                : 'Select another category bar or clear the filter to view all active complaints.'
            }
            action={
              categoryFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-700 rounded-lg"
                >
                  Clear Category Filter
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Issue &amp; Location</th>
                    <th className="py-3 px-4 hidden md:table-cell">Category</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Assigned Staff</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {urgentQueue.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        <Link
                          to={`/admin/complaint/${item.id}`}
                          className="text-indigo-700 hover:underline"
                        >
                          {item.complaintId}
                        </Link>
                        {item.isDemo ? (
                          <span className="block text-[11px] font-sans font-medium text-amber-700">
                            Demo Data
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          to={`/admin/complaint/${item.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700 line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {item.location} · {formatDateShort(item.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-600 whitespace-nowrap">
                        {formatShortCategory(item.category)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <SeverityLabel severity={item.priorityLabel} score={item.priorityScore} />
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-600 whitespace-nowrap">
                        {item.assignedStaffName ? (
                          <span className="font-medium text-slate-800">
                            {item.assignedStaffName}
                          </span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={item.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {item.status === 'Awaiting Verification' ? (
                          <Link
                            to={`/admin/complaint/${item.id}`}
                            className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg"
                          >
                            Verify
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAssignTarget(item)}
                            className="inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                          >
                            {item.assignedStaffId ? 'Reassign' : 'Assign'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <AssignStaffDialog
        open={Boolean(assignTarget)}
        complaint={assignTarget}
        staffList={staffList}
        workloadMap={workloadMap}
        submitting={assigning}
        onAssign={handleQuickAssign}
        onClose={() => setAssignTarget(null)}
      />

      <ConfirmDialog
        open={seedDialogOpen}
        title="Add Demo Complaints?"
        description="This creates 4 sample campus complaints in Firestore marked clearly with isDemo: true (Demo Data) and no synthetic AI predictions. You can remove them anytime."
        confirmLabel="Add Demo Data"
        onConfirm={handleSeedDemo}
        onCancel={() => setSeedDialogOpen(false)}
        loading={demoBusy}
      />

      <ConfirmDialog
        open={clearDialogOpen}
        title="Remove Demo Complaints?"
        description="This deletes all complaints marked as Demo Data while leaving genuine student submissions untouched."
        confirmLabel="Remove Demo Data"
        destructive
        onConfirm={handleClearDemo}
        onCancel={() => setClearDialogOpen(false)}
        loading={demoBusy}
      />
    </DashboardLayout>
  );
}
