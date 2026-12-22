import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { FIELD_LIMITS, type UserProfile } from '../types';

export interface RegisterStudentInput {
  fullName: string;
  studentId: string;
  email: string;
  password: string;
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
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(userDocRef, profilePayload);
  } catch (error) {
    // Avoid leaving an orphaned Auth account without a Firestore profile so retries work cleanly.
    await deleteUser(credential.user).catch(() => undefined);
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }

  return {
    uid,
    fullName,
    email,
    studentId,
    role: 'student',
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
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      fullName: String(data.fullName ?? ''),
      email: String(data.email ?? ''),
      studentId: String(data.studentId ?? ''),
      role: data.role === 'admin' ? 'admin' : 'student',
      createdAt: data.createdAt ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
