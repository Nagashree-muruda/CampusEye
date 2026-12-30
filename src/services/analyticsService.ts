import type {
  Complaint,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  PriorityLabel,
  UserProfile,
} from '../types';
import { FIELD_LIMITS } from '../types';
import { formatCategoryLabel, formatShortCategory } from '../utils/formatters';

export interface ChartDatum {
  name: string;
  key?: string;
  count: number;
  fill?: string;
}

export interface CategoryStatusDatum {
  category: ComplaintCategory;
  name: string;
  Pending: number;
  'In Progress': number;
  'Awaiting Verification': number;
  Resolved: number;
  total: number;
}

export interface LocationHotspotDatum {
  location: string;
  total: number;
  active: number;
  highCritical: number;
  resolved: number;
}

export interface StaffPerformanceDatum {
  staffId: string;
  name: string;
  department: string;
  Pending: number;
  'In Progress': number;
  'Awaiting Verification': number;
  Resolved: number;
  total: number;
}

export interface TimeSeriesDatum {
  isoDay: string;
  date: string;
  complaints: number;
  resolved: number;
}

export interface OperationalKPIs {
  total: number;
  resolved: number;
  active: number;
  resolutionRate: number;
  assignmentRate: number;
  overdueCount: number;
  avgPriorityScore: number;
  avgResolutionHours: number | null;
}

export interface CampusAnalytics {
  total: number;
  kpis: OperationalKPIs;
  byCategory: ChartDatum[];
  byCategoryStatus: CategoryStatusDatum[];
  byStatus: ChartDatum[];
  bySeverity: ChartDatum[];
  overTime: TimeSeriesDatum[];
  priorityDistribution: ChartDatum[];
  locationHotspots: LocationHotspotDatum[];
}

export type TimeRangeFilter = 'all' | '30d' | '7d';

const CATEGORIES: ComplaintCategory[] = [
  'garbage',
  'pothole',
  'water_leakage',
  'damaged_equipment',
];

export const STATUS_COLORS: Record<ComplaintStatus, string> = {
  Pending: '#d97706',
  'In Progress': '#4338ca',
  'Awaiting Verification': '#0284c7',
  Resolved: '#16a34a',
};

const STATUSES: { value: ComplaintStatus; fill: string }[] = [
  { value: 'Pending', fill: STATUS_COLORS.Pending },
  { value: 'In Progress', fill: STATUS_COLORS['In Progress'] },
  { value: 'Awaiting Verification', fill: STATUS_COLORS['Awaiting Verification'] },
  { value: 'Resolved', fill: STATUS_COLORS.Resolved },
];

const SEVERITIES: { value: ComplaintSeverity; fill: string }[] = [
  { value: 'Low', fill: '#64748b' },
  { value: 'Medium', fill: '#d97706' },
  { value: 'High', fill: '#ea580c' },
  { value: 'Critical', fill: '#dc2626' },
];

const PRIORITIES: { label: PriorityLabel; range: string; fill: string }[] = [
  { label: 'Low', range: 'Low (0–29)', fill: '#64748b' },
  { label: 'Medium', range: 'Medium (30–59)', fill: '#d97706' },
  { label: 'High', range: 'High (60–79)', fill: '#ea580c' },
  { label: 'Critical', range: 'Critical (80–100)', fill: '#dc2626' },
];

function toMillis(ts: Complaint['createdAt']): number | null {
  if (!ts || typeof ts.toDate !== 'function') return null;
  return ts.toDate().getTime();
}

export function filterComplaintsByTimeRange(
  complaints: Complaint[],
  range: TimeRangeFilter
): Complaint[] {
  if (range === 'all') return complaints;
  const days = range === '7d' ? 7 : 30;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return complaints.filter((c) => {
    const ms = toMillis(c.createdAt);
    return ms !== null && ms >= cutoff;
  });
}

