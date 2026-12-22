import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { fetchAllComplaints } from '../services/complaintService';
import { computeCampusAnalytics } from '../services/analyticsService';
import type { Complaint } from '../types';
import { EmptyState } from '../components/EmptyState';
import { PageLoadingState } from '../components/LoadingSkeleton';
import { Link } from 'react-router-dom';

export function AdminAnalyticsPage() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [includeDemo, setIncludeDemo] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchAllComplaints(250)
      .then((rows) => {
        if (active) setComplaints(rows);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load analytics data.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const scopedComplaints = useMemo(() => {
    return includeDemo ? complaints : complaints.filter((c) => !c.isDemo);
  }, [complaints, includeDemo]);

  const analytics = useMemo(
    () => computeCampusAnalytics(scopedComplaints),
    [scopedComplaints]
  );

  const demoCount = complaints.filter((c) => c.isDemo).length;
  const realCount = complaints.length - demoCount;

  return (
    <DashboardLayout
      title="Campus Maintenance Analytics"
      breadcrumb="Administrator Console / Analytics"
      actions={
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setIncludeDemo(true)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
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
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              !includeDemo
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Student Only ({realCount})
          </button>
        </div>
      }
    >
      {loading ? (
        <PageLoadingState label="Aggregating live Firestore analytics..." />
      ) : errorMsg ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {errorMsg}
        </div>
      ) : scopedComplaints.length === 0 ? (
        <EmptyState
          title="No complaint data available for charts"
          description={
            complaints.length === 0
              ? 'Analytics charts populate automatically from live Firestore complaints once reports are submitted.'
              : 'No student-submitted complaints exist yet while demo records are hidden.'
          }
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
          <div className="text-xs text-slate-500">
            Showing metrics across{' '}
            <span className="font-semibold text-slate-800 tabular-nums">
              {analytics.total}
            </span>{' '}
            complaint record{analytics.total === 1 ? '' : 's'}
            {includeDemo && demoCount > 0 ? ` (includes ${demoCount} marked Demo Data)` : ''}.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Complaints by Category */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Complaints by Category
              </h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.byCategory} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Complaints" fill="#4338ca" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Complaints by Status */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Complaints by Status
              </h2>
              <div className="mt-4 h-64 flex flex-col sm:flex-row items-center">
                <div className="w-full sm:w-2/3 h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.byStatus}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {analytics.byStatus.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill || '#4338ca'} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="w-full sm:w-1/3 space-y-2 text-xs">
                  {analytics.byStatus.map((entry) => (
                    <li key={entry.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: entry.fill }}
                        />
                        {entry.name}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {entry.count}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 3. Complaints by Severity */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Complaints by Severity
              </h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.bySeverity} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Complaints" radius={[6, 6, 0, 0]}>
                      {analytics.bySeverity.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill || '#4338ca'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Priority Distribution */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Priority Score Distribution
              </h2>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.priorityDistribution} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Complaints" radius={[6, 6, 0, 0]}>
                      {analytics.priorityDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill || '#4338ca'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 5. Complaints Over Time */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-bold text-slate-900 font-display">
              Complaints Over Time
            </h2>
            {analytics.overTime.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No dated records available yet to plot a timeline.
              </p>
            ) : (
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.overTime} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="complaints"
                      name="Complaints"
                      stroke="#4338ca"
                      strokeWidth={2}
                      fill="#e0e7ff"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
