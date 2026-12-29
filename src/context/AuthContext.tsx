import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../services/firebase';
import { fetchUserProfile, logoutUser } from '../services/authService';
import type { UserProfile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  refreshProfile: () => Promise<void>;
  applyProfile: (nextProfile: UserProfile) => void;
  beginRegistration: () => void;
  endRegistration: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const isRegisteringRef = useRef(false);

  const loadProfileForUser = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    try {
      const fetched = await fetchUserProfile(user.uid);
      if (fetched && fetched.accountStatus === 'inactive') {
        await logoutUser().catch(() => undefined);
        setProfile(null);
        setFirebaseUser(null);
      } else {
        setProfile(fetched);
      }
    } catch (error) {
      console.error('Failed to load user profile:', error);
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (isRegisteringRef.current && user) {
        return;
      }
      void loadProfileForUser(user);
    });
    return unsubscribe;
  }, [loadProfileForUser]);

  const refreshProfile = useCallback(async () => {
    await loadProfileForUser(auth.currentUser);
  }, [loadProfileForUser]);

  const applyProfile = useCallback((nextProfile: UserProfile) => {
    setProfile(nextProfile);
    setProfileLoading(false);
  }, []);

  const beginRegistration = useCallback(() => {
    isRegisteringRef.current = true;
    setProfileLoading(true);
  }, []);

  const endRegistration = useCallback(() => {
    isRegisteringRef.current = false;
    setProfileLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    isRegisteringRef.current = false;
    await logoutUser();
    setProfile(null);
    setFirebaseUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        profileLoading,
        refreshProfile,
        applyProfile,
        beginRegistration,
        endRegistration,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
