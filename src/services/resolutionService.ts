import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { createNotificationSafe, notifyAdminsSafe } from './notificationService';
import type {
  Complaint,
  ResolutionReport,
  UserProfile,
  VerificationStatus,
} from '../types';

function mapResolutionReportDoc(
  id: string,
  data: Record<string, unknown>
): ResolutionReport {
  return {
    id,
    complaintDocId: String(data.complaintDocId ?? ''),
    complaintId: String(data.complaintId ?? ''),
    complaintOwnerId: String(data.complaintOwnerId ?? ''),
    staffId: String(data.staffId ?? ''),
    staffName: String(data.staffName ?? ''),
    staffDepartment: String(data.staffDepartment ?? ''),
    workDescription: String(data.workDescription ?? ''),
    completionImageDataUrl: String(data.completionImageDataUrl ?? ''),
    verificationStatus:
      (data.verificationStatus as VerificationStatus) ?? 'Pending Verification',
    verifiedBy: data.verifiedBy ? String(data.verifiedBy) : undefined,
    verifiedByName: data.verifiedByName ? String(data.verifiedByName) : undefined,
    verificationRemarks: data.verificationRemarks
      ? String(data.verificationRemarks)
      : undefined,
    submittedAt: (data.submittedAt as Timestamp | null) ?? null,
    verifiedAt: (data.verifiedAt as Timestamp | null) ?? null,
  };
}

