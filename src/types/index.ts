import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'admin' | 'maintenance';

export type AccountStatus = 'active' | 'inactive';

export type MaintenanceDepartment =
  | 'Plumbing'
  | 'Electrical'
  | 'Civil / Road Maintenance'
  | 'Sanitation / Housekeeping'
  | 'General Maintenance';

export type ComplaintCategory =
  | 'garbage'
  | 'pothole'
  | 'water_leakage'
  | 'damaged_equipment';

export type AICategoryPrediction = ComplaintCategory | 'unknown';

export type ComplaintSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus =
  | 'Pending'
  | 'In Progress'
  | 'Awaiting Verification'
  | 'Resolved';

export type PriorityLabel = 'Low' | 'Medium' | 'High' | 'Critical';

export type VerificationStatus = 'Pending Verification' | 'Approved' | 'Rejected';

export type NotificationType =
  | 'complaint_submitted'
  | 'complaint_assigned'
  | 'assignment_changed'
  | 'work_started'
  | 'status_changed'
  | 'report_submitted'
  | 'report_approved'
  | 'report_rejected'
  | 'info_requested'
  | 'overdue_alert'
  | 'duplicate_upvoted';

export interface LocationCoords {
  lat: number;
  lng: number;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  studentId: string;
  role: UserRole;
  accountStatus?: AccountStatus;
  employeeId?: string;
  phone?: string;
  department?: MaintenanceDepartment;
  specialization?: string;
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
  docId?: string;
  similarity: number;
  status: ComplaintStatus;
  location: string;
  title: string;
  upvoteCount?: number;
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
  priorityOverrideReason?: string;
  status: ComplaintStatus;
  adminRemarks: string;
  staffRemarks?: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  assignedBy?: string;
  assignedAt?: Timestamp | null;
  acceptedAt?: Timestamp | null;
  latestReportId?: string;
  locationCoords?: LocationCoords | null;
  upvoteCount?: number;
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
  severity?: ComplaintSeverity;
  priorityScore?: number;
  locationCoords?: LocationCoords | null;
  upvoteCount?: number;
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
  updatedByRole?: UserRole;
  assignedStaffId?: string;
  remark: string;
  createdAt: Timestamp | null;
}

export interface ResolutionReport {
  id: string;
  complaintDocId: string;
  complaintId: string;
  complaintOwnerId: string;
  staffId: string;
  staffName: string;
  staffDepartment: string;
  workDescription: string;
  completionImageDataUrl: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedByName?: string;
  verificationRemarks?: string;
  submittedAt: Timestamp | null;
  verifiedAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  recipientRole: UserRole;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  message: string;
  complaintDocId?: string;
  complaintId?: string;
  isRead: boolean;
  createdAt: Timestamp | null;
}

export interface PriorityBreakdown {
  score: number;
  label: PriorityLabel;
  severityPoints: number;
  duplicatePoints: number;
  upvotePoints: number;
  similarReportCount: number;
  upvoteCount: number;
  explanation: string;
}

export interface StaffWorkloadMetrics {
  staffId: string;
  assignedTotal: number;
  pendingAccept: number;
  inProgress: number;
  awaitingVerification: number;
  resolved: number;
}

export const FIELD_LIMITS = {
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 120,
  EMAIL_MIN: 5,
  EMAIL_MAX: 180,
  STUDENT_ID_MIN: 2,
  STUDENT_ID_MAX: 40,
  EMPLOYEE_ID_MIN: 2,
  EMPLOYEE_ID_MAX: 40,
  PHONE_MAX: 24,
  SPECIALIZATION_MIN: 2,
  SPECIALIZATION_MAX: 120,
  TITLE_MIN: 5,
  TITLE_MAX: 140,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 2000,
  WORK_DESC_MIN: 10,
  WORK_DESC_MAX: 2000,
  LOCATION_MIN: 2,
  LOCATION_MAX: 120,
  REMARK_MAX: 1000,
  NOTIFICATION_TITLE_MAX: 140,
  NOTIFICATION_MESSAGE_MAX: 500,
  MAX_IMAGE_BYTES: 300 * 1024,
  TARGET_MIN_IMAGE_BYTES: 150 * 1024,
  TARGET_MAX_IMAGE_BYTES: 250 * 1024,
  MAX_DUPLICATE_MATCHES: 5,
  DEFAULT_DUPLICATE_THRESHOLD: 70,
  OVERDUE_HOURS: 48,
} as const;
