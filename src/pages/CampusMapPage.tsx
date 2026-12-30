import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ThumbsUp,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { CampusMap } from '../components/CampusMap';
import { StatusLabel } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchComplaintSummaries,
  fetchUserUpvotedDocIds,
  upvoteExistingComplaint,
} from '../services/complaintService';
import { CAMPUS_INFO, CAMPUS_LOCATIONS } from '../utils/campusConfig';
import {
  CATEGORY_OPTIONS,
  formatCategoryLabel,
  formatDateShort,
} from '../utils/formatters';
import type {
  ComplaintCategory,
  ComplaintStatus,
  ComplaintSummary,
} from '../types';

export function CampusMapPage() {
  const { firebaseUser, profile } = useAuth();
  const { showToast } = useToast();

  const [summaries, setSummaries] = useState<ComplaintSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ComplaintSummary | null>(null);
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [upvotingId, setUpvotingId] = useState('');

  const [categoryFilter, setCategoryFilter] = useState<'all' | ComplaintCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | ComplaintStatus>('active');

  useEffect(() => {
    if (!firebaseUser || !profile) {
      setSummaries([]);
      return;
    }

    let active = true;
    setLoading(true);
    fetchComplaintSummaries(200)
      .then(async (items) => {
        if (!active) return;
        setSummaries(items);
        if (items.length > 0) {
          const voted = await fetchUserUpvotedDocIds(
            items.slice(0, 20).map((i) => i.id),
            profile.uid
          );
          if (active) setUpvotedIds(voted);
        }
      })
      .catch((err) => {
        console.warn('Unable to load campus map summaries:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [firebaseUser, profile]);

  const filteredItems = useMemo(() => {
    return summaries.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (statusFilter === 'active' && item.status === 'Resolved') return false;
      if (statusFilter !== 'all' && statusFilter !== 'active' && item.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [summaries, categoryFilter, statusFilter]);

  const zoneCounts = useMemo(() => {
    const counts = new Map<string, { open: number; total: number; upvotes: number }>();
    summaries.forEach((item) => {
      const cur = counts.get(item.location) ?? { open: 0, total: 0, upvotes: 0 };
      cur.total += 1;
      if (item.status !== 'Resolved') cur.open += 1;
      cur.upvotes += item.upvoteCount ?? 0;
      counts.set(item.location, cur);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1].open - a[1].open || b[1].total - a[1].total)
      .slice(0, 5);
  }, [summaries]);

  const handleUpvote = async (item: ComplaintSummary) => {
    if (!profile) return;
    if (item.status === 'Resolved') return;
    setUpvotingId(item.id);
    try {
      const result = await upvoteExistingComplaint({
        summaryDocId: item.id,
        complaintId: item.complaintId,
        user: profile,
      });
      setUpvotedIds((prev) => new Set(prev).add(item.id));
      setSummaries((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                upvoteCount: result.newUpvoteCount,
                priorityScore: result.newPriorityScore ?? row.priorityScore,
              }
            : row
        )
      );
      setSelectedItem((prev) =>
        prev && prev.id === item.id
          ? {
              ...prev,
              upvoteCount: result.newUpvoteCount,
              priorityScore: result.newPriorityScore ?? prev.priorityScore,
            }
          : prev
      );
      showToast({
        title: 'Upvoted ("Me Too")',
        description: `${item.complaintId} priority boosted${
          result.newPriorityScore !== null ? ` to ${result.newPriorityScore}/100` : ''
        }.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Could not upvote',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setUpvotingId('');
    }
  };

  const mapContent = (
    <div className="space-y-6">
      {/* Header Filters Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
            <Flame className="h-4 w-4" aria-hidden="true" />
            <span>{CAMPUS_INFO.name}</span>
          </div>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            {CAMPUS_INFO.address} &middot; {CAMPUS_INFO.landmark}
          </p>
        </div>

        {firebaseUser ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Filter map by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | ComplaintStatus)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="active">Active Issues Only</option>
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Awaiting Verification">Awaiting Verification</option>
              <option value="Resolved">Resolved</option>
            </select>

            <select
              aria-label="Filter map by category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ComplaintCategory)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">All Categories</option>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>

            {profile?.role === 'student' ? (
              <Link
                to="/student/report"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Report Issue
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={CAMPUS_INFO.googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Google Maps
            </a>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
            >
              Sign in for Live Issues
            </Link>
          </div>
        )}
      </div>

      {/* Main Map + Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
          {loading ? (
            <div className="h-[460px] flex items-center justify-center text-sm text-slate-500 gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-700" />
              Loading live campus issue map...
            </div>
          ) : (
            <CampusMap
              mode="explore"
              heightClass="h-[460px]"
              items={filteredItems}
              selectedItemId={selectedItem?.id ?? null}
              onSelectItem={setSelectedItem}
              showHeatmapDefault={true}
            />
          )}

          {/* Legend */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-600" />
                High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                Medium
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-700" />
                Low
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Resolved
              </span>
            </div>
            {firebaseUser ? (
              <span className="font-mono text-slate-500 tabular-nums">
                Showing {filteredItems.length} of {summaries.length} reports
              </span>
            ) : (
              <span className="text-slate-500">
                Free OpenStreetMap &middot; ₹0 API cost
              </span>
            )}
          </div>
        </div>

        {/* Side Inspector / Hotspots / Campus Contact */}
        <aside className="lg:col-span-4 space-y-5">
          {selectedItem ? (
            <div className="bg-white border border-indigo-200 rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-indigo-700">
                    {selectedItem.complaintId}
                  </span>
                  <h2 className="mt-1 text-sm font-bold text-slate-900 leading-snug">
                    {selectedItem.title}
                  </h2>
                </div>
                <StatusLabel status={selectedItem.status} />
              </div>

              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                {selectedItem.description}
              </p>

              <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{selectedItem.location}</span>
                </p>
                <p>
                  Category:{' '}
                  <strong className="text-slate-800">
                    {formatCategoryLabel(selectedItem.category)}
                  </strong>
                </p>
                <p>
                  Logged: {formatDateShort(selectedItem.createdAt)} &middot; Priority:{' '}
                  <strong className="font-mono text-slate-900">
                    {typeof selectedItem.priorityScore === 'number'
                      ? `${selectedItem.priorityScore}/100`
                      : 'Standard'}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {profile && selectedItem.status !== 'Resolved' ? (
                  upvotedIds.has(selectedItem.id) ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Upvoted ({selectedItem.upvoteCount ?? 0})
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={upvotingId === selectedItem.id}
                      onClick={() => void handleUpvote(selectedItem)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {upvotingId === selectedItem.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Me Too ({selectedItem.upvoteCount ?? 0})
                    </button>
                  )
                ) : null}

                {profile?.role === 'admin' ? (
                  <Link
                    to={`/admin/complaint/${selectedItem.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Open in Admin &rarr;
                  </Link>
                ) : profile?.role === 'student' ? (
                  <Link
                    to={`/student/report?location=${encodeURIComponent(selectedItem.location)}&category=${selectedItem.category}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    Report Separate Here
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {firebaseUser ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Active Problem Clusters
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Zones with the most open complaints on campus.
              </p>
              {zoneCounts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No complaints recorded yet. Pins will appear here as students report issues.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {zoneCounts.map(([locName, stats]) => (
                    <li
                      key={locName}
                      className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900 truncate">
                          {locName}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-orange-700 shrink-0 tabular-nums">
                          {stats.open} open
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {stats.total} total report{stats.total === 1 ? '' : 's'}
                        {stats.upvotes > 0 ? ` · ${stats.upvotes} Me Too upvotes` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 font-display">
                Campus Buildings &amp; Zones
              </h2>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                {CAMPUS_LOCATIONS.map((loc) => (
                  <li
                    key={loc.slug}
                    className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0"
                  >
                    <span className="truncate">{loc.name}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{loc.zone}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Official VTU Regional Campus Kalaburagi Contact Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 text-xs text-slate-600">
            <h2 className="text-sm font-bold text-slate-900 font-display">
              {CAMPUS_INFO.shortName} Office Info
            </h2>
            <p className="leading-relaxed">{CAMPUS_INFO.address}</p>
            <p className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              <span>{CAMPUS_INFO.officeHours}</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              <span>{CAMPUS_INFO.phones.join(' / ')}</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              <span className="truncate">{CAMPUS_INFO.emails.regionalOffice}</span>
            </p>
            <a
              href={CAMPUS_INFO.googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-indigo-700 hover:underline"
            >
              Open in Google Maps
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );

  if (firebaseUser && profile) {
    return (
      <DashboardLayout
        title="Campus Issue Map & Heatmap"
        breadcrumb={`${CAMPUS_INFO.shortName} / Live Map`}
      >
        {mapContent}
      </DashboardLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 font-display">
            Campus Issue Map &amp; Heatmap
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore {CAMPUS_INFO.name} locations. Sign in to view live complaint clusters, heatmaps, and upvote existing issues.
          </p>
        </div>
        {mapContent}
      </section>
    </PublicLayout>
  );
}