export async function fetchResolutionReportsForComplaint(
  complaintDocId: string,
  user: UserProfile
): Promise<ResolutionReport[]> {
  const path = 'resolutionReports';
  try {
    let q;
    if (user.role === 'admin') {
      q = query(
        collection(db, path),
        where('complaintDocId', '==', complaintDocId),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
    } else if (user.role === 'maintenance') {
      q = query(
        collection(db, path),
        where('staffId', '==', user.uid),
        where('complaintDocId', '==', complaintDocId),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
    } else {
      q = query(
        collection(db, path),
        where('complaintOwnerId', '==', user.uid),
        where('complaintDocId', '==', complaintDocId),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
    }

    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapResolutionReportDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitResolutionReport(params: {
  complaint: Complaint;
  staff: UserProfile;
  workDescription: string;
  completionImageDataUrl: string;
}): Promise<string> {
  const { complaint, staff, workDescription, completionImageDataUrl } = params;
  const reportRef = doc(collection(db, 'resolutionReports'));
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));
  const now = serverTimestamp();
  const trimmedDesc = workDescription.trim();

  const batch = writeBatch(db);
  batch.set(reportRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    staffId: staff.uid,
    staffName: staff.fullName || staff.email,
    staffDepartment: staff.department || 'General Maintenance',
    workDescription: trimmedDesc,
    completionImageDataUrl,
    verificationStatus: 'Pending Verification',
    submittedAt: now,
  });

  batch.update(complaintRef, {
    status: 'Awaiting Verification',
    latestReportId: reportRef.id,
    staffRemarks: trimmedDesc.slice(0, 1000),
    updatedAt: now,
  });

  batch.update(summaryRef, {
    status: 'Awaiting Verification',
  });

  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: 'Awaiting Verification',
    updatedBy: staff.uid,
    updatedByName: staff.fullName || staff.email,
    updatedByRole: 'maintenance',
    assignedStaffId: staff.uid,
    remark: `Completion report submitted for verification: ${trimmedDesc.slice(0, 900)}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `resolutionReports/${reportRef.id}`);
  }

  // Non-blocking notifications
  void notifyAdminsSafe({
    senderId: staff.uid,
    senderName: staff.fullName || staff.email,
    type: 'report_submitted',
    title: `Completion report submitted: ${complaint.complaintId}`,
    message: `${staff.fullName || 'Maintenance staff'} marked ${complaint.title} as Awaiting Verification.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  void createNotificationSafe({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: staff.uid,
    senderName: staff.fullName || 'Maintenance Staff',
    type: 'status_changed',
    title: `Work awaiting verification: ${complaint.complaintId}`,
    message: `Maintenance staff finished work on "${complaint.title}" and submitted a completion report for admin verification.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  return reportRef.id;
}

export async function verifyResolutionReport(params: {
  report: ResolutionReport;
  complaint: Complaint;
  admin: UserProfile;
  decision: 'Approved' | 'Rejected';
  remarks: string;
}): Promise<void> {
  const { report, complaint, admin, decision, remarks } = params;
  const trimmedRemarks = remarks.trim();
  const nextStatus = decision === 'Approved' ? 'Resolved' : 'In Progress';
  const now = serverTimestamp();

  const reportRef = doc(db, 'resolutionReports', report.id);
  const complaintRef = doc(db, 'complaints', complaint.id);
  const summaryRef = doc(db, 'complaintSummaries', complaint.id);
  const historyRef = doc(collection(db, 'statusHistory'));

  const batch = writeBatch(db);
  batch.update(reportRef, {
    verificationStatus: decision,
    verifiedBy: admin.uid,
    verifiedByName: admin.fullName || admin.email,
    verificationRemarks: trimmedRemarks,
    verifiedAt: now,
  });

  batch.update(complaintRef, {
    status: nextStatus,
    adminRemarks:
      trimmedRemarks ||
      (decision === 'Approved'
        ? 'Completion report verified and approved.'
        : 'Completion report rejected; further work required.'),
    updatedAt: now,
  });

  batch.update(summaryRef, {
    status: nextStatus,
  });

  batch.set(historyRef, {
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
    complaintOwnerId: complaint.userId,
    previousStatus: complaint.status,
    newStatus: nextStatus,
    updatedBy: admin.uid,
    updatedByName: admin.fullName || admin.email,
    updatedByRole: 'admin',
    assignedStaffId: complaint.assignedStaffId ?? report.staffId,
    remark:
      decision === 'Approved'
        ? `Resolution verified & approved.${trimmedRemarks ? ` Remarks: ${trimmedRemarks}` : ''}`
        : `Resolution rejected and returned to In Progress.${trimmedRemarks ? ` Remarks: ${trimmedRemarks}` : ''}`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `resolutionReports/${report.id}`);
  }

  // Notify student
  void createNotificationSafe({
    recipientId: complaint.userId,
    recipientRole: 'student',
    senderId: admin.uid,
    senderName: admin.fullName || 'Campus Admin',
    type: decision === 'Approved' ? 'report_approved' : 'report_rejected',
    title:
      decision === 'Approved'
        ? `Complaint resolved: ${complaint.complaintId}`
        : `Work reopened for review: ${complaint.complaintId}`,
    message:
      decision === 'Approved'
        ? `Your complaint "${complaint.title}" has been verified and marked as Resolved.${trimmedRemarks ? ` Admin remarks: ${trimmedRemarks}` : ''}`
        : `Verification required follow-up on "${complaint.title}". Maintenance staff will address the remarks and resubmit.`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });

  // Notify maintenance staff
  void createNotificationSafe({
    recipientId: report.staffId,
    recipientRole: 'maintenance',
    senderId: admin.uid,
    senderName: admin.fullName || 'Campus Admin',
    type: decision === 'Approved' ? 'report_approved' : 'report_rejected',
    title:
      decision === 'Approved'
        ? `Completion approved: ${complaint.complaintId}`
        : `Completion rejected: ${complaint.complaintId}`,
    message:
      decision === 'Approved'
        ? `Admin verified and closed "${complaint.title}".`
        : `Admin rejected the report for "${complaint.title}" and returned it to In Progress.${trimmedRemarks ? ` Remarks: ${trimmedRemarks}` : ''}`,
    complaintDocId: complaint.id,
    complaintId: complaint.complaintId,
  });
}