export function computeCampusAnalytics(complaints: Complaint[]): CampusAnalytics {
  const categoryMap = new Map<ComplaintCategory, number>(CATEGORIES.map((c) => [c, 0]));
  const statusMap = new Map<ComplaintStatus, number>(STATUSES.map((s) => [s.value, 0]));
  const severityMap = new Map<ComplaintSeverity, number>(SEVERITIES.map((s) => [s.value, 0]));
  const priorityMap = new Map<PriorityLabel, number>(PRIORITIES.map((p) => [p.label, 0]));
  const catStatusMap = new Map<ComplaintCategory, CategoryStatusDatum>(
    CATEGORIES.map((cat) => [
      cat,
      {
        category: cat,
        name: formatShortCategory(cat),
        Pending: 0,
        'In Progress': 0,
        'Awaiting Verification': 0,
        Resolved: 0,
        total: 0,
      },
    ])
  );
  const locationMap = new Map<string, LocationHotspotDatum>();
  const dateMap = new Map<string, { complaints: number; resolved: number }>();

  let resolvedCount = 0;
  let assignedActiveCount = 0;
  let activeCount = 0;
  let overdueCount = 0;
  let prioritySum = 0;
  let resolutionDurationSumHours = 0;
  let resolutionDurationSamples = 0;
  const overdueCutoff = Date.now() - FIELD_LIMITS.OVERDUE_HOURS * 60 * 60 * 1000;

  for (const c of complaints) {
    categoryMap.set(c.category, (categoryMap.get(c.category) ?? 0) + 1);
    statusMap.set(c.status, (statusMap.get(c.status) ?? 0) + 1);
    severityMap.set(c.severity, (severityMap.get(c.severity) ?? 0) + 1);
    priorityMap.set(c.priorityLabel, (priorityMap.get(c.priorityLabel) ?? 0) + 1);
    prioritySum += c.priorityScore;

    const cs = catStatusMap.get(c.category);
    if (cs) {
      cs[c.status] += 1;
      cs.total += 1;
    }

    const locKey = c.location.trim() || 'Unspecified';
    const locEntry = locationMap.get(locKey) ?? {
      location: locKey,
      total: 0,
      active: 0,
      highCritical: 0,
      resolved: 0,
    };
    locEntry.total += 1;
    if (c.status === 'Resolved') {
      locEntry.resolved += 1;
      resolvedCount += 1;
    } else {
      locEntry.active += 1;
      activeCount += 1;
      if (c.assignedStaffId) assignedActiveCount += 1;
    }
    if (c.priorityLabel === 'High' || c.priorityLabel === 'Critical') {
      locEntry.highCritical += 1;
    }
    locationMap.set(locKey, locEntry);

    const createdMs = toMillis(c.createdAt);
    const updatedMs = toMillis(c.updatedAt);

    if (c.status === 'Pending' && createdMs !== null && createdMs < overdueCutoff) {
      overdueCount += 1;
    }

    if (
      c.status === 'Resolved' &&
      createdMs !== null &&
      updatedMs !== null &&
      updatedMs >= createdMs
    ) {
      resolutionDurationSumHours += (updatedMs - createdMs) / (1000 * 60 * 60);
      resolutionDurationSamples += 1;
    }

    if (createdMs !== null) {
      const isoDay = new Date(createdMs).toISOString().slice(0, 10);
      const dayEntry = dateMap.get(isoDay) ?? { complaints: 0, resolved: 0 };
      dayEntry.complaints += 1;
      if (c.status === 'Resolved') dayEntry.resolved += 1;
      dateMap.set(isoDay, dayEntry);
    }
  }

  const total = complaints.length;
  const kpis: OperationalKPIs = {
    total,
    resolved: resolvedCount,
    active: activeCount,
    resolutionRate: total > 0 ? Math.round((resolvedCount / total) * 100) : 0,
    assignmentRate:
      activeCount > 0 ? Math.round((assignedActiveCount / activeCount) * 100) : total > 0 ? 100 : 0,
    overdueCount,
    avgPriorityScore: total > 0 ? Math.round(prioritySum / total) : 0,
    avgResolutionHours:
      resolutionDurationSamples > 0
        ? Math.round((resolutionDurationSumHours / resolutionDurationSamples) * 10) / 10
        : null,
  };

  const byCategory: ChartDatum[] = CATEGORIES.map((cat) => ({
    key: cat,
    name: formatShortCategory(cat),
    count: categoryMap.get(cat) ?? 0,
    fill: '#4338ca',
  }));

  const byCategoryStatus: CategoryStatusDatum[] = CATEGORIES.map(
    (cat) => catStatusMap.get(cat)!
  );

  const byStatus: ChartDatum[] = STATUSES.map((s) => ({
    key: s.value,
    name: s.value,
    count: statusMap.get(s.value) ?? 0,
    fill: s.fill,
  }));

  const bySeverity: ChartDatum[] = SEVERITIES.map((s) => ({
    key: s.value,
    name: s.value,
    count: severityMap.get(s.value) ?? 0,
    fill: s.fill,
  }));

  const priorityDistribution: ChartDatum[] = PRIORITIES.map((p) => ({
    key: p.label,
    name: p.range,
    count: priorityMap.get(p.label) ?? 0,
    fill: p.fill,
  }));

  const overTime: TimeSeriesDatum[] = Array.from(dateMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([isoDay, vals]) => {
      const parsed = new Date(`${isoDay}T00:00:00`);
      const label = new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
      }).format(parsed);
      return { isoDay, date: label, complaints: vals.complaints, resolved: vals.resolved };
    });

  const locationHotspots = Array.from(locationMap.values())
    .sort((a, b) => b.total - a.total || b.active - a.active)
    .slice(0, 8);

  return {
    total,
    kpis,
    byCategory,
    byCategoryStatus,
    byStatus,
    bySeverity,
    overTime,
    priorityDistribution,
    locationHotspots,
  };
}

