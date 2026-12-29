import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { mapFirestoreUserDoc } from './authService';
import type {
  AccountStatus,
  Complaint,
  MaintenanceDepartment,
  StaffWorkloadMetrics,
  UserProfile,
} from '../types';

export async function fetchAllMaintenanceStaff(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      where('role', '==', 'maintenance'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapFirestoreUserDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAdministrators(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      where('role', '==', 'admin'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapFirestoreUserDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface UpdateStaffProfileInput {
  fullName: string;
  employeeId: string;
  phone: string;
  department: MaintenanceDepartment;
  specialization: string;
}

export async function updateStaffProfile(
  uid: string,
  updates: UpdateStaffProfileInput
): Promise<void> {
  const path = `users/${uid}`;
  const employeeId = updates.employeeId.trim().toUpperCase();
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: updates.fullName.trim(),
      employeeId,
      studentId: employeeId,
      phone: updates.phone.trim(),
      department: updates.department,
      specialization: updates.specialization.trim(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setStaffAccountStatus(
  uid: string,
  accountStatus: AccountStatus
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function computeStaffWorkloadMap(
  complaints: Complaint[]
): Map<string, StaffWorkloadMetrics> {
  const map = new Map<string, StaffWorkloadMetrics>();

  for (const c of complaints) {
    if (!c.assignedStaffId) continue;
    const existing = map.get(c.assignedStaffId) ?? {
      staffId: c.assignedStaffId,
      assignedTotal: 0,
      pendingAccept: 0,
      inProgress: 0,
      awaitingVerification: 0,
      resolved: 0,
    };

    existing.assignedTotal += 1;
    if (c.status === 'Pending') existing.pendingAccept += 1;
    else if (c.status === 'In Progress') existing.inProgress += 1;
    else if (c.status === 'Awaiting Verification') existing.awaitingVerification += 1;
    else if (c.status === 'Resolved') existing.resolved += 1;

    map.set(c.assignedStaffId, existing);
  }

  return map;
}
