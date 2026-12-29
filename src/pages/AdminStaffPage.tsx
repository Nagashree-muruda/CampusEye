import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  Loader2,
  Power,
  Search,
  ShieldPlus,
  UserPlus,
  X,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useToast } from '../context/ToastContext';
import {
  computeStaffWorkloadMap,
  fetchAllAdministrators,
  fetchAllMaintenanceStaff,
  setStaffAccountStatus,
  updateStaffProfile,
} from '../services/staffService';
import { fetchAllComplaints } from '../services/complaintService';
import { provisionAdditionalAdmin } from '../services/authService';
import type { Complaint, MaintenanceDepartment, UserProfile } from '../types';
import { DEPARTMENTS, formatDateShort } from '../utils/formatters';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function AdminStaffPage() {
  const { showToast } = useToast();

  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [adminList, setAdminList] = useState<UserProfile[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState<'All' | MaintenanceDepartment>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Edit modal
  const [editingStaff, setEditingStaff] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    employeeId: '',
    phone: '',
    department: 'General Maintenance' as MaintenanceDepartment,
    specialization: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Toggle status confirm
  const [toggleTarget, setToggleTarget] = useState<UserProfile | null>(null);
  const [toggling, setToggling] = useState(false);

  // Add admin modal
  const [addAdminOpen, setAddAdminOpen] = useState(false);
  const [adminForm, setAdminForm] = useState({
    fullName: '',
    employeeId: '',
    email: '',
    temporaryPassword: '',
  });
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [adminModalError, setAdminModalError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [staff, admins, allComplaints] = await Promise.all([
        fetchAllMaintenanceStaff(),
        fetchAllAdministrators(),
        fetchAllComplaints(250),
      ]);
      setStaffList(staff);
      setAdminList(admins);
      setComplaints(allComplaints);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load staff records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const workloadMap = useMemo(() => computeStaffWorkloadMap(complaints), [complaints]);

  const filteredStaff = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return staffList.filter((s) => {
      if (deptFilter !== 'All' && s.department !== deptFilter) return false;
      const isActive = s.accountStatus !== 'inactive';
      if (statusFilter === 'active' && !isActive) return false;
      if (statusFilter === 'inactive' && isActive) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        (s.employeeId || '').toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.specialization || '').toLowerCase().includes(q)
      );
    });
  }, [staffList, searchTerm, deptFilter, statusFilter]);

  const activeCount = staffList.filter((s) => s.accountStatus !== 'inactive').length;

  const openEdit = (staff: UserProfile) => {
    setEditingStaff(staff);
    setEditForm({
      fullName: staff.fullName,
      employeeId: staff.employeeId || staff.studentId,
      phone: staff.phone || '',
      department: staff.department || 'General Maintenance',
      specialization: staff.specialization || '',
    });
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setSavingEdit(true);
    try {
      await updateStaffProfile(editingStaff.uid, editForm);
      showToast({
        title: 'Staff profile updated',
        description: `${editForm.fullName}'s details were saved.`,
        variant: 'success',
      });
      setEditingStaff(null);
      await loadData();
    } catch (err) {
      showToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save profile.',
        variant: 'error',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    const nextStatus = toggleTarget.accountStatus === 'inactive' ? 'active' : 'inactive';
    setToggling(true);
    try {
      await setStaffAccountStatus(toggleTarget.uid, nextStatus);
      showToast({
        title: nextStatus === 'active' ? 'Staff account activated' : 'Staff account deactivated',
        description: `${toggleTarget.fullName} is now ${nextStatus}.`,
        variant: 'success',
      });
      setToggleTarget(null);
      await loadData();
    } catch (err) {
      showToast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to change status.',
        variant: 'error',
      });
    } finally {
      setToggling(false);
    }
  };

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAdminModalError('');
    setCreatingAdmin(true);
    try {
      const created = await provisionAdditionalAdmin(adminForm);
      showToast({
        title: 'Administrator provisioned',
        description: `${created.fullName} can now sign in via /admin/login.`,
        variant: 'success',
      });
      setAddAdminOpen(false);
      setAdminForm({ fullName: '', employeeId: '', email: '', temporaryPassword: '' });
      await loadData();
    } catch (err) {
      setAdminModalError(err instanceof Error ? err.message : 'Could not provision admin.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  return (
    <DashboardLayout
      title="Maintenance Staff Management"
      breadcrumb="Administrator Console / Staff Directory"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAdminModalError('');
              setAddAdminOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <ShieldPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Admin
          </button>
          <Link
            to="/admin/staff/add"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add Staff
          </Link>
        </div>
      }
    >
      {/* Compact Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Staff</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : staffList.length}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Active Accounts</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums font-display">
            {loading ? '—' : activeCount}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Assigned Complaints</p>
          <p className="mt-1.5 text-2xl font-bold text-indigo-700 tabular-nums font-display">
            {loading ? '—' : complaints.filter((c) => Boolean(c.assignedStaffId)).length}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Administrators</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums font-display">
            {loading ? '—' : adminList.length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search maintenance staff"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, employee ID, email, or specialization..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
          />
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as 'All' | MaintenanceDepartment)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All Account Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Staff Table */}
      <div className="mt-6">
        {errorMsg ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {errorMsg}
          </div>
        ) : loading ? (
          <TableSkeleton rows={5} />
        ) : filteredStaff.length === 0 ? (
          <EmptyState
            title={
              staffList.length === 0
                ? 'No maintenance staff added yet'
                : 'No staff match your filter'
            }
            description={
              staffList.length === 0
                ? 'Provision maintenance staff accounts so you can assign campus complaints by department.'
                : 'Try adjusting your search term or department filter.'
            }
            action={
              staffList.length === 0 ? (
                <Link
                  to="/admin/staff/add"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Add First Staff Member
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Staff Member</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 hidden md:table-cell">Workload</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Resolved</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredStaff.map((staff) => {
                    const load = workloadMap.get(staff.uid);
                    const activeLoad =
                      (load?.pendingAccept ?? 0) +
                      (load?.inProgress ?? 0) +
                      (load?.awaitingVerification ?? 0);
                    const isActive = staff.accountStatus !== 'inactive';

                    return (
                      <tr key={staff.uid} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900">{staff.fullName}</p>
                          <p className="text-xs text-slate-500 font-mono">
                            {staff.employeeId || staff.studentId} &middot; {staff.email}
                          </p>
                          {staff.phone ? (
                            <p className="text-[11px] text-slate-400">{staff.phone}</p>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-xs font-medium text-slate-800">
                            {staff.department || 'General Maintenance'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {staff.specialization || 'General repairs'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 hidden md:table-cell text-xs tabular-nums">
                          <p className="font-semibold text-slate-900">
                            {activeLoad} active
                          </p>
                          <p className="text-slate-500">
                            {load?.awaitingVerification ?? 0} awaiting review
                          </p>
                        </td>
                        <td className="py-3.5 px-4 hidden lg:table-cell text-xs font-semibold text-emerald-700 tabular-nums">
                          {load?.resolved ?? 0}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                              isActive
                                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                : 'text-rose-700 bg-rose-50 border-rose-200'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(staff)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setToggleTarget(staff)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                                isActive
                                  ? 'border-rose-200 text-rose-700 bg-white hover:bg-rose-50'
                                  : 'border-emerald-200 text-emerald-700 bg-white hover:bg-emerald-50'
                              }`}
                            >
                              <Power className="h-3.5 w-3.5" aria-hidden="true" />
                              {isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Authorized Administrators List */}
      <section className="mt-8">
        <h2 className="text-sm font-bold text-slate-900 font-display mb-3">
          Authorized Administrators ({adminList.length})
        </h2>
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {adminList.map((adm) => (
            <div
              key={adm.uid}
              className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900">{adm.fullName}</p>
                <p className="text-slate-500 font-mono">{adm.email}</p>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Admin
                </span>
                <p className="text-slate-400 tabular-nums">
                  {formatDateShort(adm.createdAt)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Edit Staff Modal */}
      {editingStaff ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 font-display">
                Edit Staff Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm((f) => ({ ...f, fullName: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Employee ID</label>
                  <input
                    type="text"
                    required
                    value={editForm.employeeId}
                    onChange={(e) => setEditForm((f) => ({ ...f, employeeId: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Phone</label>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Department</label>
                  <select
                    value={editForm.department}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        department: e.target.value as MaintenanceDepartment,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Specialization</label>
                <input
                  type="text"
                  required
                  value={editForm.specialization}
                  onChange={(e) => setEditForm((f) => ({ ...f, specialization: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-60"
              >
                {savingEdit ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Add Additional Admin Modal */}
      {addAdminOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateAdmin}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 font-display">
                Provision Additional Admin
              </h3>
              <button
                type="button"
                onClick={() => setAddAdminOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {adminModalError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                  {adminModalError}
                </div>
              ) : null}
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={adminForm.fullName}
                  onChange={(e) => setAdminForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Employee ID</label>
                <input
                  type="text"
                  required
                  value={adminForm.employeeId}
                  onChange={(e) => setAdminForm((f) => ({ ...f, employeeId: e.target.value }))}
                  placeholder="ADM-002"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={adminForm.email}
                  onChange={(e) => setAdminForm((f) => ({ ...f, email: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Temporary Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={adminForm.temporaryPassword}
                  onChange={(e) =>
                    setAdminForm((f) => ({ ...f, temporaryPassword: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddAdminOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingAdmin}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-indigo-700 rounded-lg disabled:opacity-60"
              >
                {creatingAdmin ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Create Admin
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.accountStatus === 'inactive'
            ? 'Reactivate Staff Account?'
            : 'Deactivate Staff Account?'
        }
        description={
          toggleTarget?.accountStatus === 'inactive'
            ? `${toggleTarget?.fullName} will regain access to their assigned complaints and Maintenance Portal.`
            : `${toggleTarget?.fullName} will be signed out and blocked from accessing maintenance actions until reactivated.`
        }
        confirmLabel={toggleTarget?.accountStatus === 'inactive' ? 'Activate' : 'Deactivate'}
        destructive={toggleTarget?.accountStatus !== 'inactive'}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
        loading={toggling}
      />
    </DashboardLayout>
  );
}
