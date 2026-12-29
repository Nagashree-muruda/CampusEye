import type {
  Complaint,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  PriorityLabel,
} from '../types';
import { formatShortCategory } from '../utils/formatters';

export interface ChartDatum {
  name: string;
  count: number;
  fill?: string;
}

export interface TimeSeriesDatum {
  date: string;
  complaints: number;
}

export interface CampusAnalytics {
  total: number;
  byCategory: ChartDatum[];
  byStatus: ChartDatum[];
  bySeverity: ChartDatum[];
  overTime: TimeSeriesDatum[];
  priorityDistribution: ChartDatum[];
}

const CATEGORIES: ComplaintCategory[] = [
  'garbage',
  'pothole',
  'water_leakage',
  'damaged_equipment',
];

const STATUSES: { value: ComplaintStatus; fill: string }[] = [
  { value: 'Pending', fill: '#d97706' },
  { value: 'In Progress', fill: '#4338ca' },
  { value: 'Awaiting Verification', fill: '#0284c7' },
  { value: 'Resolved', fill: '#16a34a' },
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

export function computeCampusAnalytics(complaints: Complaint[]): CampusAnalytics {
  const categoryMap = new Map<ComplaintCategory, number>(
    CATEGORIES.map((c) => [c, 0])
  );
  const statusMap = new Map<ComplaintStatus, number>(
    STATUSES.map((s) => [s.value, 0])
  );
  const severityMap = new Map<ComplaintSeverity, number>(
    SEVERITIES.map((s) => [s.value, 0])
  );
  const priorityMap = new Map<PriorityLabel, number>(
    PRIORITIES.map((p) => [p.label, 0])
  );
  const dateMap = new Map<string, number>();

  for (const c of complaints) {
    categoryMap.set(c.category, (categoryMap.get(c.category) ?? 0) + 1);
    statusMap.set(c.status, (statusMap.get(c.status) ?? 0) + 1);
    severityMap.set(c.severity, (severityMap.get(c.severity) ?? 0) + 1);
    priorityMap.set(c.priorityLabel, (priorityMap.get(c.priorityLabel) ?? 0) + 1);

    if (c.createdAt && typeof c.createdAt.toDate === 'function') {
      const dt = c.createdAt.toDate();
      const isoDay = dt.toISOString().slice(0, 10);
      dateMap.set(isoDay, (dateMap.get(isoDay) ?? 0) + 1);
    }
  }

  const byCategory: ChartDatum[] = CATEGORIES.map((cat) => ({
    name: formatShortCategory(cat),
    count: categoryMap.get(cat) ?? 0,
  }));

  const byStatus: ChartDatum[] = STATUSES.map((s) => ({
    name: s.value,
    count: statusMap.get(s.value) ?? 0,
    fill: s.fill,
  }));

  const bySeverity: ChartDatum[] = SEVERITIES.map((s) => ({
    name: s.value,
    count: severityMap.get(s.value) ?? 0,
    fill: s.fill,
  }));

  const priorityDistribution: ChartDatum[] = PRIORITIES.map((p) => ({
    name: p.range,
    count: priorityMap.get(p.label) ?? 0,
    fill: p.fill,
  }));

  const overTime: TimeSeriesDatum[] = Array.from(dateMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([isoDay, count]) => {
      const parsed = new Date(`${isoDay}T00:00:00`);
      const label = new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
      }).format(parsed);
      return { date: label, complaints: count };
    });

  return {
    total: complaints.length,
    byCategory,
    byStatus,
    bySeverity,
    overTime,
    priorityDistribution,
  };
}
