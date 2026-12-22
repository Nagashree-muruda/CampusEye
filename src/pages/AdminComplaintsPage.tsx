import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { fetchAllComplaints } from '../services/complaintService';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
} from '../types';
import {
  CATEGORY_OPTIONS,
  formatDateShort,
  formatShortCategory,
} from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';

type SortOption = 'newest' | 'priority_desc' | 'oldest';
type DemoVisibility = 'all' | 'real' | 'demo';

export function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ComplaintCategory>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | ComplaintSeverity>('All');
  const [demoVisibility, setDemoVisibility] = useState<DemoVisibility>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAllComplaints(250)
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch complaints.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = complaints.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (demoVisibility === 'real' && item.isDemo) return false;
      if (demoVisibility === 'demo' && !item.isDemo) return false;

      if (!q) return true;
      return (
        item.complaintId.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.studentName.toLowerCase().includes(q) ||
        item.studentId.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'priority_desc') {
      return [...list].sort((a, b) => b.priorityScore - a.priorityScore);
    }
    if (sortBy === 'oldest') {
      return [...list].reverse();
    }
    return list;
  }, [
    complaints,
    searchTerm,
    statusFilter,
    categoryFilter,
    severityFilter,
    demoVisibility,
    sortBy,
  ]);

  return (
    <DashboardLayout
      title="All Campus Complaints"
      breadcrumb="Administrator Console / Management"
    >
      {/* Filters & Sorting Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search complaints by ID or title"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Complaint ID, title, location, or USN..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | ComplaintStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | ComplaintCategory)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="All">All Categories</option>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'All' | ComplaintSeverity)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="All">All Severities</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { key: 'all', label: 'All Records' },
                { key: 'real', label: 'Student Submissions' },
                { key: 'demo', label: 'Demo Data' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setDemoVisibility(opt.key)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  demoVisibility === opt.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <label htmlFor="admin-sort" className="font-medium">
              Sort:
            </label>
            <select
              id="admin-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="newest">Newest First</option>
              <option value="priority_desc">Highest Priority</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="mt-6">
        {errorMsg ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {errorMsg}
          </div>
        ) : loading ? (
          <TableSkeleton rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No complaints found"
            description="No records match your active search or filter criteria."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('All');
                  setCategoryFilter('All');
                  setSeverityFilter('All');
                  setDemoVisibility('all');
                }}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Reset All Filters
              </button>
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Complaint &amp; Location</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Submitted By</th>
                    <th className="py-3 px-4 hidden md:table-cell">Category</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 hidden xl:table-cell text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap">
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
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/admin/complaint/${item.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700 line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500">{item.location}</p>
                      </td>
                      <td className="py-3.5 px-4 hidden lg:table-cell text-xs text-slate-600">
                        <span className="font-medium text-slate-800">{item.studentName}</span>
                        <span className="block font-mono text-slate-500">{item.studentId}</span>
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
                      <td className="py-3.5 px-4 hidden xl:table-cell text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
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
