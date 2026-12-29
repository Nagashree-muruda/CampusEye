import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  inMemoryPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  FIELD_LIMITS,
  type AccountStatus,
  type MaintenanceDepartment,
  type UserProfile,
  type UserRole,
} from '../types';

export interface RegisterStudentInput {
  fullName: string;
  studentId: string;
  email: string;
  password: string;
}

export interface ProvisionStaffInput {
  fullName: string;
  employeeId: string;
  email: string;
  phone?: string;
  department: MaintenanceDepartment;
  specialization: string;
  temporaryPassword: string;
}

export interface ProvisionAdminInput {
  fullName: string;
  employeeId: string;
  email: string;
  temporaryPassword: string;
}

function normalizeRole(raw: unknown): UserRole {
  if (raw === 'admin') return 'admin';
  if (raw === 'maintenance') return 'maintenance';
  return 'student';
}

export function mapFirestoreUserDoc(uid: string, data: Record<string, unknown>): UserProfile {
  return {
    uid: String(data.uid ?? uid),
    fullName: String(data.fullName ?? ''),
    email: String(data.email ?? ''),
    studentId: String(data.studentId ?? ''),
    role: normalizeRole(data.role),
    accountStatus: data.accountStatus === 'inactive' ? 'inactive' : 'active',
    employeeId: data.employeeId ? String(data.employeeId) : undefined,
    phone: data.phone ? String(data.phone) : undefined,
    department: data.department ? (String(data.department) as MaintenanceDepartment) : undefined,
    specialization: data.specialization ? String(data.specialization) : undefined,
    createdAt: (data.createdAt as UserProfile['createdAt']) ?? null,
  };
}

export async function registerStudent(input: RegisterStudentInput): Promise<UserProfile> {
  const fullName = input.fullName.trim();
  const studentId = input.studentId.trim().toUpperCase();
  const email = input.email.trim().toLowerCase();

  if (fullName.length < FIELD_LIMITS.FULL_NAME_MIN || fullName.length > FIELD_LIMITS.FULL_NAME_MAX) {
    throw new Error(
      `Full name must be between ${FIELD_LIMITS.FULL_NAME_MIN} and ${FIELD_LIMITS.FULL_NAME_MAX} characters.`
    );
  }
  if (studentId.length < FIELD_LIMITS.STUDENT_ID_MIN || studentId.length > FIELD_LIMITS.STUDENT_ID_MAX) {
    throw new Error(
      `Student USN / College ID must be between ${FIELD_LIMITS.STUDENT_ID_MIN} and ${FIELD_LIMITS.STUDENT_ID_MAX} characters.`
    );
  }
  if (email.length < FIELD_LIMITS.EMAIL_MIN || email.length > FIELD_LIMITS.EMAIL_MAX) {
    throw new Error(
      `Email address must be between ${FIELD_LIMITS.EMAIL_MIN} and ${FIELD_LIMITS.EMAIL_MAX} characters.`
    );
  }

  const credential = await createUserWithEmailAndPassword(auth, email, input.password);
  const uid = credential.user.uid;

  try {
    await updateProfile(credential.user, { displayName: fullName });
  } catch (profileErr) {
    console.warn('Could not update Auth displayName during registration:', profileErr);
  }

  const userDocRef = doc(db, 'users', uid);
  const profilePayload = {
    uid,
    fullName,
    email,
    studentId,
    role: 'student' as const,
    accountStatus: 'active' as AccountStatus,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(userDocRef, profilePayload);
  } catch (error) {
    await deleteUser(credential.user).catch(() => undefined);
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }

  return {
    uid,
    fullName,
    email,
    studentId,
    role: 'student',
    accountStatus: 'active',
    createdAt: null,
  };
}

/**
 * Provisions a new Firebase Auth user using an isolated secondary Firebase App
 * so the currently signed-in administrator stays authenticated.
 * The Firestore profile document is written by the primary authenticated Admin session.
 */
