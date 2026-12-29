import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ChevronDown, ChevronUp, Lock, Mail } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchUserProfile, loginUser, logoutUser } from '../services/authService';
import { getDashboardPathForRole } from '../components/ProtectedRoute';

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please verify your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a moment and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
    case 'auth/configuration-not-found':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication Console. Open Firebase Console > Authentication > Sign-in method and enable Email/Password.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase. Please check your internet connection and try again.';
    default: {
      if (err instanceof Error) {
        if (err.message.includes('PASSWORD_LOGIN_DISABLED') || err.message.includes('OPERATION_NOT_ALLOWED')) {
          return 'Email/Password sign-in is not yet enabled in Firebase Authentication Console. Open Firebase Console > Authentication > Sign-in method and enable Email/Password.';
        }
        try {
          const parsed = JSON.parse(err.message) as { error?: string; path?: string };
          if (parsed && parsed.error) {
            return `Unable to load your profile (${parsed.path ?? 'users'}): ${parsed.error}`;
          }
        } catch {
          // Not JSON-wrapped
        }
        return err.message;
      }
      return 'Unable to sign in right now.';
    }
  }
}

export function LoginPage() {
  const { firebaseUser, profile, authReady, applyProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showAdminGuide, setShowAdminGuide] = useState(false);

  if (authReady && firebaseUser && profile && !submitting) {
    return <Navigate to={getDashboardPathForRole(profile.role)} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await loginUser(email, password);
      const userProfile = await fetchUserProfile(cred.user.uid);
      if (!userProfile) {
        setErrorMessage(
          'Signed in, but no user profile document was found in the Firestore users collection for this account. Please register a new student account or contact your campus administrator.'
        );
        return;
      }
      if (userProfile.accountStatus === 'inactive') {
        await logoutUser().catch(() => undefined);
        setErrorMessage(
          'Your account has been deactivated by the campus administrator. Please contact the maintenance office.'
        );
        return;
      }
      applyProfile(userProfile);
      showToast({
        title: 'Signed in successfully',
        description: `Welcome back, ${userProfile.fullName || cred.user.email}.`,
        variant: 'success',
      });
      const from = (location.state as { from?: string } | null)?.from;
      if (userProfile.role === 'admin') {
        navigate(from && from.startsWith('/admin') ? from : '/admin/dashboard', {
          replace: true,
        });
      } else if (userProfile.role === 'maintenance') {
        navigate(
          from && from.startsWith('/maintenance') ? from : '/maintenance/dashboard',
          { replace: true }
        );
      } else {
        navigate(from && from.startsWith('/student') ? from : '/student/dashboard', {
          replace: true,
        });
      }
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900 font-display">
            Sign in to CampusEye
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Access your student complaint portal or campus administrator console.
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
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <div className="mt-1.5 relative">
                <Mail
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@college.edu"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="mt-1.5 relative">
                <Lock
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New student?{' '}
            <Link to="/register" className="font-semibold text-indigo-700 hover:text-indigo-800">
              Create a student account
            </Link>
          </p>
        </div>

        {/* Secure Admin Bootstrapping Instructions */}
        <div className="mt-6 bg-white border border-slate-200 rounded-xl p-4">
          <button
            type="button"
            onClick={() => setShowAdminGuide((prev) => !prev)}
            className="w-full flex items-center justify-between text-left text-xs font-semibold text-slate-700"
          >
            <span>How to provision the first Administrator account securely</span>
            {showAdminGuide ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </button>
          {showAdminGuide ? (
            <ol className="mt-3 space-y-2 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>
                Register a normal account via the Student Registration form using the administrator&apos;s email.
              </li>
              <li>
                Open the Firebase Console, navigate to Firestore Database &rarr; <code className="font-mono text-slate-800">users</code> collection, and locate that account&apos;s document by UID.
              </li>
              <li>
                Change its <code className="font-mono text-slate-800">role</code> field from <code className="font-mono text-slate-800">student</code> to <code className="font-mono text-slate-800">admin</code> and save. Role self-escalation is blocked by Firestore Security Rules.
              </li>
            </ol>
          ) : null}
        </div>
      </div>
    </PublicLayout>
  );
}
