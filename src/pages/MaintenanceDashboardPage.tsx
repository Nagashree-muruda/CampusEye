import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Inbox,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { fetchStaffComplaints } from '../services/complaintService';
import type { Complaint } from '../types';
import { formatDateShort, formatShortCategory } from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';

export function MaintenanceDashboardPage() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!profile?.uid) return;
    let active = true;
    setLoading(true);
    fetchStaffComplaints(profile.uid)
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load assigned work.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.uid]);

  const totalAssigned = complaints.length;
  const newAssignments = complaints.filter((c) => c.status === 'Pending').length;
  const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
  const awaitingVerification = complaints.filter(
    (c) => c.status === 'Awaiting Verification'
  ).length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;

  const activeQueue = [...complaints]
    .filter((c) => c.status !== 'Resolved')
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 6);

  return (
    <DashboardLayout
      title="Maintenance Workspace"
      breadcrumb={`${profile?.department || 'Maintenance'} · ${profile?.employeeId || profile?.studentId || ''}`}
      actions={
        <Link
          to="/maintenance/my-assignments"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap"
        >
          View All Assignments
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      }
    >
      {/* 5 Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total Assigned</span>
            <Inbox className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : totalAssigned}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">New Assignments</span>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums font-display">
            {loading ? '—' : newAssignments}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Work In Progress</span>
            <Wrench className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-indigo-700 tabular-nums font-display">
            {loading ? '—' : inProgress}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Awaiting Review</span>
            <ClipboardCheck className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-sky-700 tabular-nums font-display">
            {loading ? '—' : awaitingVerification}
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
      </div>

      {/* Active Assigned Tasks */}
      <section className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-display">
              Priority Assigned Tasks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Only complaints assigned directly to you are shown. Submit a completion report and photo for admin verification when finished.
            </p>
          </div>
        </div>

        {errorMsg ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {errorMsg}
          </div>
        ) : loading ? (
          <TableSkeleton rows={4} />
        ) : activeQueue.length === 0 ? (
          <EmptyState
            title="No active maintenance assignments"
            description="When an administrator assigns a campus maintenance complaint to you, it will appear here immediately."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Title &amp; Location</th>
                    <th className="py-3 px-4 hidden md:table-cell">Category</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 hidden lg:table-cell text-right">Assigned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {activeQueue.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        <Link
                          to={`/maintenance/complaint/${item.id}`}
                          className="text-indigo-700 hover:underline"
                        >
                          {item.complaintId}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/maintenance/complaint/${item.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700 line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500">{item.location}</p>
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell text-xs text-slate-600 whitespace-nowrap">
                        {formatShortCategory(item.category)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <SeverityLabel severity={item.priorityLabel} score={item.priorityScore} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusLabel status={item.status} />
                      </td>
                      <td className="py-3.5 px-4 hidden lg:table-cell text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
                        {formatDateShort(item.assignedAt ?? item.createdAt)}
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
