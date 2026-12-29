import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchUserProfile, loginUser, logoutUser } from '../services/authService';
import { getDashboardPathForRole } from '../components/ProtectedRoute';

function mapAdminAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid administrator email or password.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
    case 'auth/configuration-not-found':
      return 'Email/Password sign-in is not yet enabled in Firebase Console > Authentication > Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase. Please check your connection.';
    default:
      if (err instanceof Error) {
        if (
          err.message.includes('PASSWORD_LOGIN_DISABLED') ||
          err.message.includes('OPERATION_NOT_ALLOWED')
        ) {
          return 'Email/Password sign-in is not yet enabled in Firebase Console > Authentication > Sign-in method.';
        }
        return err.message;
      }
      return 'Unable to sign in right now.';
  }
}

export function AdminLoginPage() {
  const { firebaseUser, profile, authReady, applyProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (authReady && firebaseUser && profile && !submitting) {
    return <Navigate to={getDashboardPathForRole(profile.role)} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await loginUser(email, password);
      const userProfile = await fetchUserProfile(cred.user.uid);
      if (!userProfile) {
        await logoutUser().catch(() => undefined);
        setErrorMessage(
          'No user profile exists in Firestore for this account. First-time administrator provisioning must be completed in Firebase Console.'
        );
        return;
      }

      if (userProfile.accountStatus === 'inactive') {
        await logoutUser().catch(() => undefined);
        setErrorMessage('This administrator account has been deactivated.');
        return;
      }

      if (userProfile.role !== 'admin') {
        await logoutUser().catch(() => undefined);
        setErrorMessage(
          'Access denied. This portal is restricted to authorized campus administrators. Students and maintenance staff should use the main Sign In page.'
        );
        return;
      }

      applyProfile(userProfile);
      showToast({
        title: 'Administrator signed in',
        description: `Welcome back, ${userProfile.fullName || cred.user.email}.`,
        variant: 'success',
      });
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from.startsWith('/admin') ? from : '/admin/dashboard', {
        replace: true,
      });
    } catch (err) {
      setErrorMessage(mapAdminAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="bg-slate-900 px-6 py-5 text-white flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 shrink-0">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-bold font-display">Administrator Login</h1>
              <p className="text-xs text-slate-300">
                Authorized campus maintenance administrators only
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-xs text-slate-600 leading-relaxed">
              Public administrator registration is disabled. New administrator and maintenance staff accounts can only be provisioned securely via Firebase Console or an existing administrator.
            </p>

            {errorMessage ? (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-login-email"
                  className="block text-sm font-medium text-slate-700"
                >
                  Administrator Email
                </label>
                <div className="mt-1.5 relative">
                  <Mail
                    className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@college.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-login-password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="mt-1.5 relative">
                  <Lock
                    className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-60"
              >
                {submitting ? 'Verifying credentials...' : 'Sign In as Administrator'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-500">
              Student or Maintenance Staff?{' '}
              <Link to="/login" className="font-semibold text-indigo-700 hover:underline">
                Go to standard Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
