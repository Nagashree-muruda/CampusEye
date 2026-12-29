import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  FIELD_LIMITS,
  type AppNotification,
  type Complaint,
  type NotificationType,
  type UserProfile,
  type UserRole,
} from '../types';

export interface CreateNotificationInput {
  recipientId: string;
  recipientRole: UserRole;
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  message: string;
  complaintDocId?: string;
  complaintId?: string;
}

function mapNotificationDoc(id: string, data: Record<string, unknown>): AppNotification {
  return {
    id,
    recipientId: String(data.recipientId ?? ''),
    recipientRole: (data.recipientRole as UserRole) ?? 'student',
    senderId: String(data.senderId ?? ''),
    senderName: String(data.senderName ?? ''),
    type: (data.type as NotificationType) ?? 'status_changed',
    title: String(data.title ?? ''),
    message: String(data.message ?? ''),
    complaintDocId: data.complaintDocId ? String(data.complaintDocId) : undefined,
    complaintId: data.complaintId ? String(data.complaintId) : undefined,
    isRead: Boolean(data.isRead),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
  };
}

export async function createNotificationSafe(
  input: CreateNotificationInput
): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientId: input.recipientId,
      recipientRole: input.recipientRole,
      senderId: input.senderId,
      senderName: input.senderName.slice(0, 120),
      type: input.type,
      title: input.title.slice(0, FIELD_LIMITS.NOTIFICATION_TITLE_MAX),
      message: input.message.slice(0, FIELD_LIMITS.NOTIFICATION_MESSAGE_MAX),
      complaintDocId: input.complaintDocId ?? '',
      complaintId: input.complaintId ?? '',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking: notification delivery must not roll back core workflow mutations.
    console.warn('Notification creation skipped:', err);
  }
}

export async function notifyAdminsSafe(params: {
  senderId: string;
  senderName: string;
  type: NotificationType;
  title: string;
  message: string;
  complaintDocId?: string;
  complaintId?: string;
}): Promise<void> {
  return createNotificationSafe({
    recipientId: 'role:admin',
    recipientRole: 'admin',
    senderId: params.senderId,
    senderName: params.senderName,
    type: params.type,
    title: params.title,
    message: params.message,
    complaintDocId: params.complaintDocId,
    complaintId: params.complaintId,
  });
}

export async function fetchMyNotifications(
  user: UserProfile,
  maxItems = 40
): Promise<AppNotification[]> {
  const path = 'notifications';
  try {
    if (user.role === 'admin') {
      const q = query(
        collection(db, path),
        where('recipientRole', '==', 'admin'),
        orderBy('createdAt', 'desc'),
        limit(maxItems)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) =>
        mapNotificationDoc(d.id, d.data() as Record<string, unknown>)
      );
    }

    const q = query(
      collection(db, path),
      where('recipientId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapNotificationDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of ids.slice(0, 50)) {
      batch.update(doc(db, 'notifications', id), { isRead: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export function getOverduePendingComplaints(
  complaints: Complaint[],
  hoursThreshold = FIELD_LIMITS.OVERDUE_HOURS
): Complaint[] {
  const cutoffMs = Date.now() - hoursThreshold * 60 * 60 * 1000;
  return complaints.filter((c) => {
    if (c.status !== 'Pending') return false;
    if (!c.createdAt || typeof c.createdAt.toDate !== 'function') return false;
    return c.createdAt.toDate().getTime() < cutoffMs;
  });
}
