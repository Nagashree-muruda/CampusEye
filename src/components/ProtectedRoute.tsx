import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';
import { PageLoadingState } from './LoadingSkeleton';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

export function getDashboardPathForRole(role: UserRole): string {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'maintenance') return '/maintenance/dashboard';
  return '/student/dashboard';
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { firebaseUser, profile, authReady, profileLoading } = useAuth();
  const location = useLocation();

  if (!authReady || (firebaseUser && profileLoading)) {
    return <PageLoadingState label="Verifying session..." />;
  }

  if (!firebaseUser || !profile) {
    const loginPath = location.pathname.startsWith('/admin') ? '/admin/login' : '/login';
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (profile.accountStatus === 'inactive') {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to={getDashboardPathForRole(profile.role)} replace />;
  }

  return <>{children}</>;
}
