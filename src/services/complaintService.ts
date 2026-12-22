import {
  collection,
  doc,
  getDoc,
  getDocs,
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
import type {
  AISuggestion,
  Complaint,
  ComplaintCategory,
  ComplaintSeverity,
  ComplaintStatus,
  ComplaintSummary,
  DuplicateMatch,
  StatusHistoryEntry,
  UserProfile,
} from '../types';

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
    status: (data.status as ComplaintStatus) ?? 'Pending',
    adminRemarks: String(data.adminRemarks ?? ''),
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
        status: 'Pending',
        isDemo: false,
        createdAt: now,
      });

      return generatedId;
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
  ownerUid: string,
  isAdmin: boolean
): Promise<StatusHistoryEntry[]> {
  const path = 'statusHistory';
  try {
    const q = isAdmin
      ? query(
          collection(db, path),
          where('complaintDocId', '==', complaintDocId),
          orderBy('createdAt', 'desc'),
          limit(30)
        )
      : query(
          collection(db, path),
          where('complaintOwnerId', '==', ownerUid),
          where('complaintDocId', '==', complaintDocId),
          orderBy('createdAt', 'desc'),
          limit(30)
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
        remark: String(data.remark ?? ''),
        createdAt: (data.createdAt as Timestamp | null) ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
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
    remark: trimmedRemark,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.id}`);
  }
}

const DEMO_SEED_TEMPLATES: Array<{
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
  severity: ComplaintSeverity;
}> = [
  {
    title: 'Overflowing waste bins behind Engineering Block B',
    description:
      'Three large garbage bins near the Engineering Block B rear staircase have been overflowing since yesterday afternoon, attracting stray dogs and blocking the pedestrian path.',
    location: 'Engineering Block B',
    category: 'garbage',
    severity: 'High',
  },
  {
    title: 'Deep road pothole near Main Entrance Gate',
    description:
      'A wide asphalt crater approximately 40 cm across has formed on the main incoming lane near the security gate, creating a hazard for two-wheelers and campus shuttle buses.',
    location: 'Main Entrance Gate Road',
    category: 'pothole',
    severity: 'Critical',
  },
  {
    title: 'Continuous water pipe leak in Hostel Complex corridor',
    description:
      'The drinking water supply joint on the ground floor corridor of Student Hostel Complex is leaking steadily, leaving standing water along the walkway.',
    location: 'Student Hostel Complex',
    category: 'water_leakage',
    severity: 'Medium',
  },
  {
    title: 'Broken outdoor seating bench at Library Courtyard',
    description:
      'One of the metal and wood benches facing the Central Library Courtyard has a snapped support bracket and loose bolts.',
    location: 'Central Library Courtyard',
    category: 'damaged_equipment',
    severity: 'Low',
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
