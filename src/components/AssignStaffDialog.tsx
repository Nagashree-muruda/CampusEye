import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Sparkles, UserCheck, X } from 'lucide-react';
import type { Complaint, StaffWorkloadMetrics, UserProfile } from '../types';
import {
  formatShortCategory,
  suggestDepartmentsForCategory,
} from '../utils/formatters';

interface AssignStaffDialogProps {
  open: boolean;
  complaint: Complaint | null;
  staffList: UserProfile[];
  workloadMap: Map<string, StaffWorkloadMetrics>;
  submitting: boolean;
  onAssign: (staff: UserProfile, remark: string) => Promise<void>;
  onClose: () => void;
}

export function AssignStaffDialog({
  open,
  complaint,
  staffList,
  workloadMap,
  submitting,
  onAssign,
  onClose,
}: AssignStaffDialogProps) {
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [remark, setRemark] = useState('');
  const [onlyActive, setOnlyActive] = useState(true);

  const suggestedDepts = useMemo(
    () => (complaint ? suggestDepartmentsForCategory(complaint.category) : []),
    [complaint]
  );

  const availableStaff = useMemo(() => {
    const filtered = onlyActive
      ? staffList.filter((s) => s.accountStatus !== 'inactive')
      : staffList;

    return [...filtered].sort((a, b) => {
      const aSuggested = a.department && suggestedDepts.includes(a.department) ? 1 : 0;
      const bSuggested = b.department && suggestedDepts.includes(b.department) ? 1 : 0;
      if (aSuggested !== bSuggested) return bSuggested - aSuggested;
      const aLoad =
        (workloadMap.get(a.uid)?.pendingAccept ?? 0) +
        (workloadMap.get(a.uid)?.inProgress ?? 0);
      const bLoad =
        (workloadMap.get(b.uid)?.pendingAccept ?? 0) +
        (workloadMap.get(b.uid)?.inProgress ?? 0);
      return aLoad - bLoad;
    });
  }, [onlyActive, staffList, suggestedDepts, workloadMap]);

  useEffect(() => {
    if (open && complaint) {
      setSelectedStaffId(complaint.assignedStaffId || '');
      setRemark('');
    }
  }, [open, complaint]);

  if (!open || !complaint) return null;

  const selectedStaff = staffList.find((s) => s.uid === selectedStaffId) ?? null;

  const handleConfirm = async () => {
    if (!selectedStaff) return;
    await onAssign(selectedStaff, remark);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-dialog-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2
              id="assign-dialog-title"
              className="text-base font-bold text-slate-900 font-display"
            >
              {complaint.assignedStaffId
                ? 'Reassign Maintenance Staff'
                : 'Assign Maintenance Staff'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              <span className="font-mono font-semibold text-indigo-700">
                {complaint.complaintId}
              </span>{' '}
              — {complaint.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close assignment modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-indigo-900">
            <Sparkles className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Suggested Department for {formatShortCategory(complaint.category)}:{' '}
                {suggestedDepts.join(' or ')}
              </p>
              <p className="mt-0.5 text-indigo-800/90">
                This is an advisory suggestion only. Administrators may assign any active maintenance staff member.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">
              Select Maintenance Staff ({availableStaff.length})
            </p>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={onlyActive}
                onChange={(e) => setOnlyActive(e.target.checked)}
                className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
              />
              Active accounts only
            </label>
          </div>

          {availableStaff.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No active maintenance staff accounts found. Add staff members under Maintenance Staff first.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {availableStaff.map((staff) => {
                const isSuggested =
                  Boolean(staff.department) && suggestedDepts.includes(staff.department!);
                const load = workloadMap.get(staff.uid);
                const activeCount = (load?.pendingAccept ?? 0) + (load?.inProgress ?? 0);
                const isSelected = selectedStaffId === staff.uid;
                const isInactive = staff.accountStatus === 'inactive';

                return (
                  <button
                    key={staff.uid}
                    type="button"
                    disabled={isInactive}
                    onClick={() => setSelectedStaffId(staff.uid)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                        : isInactive
                          ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {staff.fullName}
                        </p>
                        {isSuggested ? (
                          <span className="text-[11px] font-medium text-indigo-700 bg-indigo-100 px-1.5 py-0.5 rounded">
                            Suggested
                          </span>
                        ) : null}
                        {isInactive ? (
                          <span className="text-[11px] font-medium text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
                            Inactive
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 truncate">
                        {staff.department || 'General Maintenance'} &middot;{' '}
                        {staff.specialization || 'General repairs'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 font-mono">
                        {staff.employeeId || staff.studentId} &middot; Active workload:{' '}
                        {activeCount} &middot; Resolved: {load?.resolved ?? 0}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {isSelected ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-700 text-white">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="inline-flex h-6 w-6 rounded-full border border-slate-300" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <label
              htmlFor="assign-remark"
              className="block text-xs font-semibold text-slate-700"
            >
              Assignment Instruction (Optional)
            </label>
            <textarea
              id="assign-remark"
              rows={2}
              maxLength={500}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder="Share access notes, priority context, or expected turnaround..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedStaff || submitting}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {submitting
              ? 'Assigning...'
              : complaint.assignedStaffId
                ? 'Confirm Reassignment'
                : 'Assign Staff'}
          </button>
        </div>
      </div>
    </div>
  );
}