async function createAuthAccountIsolated(
  email: string,
  password: string,
  displayName: string
): Promise<{ uid: string; rollback: () => Promise<void>; cleanup: () => Promise<void> }> {
  const appName = `provisioner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const secondaryApp = initializeApp(firebaseConfig, appName);
  const secondaryAuth = getAuth(secondaryApp);

  const cleanup = async () => {
    await signOut(secondaryAuth).catch(() => undefined);
    await deleteApp(secondaryApp).catch(() => undefined);
  };

  try {
    await setPersistence(secondaryAuth, inMemoryPersistence);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    try {
      await updateProfile(cred.user, { displayName });
    } catch {
      // Non-fatal
    }
    const uid = cred.user.uid;
    const rollback = async () => {
      try {
        await deleteUser(cred.user);
      } catch {
        // Ignore rollback failure
      }
      await cleanup();
    };
    return {
      uid,
      rollback,
      cleanup,
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

export async function provisionMaintenanceStaff(
  input: ProvisionStaffInput
): Promise<UserProfile> {
  const fullName = input.fullName.trim();
  const employeeId = input.employeeId.trim().toUpperCase();
  const email = input.email.trim().toLowerCase();
  const phone = (input.phone ?? '').trim();
  const specialization = input.specialization.trim();

  if (fullName.length < FIELD_LIMITS.FULL_NAME_MIN || fullName.length > FIELD_LIMITS.FULL_NAME_MAX) {
    throw new Error('Full name must be between 2 and 120 characters.');
  }
  if (employeeId.length < FIELD_LIMITS.EMPLOYEE_ID_MIN || employeeId.length > FIELD_LIMITS.EMPLOYEE_ID_MAX) {
    throw new Error('Employee ID must be between 2 and 40 characters.');
  }
  if (email.length < FIELD_LIMITS.EMAIL_MIN || email.length > FIELD_LIMITS.EMAIL_MAX) {
    throw new Error('Please enter a valid email address.');
  }
  if (phone.length > FIELD_LIMITS.PHONE_MAX) {
    throw new Error('Phone number must be 24 characters or fewer.');
  }
  if (
    specialization.length < FIELD_LIMITS.SPECIALIZATION_MIN ||
    specialization.length > FIELD_LIMITS.SPECIALIZATION_MAX
  ) {
    throw new Error('Specialization must be between 2 and 120 characters.');
  }
  if (input.temporaryPassword.length < 6) {
    throw new Error('Temporary password must be at least 6 characters.');
  }

  const { uid, rollback, cleanup } = await createAuthAccountIsolated(
    email,
    input.temporaryPassword,
    fullName
  );

  const userDocRef = doc(db, 'users', uid);
  try {
    await setDoc(userDocRef, {
      uid,
      fullName,
      email,
      studentId: employeeId,
      employeeId,
      phone,
      department: input.department,
      specialization,
      role: 'maintenance',
      accountStatus: 'active',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    await rollback();
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }

  await cleanup();

  return {
    uid,
    fullName,
    email,
    studentId: employeeId,
    employeeId,
    phone,
    department: input.department,
    specialization,
    role: 'maintenance',
    accountStatus: 'active',
    createdAt: null,
  };
}

export async function provisionAdditionalAdmin(
  input: ProvisionAdminInput
): Promise<UserProfile> {
  const fullName = input.fullName.trim();
  const employeeId = input.employeeId.trim().toUpperCase();
  const email = input.email.trim().toLowerCase();

  if (fullName.length < FIELD_LIMITS.FULL_NAME_MIN || fullName.length > FIELD_LIMITS.FULL_NAME_MAX) {
    throw new Error('Full name must be between 2 and 120 characters.');
  }
  if (employeeId.length < FIELD_LIMITS.EMPLOYEE_ID_MIN || employeeId.length > FIELD_LIMITS.EMPLOYEE_ID_MAX) {
    throw new Error('Admin Employee ID must be between 2 and 40 characters.');
  }
  if (email.length < FIELD_LIMITS.EMAIL_MIN || email.length > FIELD_LIMITS.EMAIL_MAX) {
    throw new Error('Please enter a valid email address.');
  }
  if (input.temporaryPassword.length < 8) {
    throw new Error('Administrator temporary password must be at least 8 characters.');
  }

  const { uid, rollback, cleanup } = await createAuthAccountIsolated(
    email,
    input.temporaryPassword,
    fullName
  );

  const userDocRef = doc(db, 'users', uid);
  try {
    await setDoc(userDocRef, {
      uid,
      fullName,
      email,
      studentId: employeeId,
      employeeId,
      role: 'admin',
      accountStatus: 'active',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    await rollback();
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }

  await cleanup();

  return {
    uid,
    fullName,
    email,
    studentId: employeeId,
    employeeId,
    role: 'admin',
    accountStatus: 'active',
    createdAt: null,
  };
}

export async function loginUser(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapFirestoreUserDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
