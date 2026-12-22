import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'admin';

export type ComplaintCategory =
  | 'garbage'
  | 'pothole'
  | 'water_leakage'
  | 'damaged_equipment';

export type AICategoryPrediction = ComplaintCategory | 'unknown';

export type ComplaintSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus = 'Pending' | 'In Progress' | 'Resolved';

export type PriorityLabel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  studentId: string;
  role: UserRole;
  createdAt?: Timestamp | null;
}

export interface AISuggestion {
  predictedCategory: AICategoryPrediction;
  confidence: number | null;
  visualDescription: string;
  isRelevantCampusIssue: boolean;
  reasoning: string;
}

export interface DuplicateMatch {
  complaintId: string;
  similarity: number;
  status: ComplaintStatus;
  location: string;
  title: string;
}

export interface Complaint {
  id: string;
  complaintId: string;
  userId: string;
  studentName: string;
  studentId: string;
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  severity: ComplaintSeverity;
  imageDataUrl: string;
  aiSuggestion: AISuggestion | null;
  duplicateMatches: DuplicateMatch[];
  priorityScore: number;
  priorityLabel: PriorityLabel;
  status: ComplaintStatus;
  adminRemarks: string;
  isDemo: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ComplaintSummary {
  id: string;
  complaintId: string;
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  isDemo: boolean;
  createdAt: Timestamp | null;
}

export interface StatusHistoryEntry {
  id: string;
  complaintDocId: string;
  complaintId: string;
  complaintOwnerId: string;
  previousStatus: ComplaintStatus;
  newStatus: ComplaintStatus;
  updatedBy: string;
  updatedByName: string;
  remark: string;
  createdAt: Timestamp | null;
}

export interface PriorityBreakdown {
  score: number;
  label: PriorityLabel;
  severityPoints: number;
  duplicatePoints: number;
  similarReportCount: number;
  explanation: string;
}

export const FIELD_LIMITS = {
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 120,
  EMAIL_MIN: 5,
  EMAIL_MAX: 180,
  STUDENT_ID_MIN: 2,
  STUDENT_ID_MAX: 40,
  TITLE_MIN: 5,
  TITLE_MAX: 140,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 2000,
  LOCATION_MIN: 2,
  LOCATION_MAX: 120,
  REMARK_MAX: 1000,
  MAX_IMAGE_BYTES: 300 * 1024,
  TARGET_MIN_IMAGE_BYTES: 150 * 1024,
  TARGET_MAX_IMAGE_BYTES: 250 * 1024,
  MAX_DUPLICATE_MATCHES: 5,
  DEFAULT_DUPLICATE_THRESHOLD: 70,
} as const;
