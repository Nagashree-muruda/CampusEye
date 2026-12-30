import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { calculatePriorityScore } from './priorityService';
import { createNotificationSafe, notifyAdminsSafe } from './notificationService';
import { getPriorityLabelForScore } from '../utils/formatters';
import { CAMPUS_LOCATIONS } from '../utils/campusConfig';
import type {
  AISuggestion,
  Complaint,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  ComplaintSummary,
  DuplicateMatch,
  LocationCoords,
  StatusHistoryEntry,
  UserProfile,
  UserRole,
} from '../types';

function parseCoords(raw: unknown): LocationCoords | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  if (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  ) {
    return { lat, lng };
  }
  return null;
}

function mapComplaintDoc(id: string, data: Record<string, unknown>): Complaint {
  return {
    id,
    complaintId: String(data.complaintId ?? ''),
    userId: String(data.userId ?? ''),
    studentName: String(data.studentName ?? ''),
    studentId: String(data.studentId ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    location: String(data.location ?? ''),
    category: data.category as ComplaintCategory,
    severity: data.severity as ComplaintSeverity,
    imageDataUrl: String(data.imageDataUrl ?? ''),
    aiSuggestion: (data.aiSuggestion as AISuggestion | null | undefined) ?? null,
    duplicateMatches: Array.isArray(data.duplicateMatches)
      ? (data.duplicateMatches as DuplicateMatch[])
      : [],
    priorityScore: Number(data.priorityScore ?? 0),
    priorityLabel: (data.priorityLabel as Complaint['priorityLabel']) ?? 'Low',
    priorityOverrideReason: data.priorityOverrideReason
      ? String(data.priorityOverrideReason)
      : undefined,
    status: (data.status as ComplaintStatus) ?? 'Pending',
    adminRemarks: String(data.adminRemarks ?? ''),
    staffRemarks: data.staffRemarks ? String(data.staffRemarks) : undefined,
    assignedStaffId: data.assignedStaffId ? String(data.assignedStaffId) : '',
    assignedStaffName: data.assignedStaffName ? String(data.assignedStaffName) : '',
    assignedBy: data.assignedBy ? String(data.assignedBy) : '',
    assignedAt: (data.assignedAt as Timestamp | null) ?? null,
    acceptedAt: (data.acceptedAt as Timestamp | null) ?? null,
    latestReportId: data.latestReportId ? String(data.latestReportId) : '',
    locationCoords: parseCoords(data.locationCoords),
    upvoteCount: Number(data.upvoteCount ?? 0),
    isDemo: Boolean(data.isDemo),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

export async function fetchComplaintSummaries(maxItems = 100): Promise<ComplaintSummary[]> {
  const path = 'complaintSummaries';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        complaintId: String(data.complaintId ?? ''),
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        location: String(data.location ?? ''),
        category: data.category as ComplaintCategory,
        severity: data.severity ? (data.severity as ComplaintSeverity) : undefined,
        priorityScore:
          typeof data.priorityScore === 'number' ? Number(data.priorityScore) : undefined,
        locationCoords: parseCoords(data.locationCoords),
        upvoteCount: Number(data.upvoteCount ?? 0),
        status: (data.status as ComplaintStatus) ?? 'Pending',
        isDemo: Boolean(data.isDemo),
        createdAt: (data.createdAt as Timestamp | null) ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SubmitComplaintInput {
  user: UserProfile;
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  severity: ComplaintSeverity;
  imageDataUrl: string;
  aiSuggestion: AISuggestion | null;
  duplicateMatches: DuplicateMatch[];
  locationCoords?: LocationCoords | null;
}

export async function submitComplaint(input: SubmitComplaintInput): Promise<{
  docId: string;
  complaintId: string;
}> {
  const priority = calculatePriorityScore(input.severity, input.duplicateMatches.length);
  const complaintRef = doc(collection(db, 'complaints'));
  const summaryRef = doc(db, 'complaintSummaries', complaintRef.id);
  const counterRef = doc(db, 'counters', 'complaints');
  const currentYear = new Date().getFullYear();

  try {
    const complaintId = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const nextCount = counterSnap.exists()
        ? Number(counterSnap.data().count ?? 0) + 1
        : 1;

      const generatedId = `CE-${currentYear}-${String(nextCount).padStart(4, '0')}`;
      const now = serverTimestamp();

      if (counterSnap.exists()) {
        tx.update(counterRef, { count: nextCount, updatedAt: now });
      } else {
        tx.set(counterRef, { count: nextCount, updatedAt: now });
      }

      tx.set(complaintRef, {
        complaintId: generatedId,
        userId: input.user.uid,
        studentName: input.user.fullName,
        studentId: input.user.studentId,
        title: input.title.trim(),
        description: input.description.trim(),
        location: input.location.trim(),
        category: input.category,
        severity: input.severity,
        imageDataUrl: input.imageDataUrl,
        aiSuggestion: input.aiSuggestion,
        duplicateMatches: input.duplicateMatches.slice(0, 5),
        priorityScore: priority.score,
        priorityLabel: priority.label,
        status: 'Pending',
        adminRemarks: '',
        ...(input.locationCoords ? { locationCoords: input.locationCoords } : {}),
        upvoteCount: 0,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      });

      tx.set(summaryRef, {
        complaintId: generatedId,
        title: input.title.trim(),
        description: input.description.trim(),
        location: input.location.trim(),
        category: input.category,
        severity: input.severity,
        priorityScore: priority.score,
        ...(input.locationCoords ? { locationCoords: input.locationCoords } : {}),
        upvoteCount: 0,
        status: 'Pending',
        isDemo: false,
        createdAt: now,
      });

      return generatedId;
    });

    // Notify admins non-blockingly
    void notifyAdminsSafe({
      senderId: input.user.uid,
      senderName: input.user.fullName || input.user.email,
      type: 'complaint_submitted',
      title: `New complaint: ${complaintId}`,
      message: `${input.user.fullName} reported "${input.title.trim()}" at ${input.location.trim()} (${priority.label} priority).`,
      complaintDocId: complaintRef.id,
      complaintId,
    });

    return { docId: complaintRef.id, complaintId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaintRef.id}`);
  }
}

export async function fetchStudentComplaints(uid: string): Promise<Complaint[]> {
  const path = 'complaints';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapComplaintDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStaffComplaints(staffUid: string): Promise<Complaint[]> {
  const path = 'complaints';
  try {
    const q = query(
      collection(db, path),
      where('assignedStaffId', '==', staffUid),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapComplaintDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllComplaints(maxItems = 250): Promise<Complaint[]> {
  const path = 'complaints';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapComplaintDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchComplaintByDocId(docId: string): Promise<Complaint | null> {
  const path = `complaints/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'complaints', docId));
    if (!snap.exists()) return null;
    return mapComplaintDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function findComplaintByHumanId(
  complaintId: string,
  user: UserProfile
): Promise<Complaint | null> {
  const normalized = complaintId.trim().toUpperCase();
  const path = 'complaints';
  try {
    const q =
      user.role === 'admin'
        ? query(collection(db, path), where('complaintId', '==', normalized), limit(1))
        : user.role === 'maintenance'
          ? query(
              collection(db, path),
              where('assignedStaffId', '==', user.uid),
              where('complaintId', '==', normalized),
              limit(1)
            )
          : query(
              collection(db, path),
              where('userId', '==', user.uid),
              where('complaintId', '==', normalized),
              limit(1)
            );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const first = snap.docs[0];
    return mapComplaintDoc(first.id, first.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStatusHistory(
  complaintDocId: string,
  userUid: string,
  roleOrIsAdmin: UserRole | boolean
): Promise<StatusHistoryEntry[]> {
  const path = 'statusHistory';
  const role: UserRole =
    typeof roleOrIsAdmin === 'boolean'
      ? roleOrIsAdmin
        ? 'admin'
        : 'student'
      : roleOrIsAdmin;

  try {
    const q =
      role === 'admin'
        ? query(
            collection(db, path),
            where('complaintDocId', '==', complaintDocId),
            orderBy('createdAt', 'desc'),
            limit(40)
          )
        : role === 'maintenance'
          ? query(
              collection(db, path),
              where('assignedStaffId', '==', userUid),
              where('complaintDocId', '==', complaintDocId),
              orderBy('createdAt', 'desc'),
              limit(40)
            )
          : query(
              collection(db, path),
              where('complaintOwnerId', '==', userUid),
              where('complaintDocId', '==', complaintDocId),
              orderBy('createdAt', 'desc'),
              limit(40)
            );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        complaintDocId: String(data.complaintDocId ?? ''),
        complaintId: String(data.complaintId ?? ''),
        complaintOwnerId: String(data.complaintOwnerId ?? ''),
        previousStatus: (data.previousStatus as ComplaintStatus) ?? 'Pending',
        newStatus: (data.newStatus as ComplaintStatus) ?? 'Pending',
        updatedBy: String(data.updatedBy ?? ''),
        updatedByName: String(data.updatedByName ?? ''),
        updatedByRole: data.updatedByRole ? (data.updatedByRole as UserRole) : undefined,
        assignedStaffId: data.assignedStaffId ? String(data.assignedStaffId) : '',
        remark: String(data.remark ?? ''),
        createdAt: (data.createdAt as Timestamp | null) ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function assignStaffToComplaint(params: {
  complaint: Complaint;
  staff: UserProfile;
  admin: UserProfile;
  remark?: string;
}): Promise<void> {
  const { complaint, staff, admin, remark } = params;
  const previousStaffId = complaint.assignedStaffId || '';
  const isReassign = Boolean(previousStaffId && previousStaffId !== staff.uid);
  const complaintRef = doc(db, 'complaints', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const now = serverTimestamp();

  const note =
    remark?.trim() ||
    (isReassign
      ? `Reassigned from ${complaint.assignedStaffName || 'previous staff'} to ${staff.fullName} (${staff.department || 'General Maintenance'}).`
      : `Assigned to ${staff.fullName} (${staff.department || 'General Maintenance'}).`);

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    assignedStaffId: staff.uid,
    assignedStaffName: staff.fullName || staff.email,
    assignedBy: admin.uid,
    assignedAt: now,
    updatedAt: now,
  });

  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: complaint.status,
    updatedBy: admin.uid,
    updatedByName: admin.fullName || admin.email,
    updatedByRole: 'admin',
    assignedStaffId: staff.uid,
    remark: note.slice(0, 1000),
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.id}`);
  }

  // Notify newly assigned maintenance staff
  void createNotificationSafe({
    recipientId: staff.uid,
    recipientRole: 'maintenance',
    senderId: admin.uid,
    senderName: admin.fullName || 'Campus Admin',
    type: isReassign ? 'assignment_changed' : 'complaint_assigned',
    title: isReassign
      ? `Reassigned: ${complaint.complaintId}`
      : `New assignment: ${complaint.complaintId}`,
    message: `You were assigned "${complaint.title}" at ${complaint.location} (${complaint.priorityLabel} priority).`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  // Notify previous staff if reassigned
  if (isReassign) {
    void createNotificationSafe({
      recipientId: previousStaffId,
      recipientRole: 'maintenance',
      senderId: admin.uid,
      senderName: admin.fullName || 'Campus Admin',
      type: 'assignment_changed',
      title: `Assignment transferred: ${complaint.complaintId}`,
      message: `"${complaint.title}" has been reassigned to another maintenance staff member.`,
      complaintDocId: complaint.id,
      complaintId: complaint.complaintId,
    });
  }

  // Notify student
  void createNotificationSafe({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: admin.uid,
    senderName: admin.fullName || 'Campus Admin',
    type: 'complaint_assigned',
    title: `Staff assigned: ${complaint.complaintId}`,
    message: `${staff.fullName} (${staff.department || 'Maintenance'}) has been assigned to resolve "${complaint.title}".`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

export async function updateComplaintPriority(params: {
  complaint: Complaint;
  newScore: number;
  reason: string;
  admin: UserProfile;
}): Promise<void> {
  const { complaint, newScore, reason, admin } = params;
  const clampedScore = Math.max(0, Math.min(100, Math.round(newScore)));
  const newLabel = getPriorityLabelForScore(clampedScore);
  const trimmedReason = reason.trim();
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    priorityScore: clampedScore,
    priorityLabel: newLabel,
    priorityOverrideReason: trimmedReason,
    updatedAt: now,
  });
  batch.update(summaryRef, {
    priorityScore: clampedScore,
  });

  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: complaint.status,
    updatedBy: admin.uid,
    updatedByName: admin.fullName || admin.email,
    updatedByRole: 'admin',
    assignedStaffId: complaint.assignedStaffId || '',
    remark: `Priority adjusted from ${complaint.priorityLabel} (${complaint.priorityScore}) to ${newLabel} (${clampedScore}). Reason: ${trimmedReason}`.slice(
      0,
      1000
    ),
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.id}`);
  }
}

export async function acceptStaffAssignment(
  complaint: Complaint,
  staff: UserProfile
): Promise<void> {
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    status: 'In Progress',
    acceptedAt: now,
    staffRemarks: 'Assignment accepted and work scheduled.',
    updatedAt: now,
  });
  batch.update(summaryRef, {
    status: 'In Progress',
  });
  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: 'In Progress',
    updatedBy: staff.uid,
    updatedByName: staff.fullName || staff.email,
    updatedByRole: 'maintenance',
    assignedStaffId: staff.uid,
    remark: `Assignment accepted by ${staff.fullName} (${staff.department || 'Maintenance'}). Work started.`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.id}`);
  }

  void createNotificationSafe({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: staff.uid,
    senderName: staff.fullName || 'Maintenance Staff',
    type: 'work_started',
    title: `Work started: ${complaint.complaintId}`,
    message: `${staff.fullName} accepted your complaint "${complaint.title}" and started work.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

export async function updateStaffProgressRemark(params: {
  complaint: Complaint;
  staff: UserProfile;
  remark: string;
}): Promise<void> {
  const { complaint, staff, remark } = params;
  const trimmedRemark = remark.trim();
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const now = serverTimestamp();
  const nextStatus: ComplaintStatus =
    complaint.status === 'Pending' ? 'In Progress' : complaint.status;

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    status: nextStatus,
    staffRemarks: trimmedRemark.slice(0, 1000),
    updatedAt: now,
  });
  if (nextStatus !== complaint.status) {
    batch.update(summaryRef, { status: nextStatus });
  }
  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: nextStatus,
    updatedBy: staff.uid,
    updatedByName: staff.fullName || staff.email,
    updatedByRole: 'maintenance',
    assignedStaffId: staff.uid,
    remark: trimmedRemark.slice(0, 1000),
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.id}`);
  }

  void createNotificationSafe({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: staff.uid,
    senderName: staff.fullName || 'Maintenance Staff',
    type: 'status_changed',
    title: `Progress update: ${complaint.complaintId}`,
    message: `${staff.fullName}: ${trimmedRemark.slice(0, 300)}`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

export async function requestAdditionalInfo(params: {
  complaint: Complaint;
  admin: UserProfile;
  message: string;
}): Promise<void> {
  const { complaint, admin, message } = params;
  const trimmed = message.trim();
  const complaintRef = doc(db, 'complaints', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    adminRemarks: `Info requested: ${trimmed}`.slice(0, 1000),
    updatedAt: now,
  });
  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: complaint.status,
    updatedBy: admin.uid,
    updatedByName: admin.fullName || admin.email,
    updatedByRole: 'admin',
    assignedStaffId: complaint.assignedStaffId || '',
    remark: `Additional information requested from student: ${trimmed}`.slice(0, 1000),
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.id}`);
  }

  void createNotificationSafe({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: admin.uid,
    senderName: admin.fullName || 'Campus Admin',
    type: 'info_requested',
    title: `More information requested: ${complaint.complaintId}`,
    message: trimmed.slice(0, 450),
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

export async function updateComplaintStatus(params: {
  complaint: Complaint;
  newStatus: ComplaintStatus;
  remark: string;
  admin: UserProfile;
}): Promise<void> {
  const { complaint, newStatus, remark, admin } = params;
  const trimmedRemark = remark.trim();
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(complaintRef, {
    status: newStatus,
    adminRemarks: trimmedRemark,
    updatedAt: now,
  });
  batch.update(summaryRef, {
    status: newStatus,
  });
  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus,
    updatedBy: admin.uid,
    updatedByName: admin.fullName || admin.email,
    updatedByRole: 'admin',
    assignedStaffId: complaint.assignedStaffId || '',
    remark: trimmedRemark,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.id}`);
  }

  void createNotificationSafe({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: admin.uid,
    senderName: admin.fullName || 'Campus Admin',
    type: 'status_changed',
    title: `Status updated: ${complaint.complaintId}`,
    message: `Your complaint "${complaint.title}" is now ${newStatus}.${trimmedRemark ? ` Remarks: ${trimmedRemark}` : ''}`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}

const DEMO_SEED_TEMPLATES: Array<{
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  severity: ComplaintSeverity;
  locationCoords: LocationCoords;
}> = [
  {
    title: 'Overflowing waste bins near Campus Canteen Plaza',
    description:
      'Three large garbage bins outside the Campus Canteen dining area have been overflowing since yesterday afternoon, attracting stray animals and blocking the walkway.',
    location: CAMPUS_LOCATIONS[6]?.name ?? 'Campus Canteen & Plaza',
    category: 'garbage',
    severity: 'High',
    locationCoords: { lat: 17.3293, lng: 76.8518 },
  },
  {
    title: 'Deep road pothole near Main Entrance Gate (Ring Rd)',
    description:
      'A wide asphalt crater approximately 40 cm across has formed on the incoming lane beside the security gate on Kusnoor Road / Ring Rd, creating a hazard for two-wheelers.',
    location: CAMPUS_LOCATIONS[8]?.name ?? 'Main Entrance Gate (Ring Rd / Kusnoor Rd)',
    category: 'pothole',
    severity: 'Critical',
    locationCoords: { lat: 17.3289, lng: 76.8511 },
  },
  {
    title: 'Continuous water pipe leak in Student Hostel corridor',
    description:
      'The drinking water supply joint on the ground floor corridor of Student Hostel Complex is leaking steadily, leaving standing water along the walkway.',
    location: CAMPUS_LOCATIONS[5]?.name ?? 'Student Hostel Complex',
    category: 'water_leakage',
    severity: 'Medium',
    locationCoords: { lat: 17.3311, lng: 76.8526 },
  },
  {
    title: 'Broken reading desk lamp at Central Library Hall',
    description:
      'Two LED tube lights and one desk outlet near the back row of the Central Library Reading Hall are flickering and non-functional.',
    location: CAMPUS_LOCATIONS[2]?.name ?? 'Central Library & Reading Hall',
    category: 'damaged_equipment',
    severity: 'Low',
    locationCoords: { lat: 17.3301, lng: 76.8524 },
  },
];

export async function seedDemoComplaints(admin: UserProfile): Promise<number> {
  const counterRef = doc(db, 'counters', 'complaints');
  const currentYear = new Date().getFullYear();

  try {
    const createdCount = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      let nextCount = counterSnap.exists() ? Number(counterSnap.data().count ?? 0) : 0;
      const now = serverTimestamp();

      for (const template of DEMO_SEED_TEMPLATES) {
        nextCount += 1;
        const generatedId = `CE-${currentYear}-${String(nextCount).padStart(4, '0')}`;
        const complaintRef = doc(collection(db, 'complaints'));
        const summaryRef = doc(db, 'complaintSummaries', complaintRef.id);
        const priority = calculatePriorityScore(template.severity, 0);

        tx.set(complaintRef, {
          complaintId: generatedId,
          userId: admin.uid,
          studentName: `${admin.fullName || 'Campus Admin'} (Demo)`,
          studentId: 'DEMO-SEED',
          title: template.title,
          description: template.description,
          location: template.location,
          category: template.category,
          severity: template.severity,
          imageDataUrl: '',
          aiSuggestion: null,
          duplicateMatches: [],
          priorityScore: priority.score,
          priorityLabel: priority.label,
          status: 'Pending',
          adminRemarks: '',
          locationCoords: template.locationCoords,
          upvoteCount: 0,
          isDemo: true,
          createdAt: now,
          updatedAt: now,
        });

        tx.set(summaryRef, {
          complaintId: generatedId,
          title: template.title,
          description: template.description,
          location: template.location,
          category: template.category,
          severity: template.severity,
          priorityScore: priority.score,
          locationCoords: template.locationCoords,
          upvoteCount: 0,
          status: 'Pending',
          isDemo: true,
          createdAt: now,
        });
      }

      if (counterSnap.exists()) {
        tx.update(counterRef, { count: nextCount, updatedAt: now });
      } else {
        tx.set(counterRef, { count: nextCount, updatedAt: now });
      }

      return DEMO_SEED_TEMPLATES.length;
    });

    return createdCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'complaints');
  }
}

export async function clearDemoComplaints(): Promise<number> {
  const path = 'complaints';
  try {
    const q = query(collection(db, path), where('isDemo', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return 0;

    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
      batch.delete(doc(db, 'complaintSummaries', d.id));
    }
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserUpvotedDocIds(
  docIds: string[],
  userUid: string
): Promise<Set<string>> {
  const upvoted = new Set<string>();
  const uniqueIds = Array.from(new Set(docIds.filter(Boolean))).slice(0, 20);
  await Promise.all(
    uniqueIds.map(async (docId) => {
      try {
        const snap = await getDoc(doc(db, 'complaintSummaries', docId, 'upvotes', userUid));
        if (snap.exists()) upvoted.add(docId);
      } catch {
        // Ignore individual lookup errors gracefully
      }
    })
  );
  return upvoted;
}

/**
 * Atomically records a "Me Too" upvote on an existing complaint summary,
 * increments upvoteCount, and boosts its priorityScore by +5 (capped at 100).
 * Enforced server-side by Firestore Security Rules so each user can vote once.
 */
export async function upvoteExistingComplaint(params: {
  summaryDocId: string;
  complaintId: string;
  user: UserProfile;
}): Promise<{ newUpvoteCount: number; newPriorityScore: number | null }> {
  const { summaryDocId, complaintId, user } = params;
  const summaryRef = doc(db, 'complaintSummaries', summaryDocId);
  const complaintRef = doc(db, 'complaints', summaryDocId);
  const upvoteRef = doc(db, 'complaintSummaries', summaryDocId, 'upvotes', user.uid);

  try {
    const [existingVote, summarySnap] = await Promise.all([
      getDoc(upvoteRef),
      getDoc(summaryRef),
    ]);

    if (existingVote.exists()) {
      throw new Error('You have already upvoted this complaint.');
    }
    if (!summarySnap.exists()) {
      throw new Error('Existing complaint summary could not be found.');
    }

    const summaryData = summarySnap.data();
    if (summaryData.status === 'Resolved') {
      throw new Error('Resolved complaints cannot receive new upvotes.');
    }

    const currentVotes = Number(summaryData.upvoteCount ?? 0);
    const nextVotes = currentVotes + 1;
    const hasScore = typeof summaryData.priorityScore === 'number';
    const currentScore = hasScore ? Number(summaryData.priorityScore) : null;
    const nextScore = currentScore !== null ? Math.min(100, currentScore + 5) : null;
    const nextLabel = nextScore !== null ? getPriorityLabelForScore(nextScore) : null;

    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(upvoteRef, {
      userId: user.uid,
      complaintDocId: summaryDocId,
      complaintId: String(summaryData.complaintId ?? complaintId),
      createdAt: now,
    });

    if (nextScore !== null && nextLabel !== null) {
      batch.update(summaryRef, {
        upvoteCount: nextVotes,
        priorityScore: nextScore,
      });
      batch.update(complaintRef, {
        upvoteCount: increment(1),
        priorityScore: nextScore,
        priorityLabel: nextLabel,
        updatedAt: now,
      });
    } else {
      batch.update(summaryRef, {
        upvoteCount: nextVotes,
      });
      batch.update(complaintRef, {
        upvoteCount: increment(1),
        updatedAt: now,
      });
    }

    await batch.commit();

    void notifyAdminsSafe({
      senderId: user.uid,
      senderName: user.fullName || user.email,
      type: 'duplicate_upvoted',
      title: `Priority boosted ("Me Too"): ${String(summaryData.complaintId ?? complaintId)}`,
      message: `${user.fullName} confirmed the same issue "${String(summaryData.title ?? '')}" at ${String(summaryData.location ?? '')}. Total upvotes: ${nextVotes}${nextScore !== null ? ` (priority now ${nextScore}/100)` : ''}.`,
      complaintDocId: summaryDocId,
      complaintId: String(summaryData.complaintId ?? complaintId),
    });

    return {
      newUpvoteCount: nextVotes,
      newPriorityScore: nextScore,
    };
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('already upvoted') ||
      error.message.includes('Resolved complaints') ||
      error.message.includes('could not be found')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `complaintSummaries/${summaryDocId}/upvotes/${user.uid}`);
  }
}
