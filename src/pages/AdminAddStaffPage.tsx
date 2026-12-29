import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useToast } from '../context/ToastContext';
import { provisionMaintenanceStaff } from '../services/authService';
import { DEPARTMENTS } from '../utils/formatters';
import { FIELD_LIMITS, type MaintenanceDepartment } from '../types';

export function AdminAddStaffPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState<MaintenanceDepartment>('Plumbing');
  const [specialization, setSpecialization] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (fullName.trim().length < FIELD_LIMITS.FULL_NAME_MIN) {
      setErrorMsg('Please enter the staff member’s full name.');
      return;
    }
    if (employeeId.trim().length < FIELD_LIMITS.EMPLOYEE_ID_MIN) {
      setErrorMsg('Please enter a valid Employee ID (e.g., EMP-104).');
      return;
    }
    if (!email.trim().includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (specialization.trim().length < FIELD_LIMITS.SPECIALIZATION_MIN) {
      setErrorMsg('Please enter the staff member’s specialization.');
      return;
    }
    if (temporaryPassword.length < 6) {
      setErrorMsg('Temporary password must be at least 6 characters.');
      return;
    }
    if (temporaryPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await provisionMaintenanceStaff({
        fullName,
        employeeId,
        email,
        phone,
        department,
        specialization,
        temporaryPassword,
      });

      showToast({
        title: 'Maintenance staff added',
        description: `${created.fullName} (${created.department}) can now sign in via the main Sign In page.`,
        variant: 'success',
      });
      navigate('/admin/staff');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        setErrorMsg(
          'This email address is already registered in Firebase Authentication. Use a unique email address for this staff member.'
        );
      } else if (code === 'auth/weak-password') {
        setErrorMsg('Password is too weak. Use at least 6 characters with letters and numbers.');
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password sign-in is disabled in Firebase Console. Enable it before provisioning staff accounts.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to add maintenance staff.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Add Maintenance Staff"
      breadcrumb="Administrator Console / Maintenance Staff / Add"
      actions={
        <Link
          to="/admin/staff"
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Staff
        </Link>
      }
    >
      <div className="max-w-2xl">
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 mb-6 flex items-start gap-3 text-xs text-indigo-900">
          <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Admin-Controlled Account Provisioning</p>
            <p className="mt-1 leading-relaxed text-indigo-800/90">
              Submitting this form creates a Firebase Authentication account in an isolated session (keeping you logged in as Administrator) and writes a verified <code className="font-mono">maintenance</code> profile to Firestore. Share the temporary credentials securely with the staff member; no paid email API is required.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          noValidate
        >
          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="staff-fullname"
                className="block text-sm font-medium text-slate-700"
              >
                Full Name *
              </label>
              <input
                id="staff-fullname"
                type="text"
                required
                maxLength={FIELD_LIMITS.FULL_NAME_MAX}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Ramesh Kumar"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="staff-empid"
                className="block text-sm font-medium text-slate-700"
              >
                Employee ID *
              </label>
              <input
                id="staff-empid"
                type="text"
                required
                maxLength={FIELD_LIMITS.EMPLOYEE_ID_MAX}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="e.g., EMP-MNT-101"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="staff-email"
                className="block text-sm font-medium text-slate-700"
              >
                Email Address *
              </label>
              <input
                id="staff-email"
                type="email"
                required
                maxLength={FIELD_LIMITS.EMAIL_MAX}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ramesh.plumbing@college.edu"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="staff-phone"
                className="block text-sm font-medium text-slate-700"
              >
                Phone Number (Optional)
              </label>
              <input
                id="staff-phone"
                type="tel"
                maxLength={FIELD_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="staff-department"
                className="block text-sm font-medium text-slate-700"
              >
                Department *
              </label>
              <select
                id="staff-department"
                value={department}
                onChange={(e) => setDepartment(e.target.value as MaintenanceDepartment)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="staff-specialization"
                className="block text-sm font-medium text-slate-700"
              >
                Specialization *
              </label>
              <input
                id="staff-specialization"
                type="text"
                required
                maxLength={FIELD_LIMITS.SPECIALIZATION_MAX}
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="e.g., Pipe leaks, valves & pumps"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="staff-password"
                className="block text-sm font-medium text-slate-700"
              >
                Temporary Password *
              </label>
              <input
                id="staff-password"
                type="password"
                required
                minLength={6}
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="staff-confirm-password"
                className="block text-sm font-medium text-slate-700"
              >
                Confirm Temporary Password *
              </label>
              <input
                id="staff-confirm-password"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              to="/admin/staff"
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? 'Provisioning Account...' : 'Create Staff Account'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
