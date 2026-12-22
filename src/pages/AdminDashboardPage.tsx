import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  Layers,
  Trash2,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  clearDemoComplaints,
  fetchAllComplaints,
  seedDemoComplaints,
} from '../services/complaintService';
import type { Complaint } from '../types';
import { formatDateShort, formatShortCategory } from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function AdminDashboardPage() {
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [seedDialogOpen, setSeedDialogOpen] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const rows = await fetchAllComplaints(250);
      setComplaints(rows);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to load campus complaints.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadComplaints();
  }, [loadComplaints]);

  const total = complaints.length;
  const pending = complaints.filter((c) => c.status === 'Pending').length;
  const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;
  const highPriority = complaints.filter((c) => c.priorityLabel === 'High').length;
  const criticalPriority = complaints.filter((c) => c.priorityLabel === 'Critical').length;
  const demoCount = complaints.filter((c) => c.isDemo).length;

  const urgentQueue = [...complaints]
    .filter((c) => c.status !== 'Resolved')
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 6);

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
      await loadComplaints();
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
      await loadComplaints();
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

  return (
    <DashboardLayout
      title="Admin Operations Overview"
      breadcrumb="Administrator Console"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSeedDialogOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Add Demo Data
          </button>
          {demoCount > 0 ? (
            <button
              type="button"
              onClick={() => setClearDialogOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Demo ({demoCount})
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
      {/* 6 Required Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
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
            <span className="text-xs font-medium">High Priority</span>
            <AlertTriangle className="h-4 w-4 text-orange-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-orange-700 tabular-nums font-display">
            {loading ? '—' : highPriority}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Critical</span>
            <AlertOctagon className="h-4 w-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums font-display">
            {loading ? '—' : criticalPriority}
          </p>
        </div>
      </div>

      {/* Priority Triage Queue */}
      <section className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-display">
              Active Priority Queue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unresolved complaints ordered by transparent priority score.
            </p>
          </div>
          <Link
            to="/admin/analytics"
            className="text-xs sm:text-sm font-semibold text-indigo-700 hover:text-indigo-800"
          >
            View Analytics &rarr;
          </Link>
        </div>

        {loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {loadError}
          </div>
        ) : loading ? (
          <TableSkeleton rows={5} />
        ) : urgentQueue.length === 0 ? (
          <EmptyState
            title="No unresolved complaints in queue"
            description="All submitted complaints are resolved, or no complaints have been logged yet. You can add marked demo records above to test triage workflows."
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
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 hidden lg:table-cell text-right">Submitted</th>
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
                          {item.location} · {item.studentName}
                        </p>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-600 whitespace-nowrap">
                        {formatShortCategory(item.category)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <SeverityLabel severity={item.priorityLabel} score={item.priorityScore} />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={item.status} />
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
                        {formatDateShort(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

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
