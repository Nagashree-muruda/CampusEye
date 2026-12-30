import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  Layers,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { fetchStudentComplaints } from '../services/complaintService';
import { STATUS_COLORS } from '../services/analyticsService';
import type { Complaint, ComplaintStatus } from '../types';
import { formatDateShort, formatShortCategory } from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';

export function StudentDashboardPage() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');

  useEffect(() => {
    if (!profile?.uid) return;
    let active = true;
    setLoading(true);
    setLoadError('');

    fetchStudentComplaints(profile.uid)
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load your complaints.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [profile?.uid]);

  const total = complaints.length;
  const pending = complaints.filter((c) => c.status === 'Pending').length;
  const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
  const awaitingVerification = complaints.filter(
    (c) => c.status === 'Awaiting Verification'
  ).length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const visibleRecent = useMemo(() => {
    const filtered =
      statusFilter === 'All'
        ? complaints
        : complaints.filter((c) => c.status === statusFilter);
    return filtered.slice(0, 6);
  }, [complaints, statusFilter]);

  const segments: Array<{ status: ComplaintStatus; count: number }> = [
    { status: 'Pending', count: pending },
    { status: 'In Progress', count: inProgress },
    { status: 'Awaiting Verification', count: awaitingVerification },
    { status: 'Resolved', count: resolved },
  ];

  return (
    <DashboardLayout
      title="Student Dashboard"
      breadcrumb={`Welcome back, ${profile?.fullName ?? 'Student'}`}
      actions={
        <Link
          to="/student/report"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          Report Problem
        </Link>
      }
    >
      {/* Clean Overview Banner */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 font-display">
            Hello, {profile?.fullName}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Student ID:{' '}
            <span className="font-mono font-medium text-slate-900">
              {profile?.studentId}
            </span>
            <span className="mx-2 text-slate-300" aria-hidden="true">
              ·
            </span>
            Track maintenance assignments, progress remarks, and verified resolutions.
          </p>
        </div>
        <Link
          to="/student/report"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Submit New Complaint
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* 5 Interactive Summary Cards */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('All')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            statusFilter === 'All'
              ? 'bg-white border-indigo-600 ring-1 ring-indigo-600'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total</span>
            <Layers className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : total}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Pending')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            statusFilter === 'Pending'
              ? 'bg-white border-amber-500 ring-1 ring-amber-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Pending</span>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums font-display">
            {loading ? '—' : pending}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('In Progress')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            statusFilter === 'In Progress'
              ? 'bg-white border-indigo-600 ring-1 ring-indigo-600'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">In Progress</span>
            <Wrench className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-indigo-700 tabular-nums font-display">
            {loading ? '—' : inProgress}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Awaiting Verification')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            statusFilter === 'Awaiting Verification'
              ? 'bg-white border-sky-600 ring-1 ring-sky-600'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">In Review</span>
            <ClipboardCheck className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-700 tabular-nums font-display">
            {loading ? '—' : awaitingVerification}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Resolved')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            statusFilter === 'Resolved'
              ? 'bg-white border-emerald-600 ring-1 ring-emerald-600'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Resolved</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums font-display">
            {loading ? '—' : resolved}
          </p>
        </button>
      </div>

      {/* Live Visual Progress Bar */}
      {!loading && total > 0 ? (
        <div className="mt-4 bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
            <span className="font-semibold text-slate-700">Your Resolution Progress</span>
            <span className="font-mono font-semibold text-emerald-700 tabular-nums">
              {resolutionRate}% resolved ({resolved}/{total})
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
            {segments.map((seg) => {
              const pct = (seg.count / total) * 100;
              if (pct === 0) return null;
              return (
                <div
                  key={seg.status}
                  style={{ width: `${pct}%`, backgroundColor: STATUS_COLORS[seg.status] }}
                  className="h-full transition-all duration-300"
                  title={`${seg.status}: ${seg.count}`}
                />
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Recent Complaints */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-bold text-slate-900 font-display">
            {statusFilter === 'All' ? 'Recent Complaints' : `${statusFilter} Complaints`}
          </h2>
          {complaints.length > 0 ? (
            <div className="flex items-center gap-3 text-xs sm:text-sm">
              {statusFilter !== 'All' ? (
                <button
                  type="button"
                  onClick={() => setStatusFilter('All')}
                  className="font-medium text-slate-600 hover:text-slate-900"
                >
                  Show all
                </button>
              ) : null}
              <Link
                to="/student/my-complaints"
                className="font-semibold text-indigo-700 hover:text-indigo-800"
              >
                View All ({total})
              </Link>
            </div>
          ) : null}
        </div>

        {loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {loadError}
          </div>
        ) : loading ? (
          <TableSkeleton rows={4} />
        ) : visibleRecent.length === 0 ? (
          <EmptyState
            title={
              complaints.length === 0
                ? 'No complaints submitted yet'
                : `No ${statusFilter} complaints`
            }
            description={
              complaints.length === 0
                ? 'Spotted garbage overflow, a road pothole, water leakage, or broken campus equipment? Submit your first maintenance report.'
                : 'Click another status card above to view your other submissions.'
            }
            action={
              complaints.length === 0 ? (
                <Link
                  to="/student/report"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
                >
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  Report a Problem
                </Link>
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
                    <th className="py-3 px-4">Complaint</th>
                    <th className="py-3 px-4 hidden md:table-cell">Category</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 hidden lg:table-cell text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {visibleRecent.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                        <Link
                          to={`/student/complaint/${item.id}`}
                          className="text-indigo-700 hover:underline"
                        >
                          {item.complaintId}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <Link
                          to={`/student/complaint/${item.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700 line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500 truncate">
                          {item.location}
                          {item.assignedStaffName ? ` · Assigned: ${item.assignedStaffName}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-600 whitespace-nowrap">
                        {formatShortCategory(item.category)}
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell whitespace-nowrap">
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
    </DashboardLayout>
  );
}