export function computeStaffPerformance(
  complaints: Complaint[],
  staffList: UserProfile[]
): StaffPerformanceDatum[] {
  const byId = new Map<string, StaffPerformanceDatum>();

  for (const s of staffList) {
    byId.set(s.uid, {
      staffId: s.uid,
      name: s.fullName || s.email,
      department: s.department || 'General Maintenance',
      Pending: 0,
      'In Progress': 0,
      'Awaiting Verification': 0,
      Resolved: 0,
      total: 0,
    });
  }

  for (const c of complaints) {
    if (!c.assignedStaffId) continue;
    let entry = byId.get(c.assignedStaffId);
    if (!entry) {
      entry = {
        staffId: c.assignedStaffId,
        name: c.assignedStaffName || 'Assigned Staff',
        department: 'Maintenance',
        Pending: 0,
        'In Progress': 0,
        'Awaiting Verification': 0,
        Resolved: 0,
        total: 0,
      };
      byId.set(c.assignedStaffId, entry);
    }
    entry[c.status] += 1;
    entry.total += 1;
  }

  return Array.from(byId.values()).sort((a, b) => b.total - a.total);
}

export function formatAvgDuration(hours: number | null): string {
  if (hours === null) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
}

function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  // Guard against spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function exportComplaintsToCsv(complaints: Complaint[], filenamePrefix = 'campuseye-complaints'): void {
  const headers = [
    'Complaint ID',
    'Title',
    'Category',
    'Location',
    'Severity',
    'Priority Score',
    'Priority Label',
    'Status',
    'Student Name',
    'Student ID',
    'Assigned Staff',
    'Record Type',
    'Submitted At',
    'Updated At',
  ];

  const rows = complaints.map((c) => [
    c.complaintId,
    c.title,
    formatCategoryLabel(c.category),
    c.location,
    c.severity,
    c.priorityScore,
    c.priorityLabel,
    c.status,
    c.studentName,
    c.studentId,
    c.assignedStaffName || 'Unassigned',
    c.isDemo ? 'Demo' : 'Student',
    c.createdAt && typeof c.createdAt.toDate === 'function'
      ? c.createdAt.toDate().toISOString()
      : '',
    c.updatedAt && typeof c.updatedAt.toDate === 'function'
      ? c.updatedAt.toDate().toISOString()
      : '',
  ]);

  const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${filenamePrefix}-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
