import type { Timestamp } from 'firebase/firestore';
import type {
  AICategoryPrediction,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  PriorityLabel,
} from '../types';

export const CATEGORY_OPTIONS: { value: ComplaintCategory; label: string; shortLabel: string; hint: string }[] = [
  {
    value: 'garbage',
    label: 'Garbage accumulation',
    shortLabel: 'Garbage',
    hint: 'Overflowing bins, uncollected waste piles, or campus littering',
  },
  {
    value: 'pothole',
    label: 'Road pothole',
    shortLabel: 'Road Pothole',
    hint: 'Broken asphalt, sunken walkways, or roadway surface hazards',
  },
  {
    value: 'water_leakage',
    label: 'Water leakage',
    shortLabel: 'Water Leakage',
    hint: 'Burst pipes, leaking taps, overflowing tanks, or corridor flooding',
  },
  {
    value: 'damaged_equipment',
    label: 'Damaged campus equipment',
    shortLabel: 'Equipment',
    hint: 'Broken benches, street lights, lab fixtures, doors, or electrical panels',
  },
];

export const SEVERITY_OPTIONS: { value: ComplaintSeverity; label: string; description: string }[] = [
  { value: 'Low', label: 'Low', description: 'Minor inconvenience, no immediate safety risk' },
  { value: 'Medium', label: 'Medium', description: 'Noticeable disruption to daily campus activity' },
  { value: 'High', label: 'High', description: 'Significant hazard or widespread facility disruption' },
  { value: 'Critical', label: 'Critical', description: 'Immediate safety risk or major utility failure' },
];

export const CAMPUS_LOCATION_PRESETS: string[] = [
  'Main Academic Block',
  'Central Library Courtyard',
  'Engineering Block B',
  'Student Hostel Complex',
  'Campus Cafeteria & Plaza',
  'Sports Ground & Parking Lot',
  'Main Entrance Gate Road',
  'Science & Lab Wing',
];

export function formatCategoryLabel(category: AICategoryPrediction | string): string {
  switch (category) {
    case 'garbage':
      return 'Garbage accumulation';
    case 'pothole':
      return 'Road pothole';
    case 'water_leakage':
      return 'Water leakage';
    case 'damaged_equipment':
      return 'Damaged campus equipment';
    case 'unknown':
      return 'Unknown / Unclear';
    default:
      return category;
  }
}

export function formatShortCategory(category: ComplaintCategory | string): string {
  const found = CATEGORY_OPTIONS.find((item) => item.value === category);
  return found ? found.shortLabel : formatCategoryLabel(category);
}

export function formatTimestamp(ts: Timestamp | Date | null | undefined): string {
  if (!ts) return 'Just now';
  const date = ts instanceof Date ? ts : typeof ts.toDate === 'function' ? ts.toDate() : null;
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(ts: Timestamp | Date | null | undefined): string {
  if (!ts) return '—';
  const date = ts instanceof Date ? ts : typeof ts.toDate === 'function' ? ts.toDate() : null;
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return `${kb.toFixed(1)} KB`;
}

export function getStatusAccent(status: ComplaintStatus): string {
  switch (status) {
    case 'Pending':
      return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'In Progress':
      return 'text-indigo-700 bg-indigo-50 border-indigo-200';
    case 'Resolved':
      return 'text-emerald-700 bg-emerald-50 border-emerald-200';
  }
}

export function getSeverityAccent(severity: ComplaintSeverity | PriorityLabel): string {
  switch (severity) {
    case 'Low':
      return 'text-slate-700 bg-slate-100 border-slate-200';
    case 'Medium':
      return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'High':
      return 'text-orange-700 bg-orange-50 border-orange-200';
    case 'Critical':
      return 'text-rose-700 bg-rose-50 border-rose-200';
  }
}
