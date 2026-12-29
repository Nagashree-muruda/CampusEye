import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Search } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { fetchStudentComplaints } from '../services/complaintService';
import type { Complaint, ComplaintStatus } from '../types';
import { formatDateShort, formatShortCategory } from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';

type StatusFilter = 'All' | ComplaintStatus;

export function MyComplaintsPage() {
  const { profile } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  useEffect(() => {
    if (!profile?.uid) return;
    let active = true;
    setLoading(true);
    fetchStudentComplaints(profile.uid)
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load complaints.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.uid]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return complaints.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.complaintId.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [complaints, searchTerm, statusFilter]);

  return (
    <DashboardLayout
      title="My Complaints"
      breadcrumb="Student Portal / Submissions"
      actions={
        <Link
          to="/student/report"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          New Complaint
        </Link>
      }
    >
      {/* Search and Status Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search my complaints"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Complaint ID, title, or location..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', 'Pending', 'In Progress', 'Awaiting Verification', 'Resolved'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {errorMsg ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {errorMsg}
          </div>
        ) : loading ? (
          <TableSkeleton rows={5} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={
              complaints.length === 0
                ? 'No complaints submitted yet'
                : 'No complaints match your filter'
            }
            description={
              complaints.length === 0
                ? 'Submit a campus maintenance issue to begin tracking resolution progress.'
                : 'Try clearing your search input or selecting another status tab.'
            }
            action={
              complaints.length === 0 ? (
                <Link
                  to="/student/report"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
                >
                  Report a Problem
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('All');
                  }}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Reset Filters
                </button>
              )
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Complaint ID</th>
                    <th className="py-3 px-4">Title &amp; Location</th>
                    <th className="py-3 px-4 hidden md:table-cell">Category</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 hidden lg:table-cell text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                        <Link
                          to={`/student/complaint/${item.id}`}
                          className="text-indigo-700 hover:underline"
                        >
                          {item.complaintId}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/student/complaint/${item.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700 line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500">{item.location}</p>
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell text-xs text-slate-600 whitespace-nowrap">
                        {formatShortCategory(item.category)}
                      </td>
                      <td className="py-3.5 px-4 hidden sm:table-cell whitespace-nowrap">
                        <SeverityLabel severity={item.priorityLabel} score={item.priorityScore} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusLabel status={item.status} />
                      </td>
                      <td className="py-3.5 px-4 hidden lg:table-cell text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
                        {formatDateShort(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
