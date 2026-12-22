import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, IdCard, Lock, Mail, User } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { registerStudent } from '../services/authService';
import { FIELD_LIMITS } from '../types';

function mapRegisterError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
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
          const parsed = JSON.parse(err.message) as { error?: string; operationType?: string; path?: string };
          if (parsed && parsed.error) {
            return `Account profile could not be saved (${parsed.path ?? 'users'}): ${parsed.error}`;
          }
        } catch {
          // Not JSON-wrapped
        }
        return err.message;
      }
      return 'Registration failed. Please try again.';
    }
  }
}

export function RegisterPage() {
  const {
    firebaseUser,
    profile,
    authReady,
    applyProfile,
    beginRegistration,
    endRegistration,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (authReady && firebaseUser && profile && !submitting) {
    const dest = profile.role === 'admin' ? '/admin/dashboard' : '/student/dashboard';
    return <Navigate to={dest} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const trimmedName = fullName.trim();
    const trimmedUsn = studentId.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < FIELD_LIMITS.FULL_NAME_MIN || trimmedName.length > FIELD_LIMITS.FULL_NAME_MAX) {
      setErrorMessage(`Full name must be between ${FIELD_LIMITS.FULL_NAME_MIN} and ${FIELD_LIMITS.FULL_NAME_MAX} characters.`);
      return;
    }
    if (trimmedUsn.length < FIELD_LIMITS.STUDENT_ID_MIN || trimmedUsn.length > FIELD_LIMITS.STUDENT_ID_MAX) {
      setErrorMessage(`Student USN / College ID must be between ${FIELD_LIMITS.STUDENT_ID_MIN} and ${FIELD_LIMITS.STUDENT_ID_MAX} characters.`);
      return;
    }
    if (
      trimmedEmail.length < FIELD_LIMITS.EMAIL_MIN ||
      trimmedEmail.length > FIELD_LIMITS.EMAIL_MAX ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Password and confirmation password do not match.');
      return;
    }

    setSubmitting(true);
    beginRegistration();
    try {
      const createdProfile = await registerStudent({
        fullName: trimmedName,
        studentId: trimmedUsn,
        email: trimmedEmail,
        password,
      });
      applyProfile(createdProfile);
      showToast({
        title: 'Account created',
        description: 'Your student profile is active. You can now report campus issues.',
        variant: 'success',
      });
      navigate('/student/dashboard', { replace: true });
    } catch (err) {
      setErrorMessage(mapRegisterError(err));
    } finally {
      endRegistration();
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-10 sm:py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900 font-display">
            Student Registration
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Create your CampusEye student account to report and track maintenance complaints.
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
              <label htmlFor="reg-fullname" className="block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <div className="mt-1.5 relative">
                <User
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reg-fullname"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={FIELD_LIMITS.FULL_NAME_MAX}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-usn" className="block text-sm font-medium text-slate-700">
                Student USN / College ID
              </label>
              <div className="mt-1.5 relative">
                <IdCard
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reg-usn"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.STUDENT_ID_MAX}
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="1RV23CS042"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 font-mono placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                College Email Address
              </label>
              <div className="mt-1.5 relative">
                <Mail
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={FIELD_LIMITS.EMAIL_MAX}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@college.edu"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="mt-1.5 relative">
                <Lock
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700">
                Confirm Password
              </label>
              <div className="mt-1.5 relative">
                <Lock
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="reg-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              New accounts always receive the <span className="font-semibold text-slate-700">student</span> role. Your profile and complaint records are stored securely for campus maintenance demonstration.
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : 'Create Student Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-indigo-700 hover:text-indigo-800">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
