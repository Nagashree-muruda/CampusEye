import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ImageOff,
  Loader2,
  MapPin,
  MessageSquarePlus,
  ShieldAlert,
  SlidersHorizontal,
  ThumbsUp,
  User,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  assignStaffToComplaint,
  fetchAllComplaints,
  fetchComplaintByDocId,
  fetchStatusHistory,
  requestAdditionalInfo,
  updateComplaintPriority,
  updateComplaintStatus,
} from '../services/complaintService';
import {
  computeStaffWorkloadMap,
  fetchAllMaintenanceStaff,
} from '../services/staffService';
import {
  fetchResolutionReportsForComplaint,
  verifyResolutionReport,
} from '../services/resolutionService';
import { calculatePriorityScore } from '../services/priorityService';
import {
  FIELD_LIMITS,
  type Complaint,
  type ComplaintStatus,
  type ResolutionReport,
  type StatusHistoryEntry,
  type UserProfile,
} from '../types';
import {
  formatCategoryLabel,
  formatTimestamp,
  getPriorityLabelForScore,
} from '../utils/formatters';
import {
  SeverityLabel,
  StatusLabel,
  VerificationLabel,
} from '../components/StatusIndicator';
import { PageLoadingState } from '../components/LoadingSkeleton';
import { AssignStaffDialog } from '../components/AssignStaffDialog';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';

interface ComplaintDetailPageProps {
  mode: 'student' | 'admin';
}

export function ComplaintDetailPage({ mode }: ComplaintDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [reports, setReports] = useState<ResolutionReport[]>([]);
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [allComplaints, setAllComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');

  // Admin status update
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('Pending');
  const [adminRemark, setAdminRemark] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Admin assign modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);

  // Admin priority override
  const [overrideScore, setOverrideScore] = useState(50);
  const [overrideReason, setOverrideReason] = useState('');
  const [savingPriority, setSavingPriority] = useState(false);

  // Admin verification remarks
  const [verificationRemarks, setVerificationRemarks] = useState('');
  const [verifyingReportId, setVerifyingReportId] = useState('');

  // Request additional info
  const [infoMessage, setInfoMessage] = useState('');
  const [sendingInfo, setSendingInfo] = useState(false);

  const loadData = useCallback(async () => {
    if (!id || !profile) return;
    setLoading(true);
    setAccessError('');
    try {
      const docData = await fetchComplaintByDocId(id);
      if (!docData) {
        setAccessError('Complaint record not found.');
        setComplaint(null);
        return;
      }

      const isAdmin = profile.role === 'admin';
      if (!isAdmin && docData.userId !== profile.uid) {
        setAccessError('Access denied. You can only view your own submitted complaints.');
        setComplaint(null);
        return;
      }

      setComplaint(docData);
      setNextStatus(docData.status);
      setAdminRemark(docData.adminRemarks);
      setOverrideScore(docData.priorityScore);
      setOverrideReason('');

      const [historyRows, reportRows] = await Promise.all([
        fetchStatusHistory(docData.id, docData.userId, isAdmin ? 'admin' : 'student'),
        fetchResolutionReportsForComplaint(docData.id, profile),
      ]);
      setHistory(historyRows);
      setReports(reportRows);

      if (isAdmin && mode === 'admin') {
        const [staff, allRows] = await Promise.all([
          fetchAllMaintenanceStaff(),
          fetchAllComplaints(250),
        ]);
        setStaffList(staff);
        setAllComplaints(allRows);
      }
    } catch (err) {
      setAccessError(
        err instanceof Error
          ? err.message.includes('Missing or insufficient permissions')
            ? 'Access denied. You do not have permission to view this complaint record.'
            : err.message
          : 'Unable to load complaint details.'
      );
    } finally {
      setLoading(false);
    }
  }, [id, profile, mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const workloadMap = useMemo(
    () => computeStaffWorkloadMap(allComplaints),
    [allComplaints]
  );

  const handleAssign = async (staff: UserProfile, remark: string) => {
    if (!complaint || !profile) return;
    setAssigning(true);
    try {
      await assignStaffToComplaint({
        complaint,
        staff,
        admin: profile,
        remark,
      });
      showToast({
        title: 'Staff assigned',
        description: `${complaint.complaintId} assigned to ${staff.fullName}.`,
        variant: 'success',
      });
      setAssignOpen(false);
      await loadData();
    } catch (err) {
      showToast({
        title: 'Assignment failed',
        description: err instanceof Error ? err.message : 'Unable to assign staff.',
        variant: 'error',
      });
    } finally {
      setAssigning(false);
    }
  };

  const handleVerifyReport = async (
    report: ResolutionReport,
    decision: 'Approved' | 'Rejected'
  ) => {
    if (!complaint || !profile) return;
    if (decision === 'Rejected' && verificationRemarks.trim().length < 5) {
      showToast({
        title: 'Remarks required',
        description: 'Explain why the resolution is rejected so staff know what to fix.',
        variant: 'error',
      });
      return;
    }

    setVerifyingReportId(report.id);
    try {
      await verifyResolutionReport({
        report,
        complaint,
        admin: profile,
        decision,
        remarks: verificationRemarks,
      });
      setVerificationRemarks('');
      showToast({
        title: decision === 'Approved' ? 'Resolution approved' : 'Resolution rejected',
        description:
          decision === 'Approved'
            ? 'Complaint verified and marked as Resolved.'
            : 'Complaint returned to In Progress and staff notified.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Verification failed',
        description: err instanceof Error ? err.message : 'Unable to verify report.',
        variant: 'error',
      });
    } finally {
      setVerifyingReportId('');
    }
  };

  const handlePriorityOverride = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !profile) return;
    if (overrideReason.trim().length < 5) {
      showToast({
        title: 'Audit reason required',
        description: 'Provide a justified reason for changing the complaint priority score.',
        variant: 'error',
      });
      return;
    }

    setSavingPriority(true);
    try {
      await updateComplaintPriority({
        complaint,
        newScore: overrideScore,
        reason: overrideReason,
        admin: profile,
      });
      showToast({
        title: 'Priority updated',
        description: 'Priority change logged to audit history.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Priority update failed',
        description: err instanceof Error ? err.message : 'Unable to change priority.',
        variant: 'error',
      });
    } finally {
      setSavingPriority(false);
    }
  };

  const handleRequestInfo = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !profile) return;
    if (infoMessage.trim().length < 5) {
      showToast({
        title: 'Message too short',
        description: 'Specify what extra detail you need from the student.',
        variant: 'error',
      });
      return;
    }

    setSendingInfo(true);
    try {
      await requestAdditionalInfo({
        complaint,
        admin: profile,
        message: infoMessage,
      });
      setInfoMessage('');
      showToast({
        title: 'Student notified',
        description: 'Your information request was logged and sent in-app.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Request failed',
        description: err instanceof Error ? err.message : 'Unable to send notification.',
        variant: 'error',
      });
    } finally {
      setSendingInfo(false);
    }
  };

  const handleAdminUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !profile || profile.role !== 'admin') return;

    const pendingReport = reports.find((r) => r.verificationStatus === 'Pending Verification');
    if (nextStatus === 'Resolved' && pendingReport) {
      showToast({
        title: 'Verify completion report first',
        description:
          'Use the Approve Resolution button in the Completion Report section to mark this complaint Resolved.',
        variant: 'info',
      });
      return;
    }

    if (adminRemark.trim().length > FIELD_LIMITS.REMARK_MAX) {
      showToast({
        title: 'Remark too long',
        description: `Remarks cannot exceed ${FIELD_LIMITS.REMARK_MAX} characters.`,
        variant: 'error',
      });
      return;
    }

    setSavingUpdate(true);
    try {
      await updateComplaintStatus({
        complaint,
        newStatus: nextStatus,
        remark: adminRemark,
        admin: profile,
      });
      showToast({
        title: 'Complaint updated',
        description: `Status saved as "${nextStatus}" and logged to history.`,
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save status update.',
        variant: 'error',
      });
    } finally {
      setSavingUpdate(false);
    }
  };

  const backPath = mode === 'admin' ? '/admin/complaints' : '/student/my-complaints';

  if (loading) {
    return (
      <DashboardLayout title="Complaint Details" breadcrumb="Loading record...">
        <PageLoadingState label="Loading complaint record..." />
      </DashboardLayout>
    );
  }

  if (accessError || !complaint) {
    return (
      <DashboardLayout title="Complaint Details" breadcrumb="Access Check">
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-6 text-center">
          <ShieldAlert className="h-10 w-10 text-rose-600 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Record Unavailable</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {accessError || 'Complaint record could not be loaded.'}
          </p>
          <Link
            to={backPath}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Complaints
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const priorityBreakdown = calculatePriorityScore(
    complaint.severity,
    complaint.duplicateMatches.length,
    complaint.upvoteCount ?? 0
  );

  const isAdminView = mode === 'admin' && profile?.role === 'admin';
  const latestPhotoReport = reports.find((r) => Boolean(r.completionImageDataUrl));

  return (
    <DashboardLayout
      title={complaint.complaintId}
      breadcrumb={
        isAdminView
          ? `Admin Console / Complaints / ${complaint.complaintId}`
          : `Student Portal / My Complaints / ${complaint.complaintId}`
      }
      actions={
        <Link
          to={backPath}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Primary Header Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-indigo-700">
                    {complaint.complaintId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Submitted {formatTimestamp(complaint.createdAt)}</span>
                  {complaint.isDemo ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-700">Demo Data</span>
                    </>
                  ) : null}
                </div>
                <h2 className="mt-2 text-xl font-bold text-slate-900 font-display">
                  {complaint.title}
                </h2>
              </div>
              <StatusLabel status={complaint.status} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pb-5 border-b border-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {complaint.location}
              </span>
              {complaint.locationCoords ? (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${complaint.locationCoords.lat},${complaint.locationCoords.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[11px] text-indigo-700 hover:underline tabular-nums"
                >
                  ({complaint.locationCoords.lat.toFixed(5)}, {complaint.locationCoords.lng.toFixed(5)})
                </a>
              ) : null}
              <span>Category: {formatCategoryLabel(complaint.category)}</span>
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {complaint.studentName} ({complaint.studentId})
              </span>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-semibold text-slate-500">Description</h3>
              <p className="mt-1.5 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                {complaint.description}
              </p>
            </div>

            {/* Assigned Staff Strip */}
            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  Assigned Maintenance Staff
                </p>
                {complaint.assignedStaffName ? (
                  <p className="mt-1 text-slate-800 font-medium">
                    {complaint.assignedStaffName}
                    {complaint.assignedAt ? (
                      <span className="text-slate-500 font-normal">
                        {' '}
                        · assigned {formatTimestamp(complaint.assignedAt)}
                      </span>
                    ) : null}
                  </p>
                ) : (
                  <p className="mt-1 text-slate-500">Not yet assigned to maintenance staff.</p>
                )}
              </div>
              {isAdminView && complaint.status !== 'Resolved' ? (
                <button
                  type="button"
                  onClick={() => setAssignOpen(true)}
                  className="px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg"
                >
                  {complaint.assignedStaffId ? 'Reassign Staff' : 'Assign Staff'}
                </button>
              ) : null}
            </div>

            {complaint.staffRemarks ? (
              <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50/70 p-4">
                <p className="text-xs font-semibold text-sky-900">
                  Latest Maintenance Staff Update
                </p>
                <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                  {complaint.staffRemarks}
                </p>
              </div>
            ) : null}

            {complaint.adminRemarks ? (
              <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/60 p-4">
                <p className="text-xs font-semibold text-indigo-900">
                  Latest Administrator Remarks
                </p>
                <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                  {complaint.adminRemarks}
                </p>
              </div>
            ) : null}
          </div>

          {/* Maintenance Completion Reports & Verification Section */}
          {reports.length > 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  Maintenance Completion Report{reports.length > 1 ? 's' : ''}
                </h3>
                <span className="text-xs text-slate-500">
                  {reports.length} submitted
                </span>
              </div>

              {reports.map((report) => {
                const isPendingReview = report.verificationStatus === 'Pending Verification';
                const busy = verifyingReportId === report.id;

                return (
                  <div
                    key={report.id}
                    className={`rounded-lg border p-4 space-y-3 ${
                      isPendingReview
                        ? 'border-sky-200 bg-sky-50/40'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <VerificationLabel status={report.verificationStatus} />
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatTimestamp(report.submittedAt)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      Submitted by <strong className="text-slate-900">{report.staffName}</strong> (
                      {report.staffDepartment})
                    </p>

                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {report.workDescription}
                    </p>

                    {report.completionImageDataUrl ? (
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1.5">
                          Completion Photograph
                        </p>
                        <img
                          src={report.completionImageDataUrl}
                          alt="Maintenance completion evidence"
                          className="max-h-72 w-auto rounded-lg border border-slate-200 object-contain bg-white"
                        />
                      </div>
                    ) : null}

                    {report.verificationRemarks ? (
                      <div className="rounded-md border border-slate-200 bg-white p-3 text-xs">
                        <p className="font-semibold text-slate-700">
                          Verification Decision by {report.verifiedByName || 'Administrator'}
                        </p>
                        <p className="mt-1 text-slate-700">{report.verificationRemarks}</p>
                        {report.verifiedAt ? (
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatTimestamp(report.verifiedAt)}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Admin Approve / Reject Verification Controls */}
                    {isAdminView && isPendingReview ? (
                      <div className="pt-3 border-t border-sky-200 space-y-3">
                        <div>
                          <label
                            htmlFor={`verify-remarks-${report.id}`}
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Verification Remarks (Required to reject)
                          </label>
                          <textarea
                            id={`verify-remarks-${report.id}`}
                            rows={2}
                            maxLength={FIELD_LIMITS.REMARK_MAX}
                            value={verificationRemarks}
                            onChange={(e) => setVerificationRemarks(e.target.value)}
                            placeholder="Confirm inspection outcome or list what still needs fixing..."
                            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleVerifyReport(report, 'Approved')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Approve &amp; Mark Resolved
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleVerifyReport(report, 'Rejected')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-white border border-rose-300 hover:bg-rose-50 rounded-lg disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject &amp; Return to Staff
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Before / After Photo Comparison Slider */}
          {complaint.imageDataUrl && latestPhotoReport?.completionImageDataUrl ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 font-display">
                  Before &amp; After Resolution Comparison
                </h3>
                <VerificationLabel status={latestPhotoReport.verificationStatus} />
              </div>
              <BeforeAfterSlider
                beforeUrl={complaint.imageDataUrl}
                afterUrl={latestPhotoReport.completionImageDataUrl}
                altText={`Comparison for ${complaint.complaintId}`}
              />
            </div>
          ) : null}

          {/* Photograph Evidence */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              Reported Photograph
            </h3>
            {complaint.imageDataUrl ? (
              <div className="mt-3">
                <img
                  src={complaint.imageDataUrl}
                  alt={`Evidence for ${complaint.complaintId}`}
                  className="max-h-[420px] w-auto rounded-lg border border-slate-200 object-contain bg-slate-50"
                />
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 flex items-center gap-3 text-sm text-slate-500">
                <ImageOff className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>No photograph was attached to this complaint submission.</span>
              </div>
            )}
          </div>

          {/* Status History Timeline */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              Complaint History &amp; Audit Trail
            </h3>
            <div className="mt-4 space-y-4">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="border border-slate-200 rounded-lg p-4 bg-slate-50/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900">
                      {entry.previousStatus === entry.newStatus
                        ? `Update (${entry.newStatus})`
                        : `${entry.previousStatus} → ${entry.newStatus}`}
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Updated by {entry.updatedByName}
                    {entry.updatedByRole ? ` (${entry.updatedByRole})` : ''}
                  </p>
                  {entry.remark ? (
                    <p className="mt-2 text-sm text-slate-800 bg-white border border-slate-200 rounded-md p-2.5">
                      {entry.remark}
                    </p>
                  ) : null}
                </div>
              ))}

              <div className="border border-slate-200 rounded-lg p-4 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Complaint Submitted (Pending)
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {formatTimestamp(complaint.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Logged by {complaint.studentName} ({complaint.studentId})
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Decision Support & Admin Controls */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Admin Controls */}
          {isAdminView ? (
            <>
              {/* Priority Override Card */}
              <form
                onSubmit={handlePriorityOverride}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  Adjust Priority (Audited)
                </h3>
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <label htmlFor="override-score">Priority Score</label>
                    <span className="font-mono font-semibold text-slate-900">
                      {overrideScore}/100 ({getPriorityLabelForScore(overrideScore)})
                    </span>
                  </div>
                  <input
                    id="override-score"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={overrideScore}
                    onChange={(e) => setOverrideScore(Number(e.target.value))}
                    className="mt-2 w-full accent-indigo-700"
                  />
                </div>
                <div>
                  <label
                    htmlFor="override-reason"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Justification Reason *
                  </label>
                  <textarea
                    id="override-reason"
                    rows={2}
                    maxLength={FIELD_LIMITS.REMARK_MAX}
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="e.g., Electrical hazard near exam hall entrance..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPriority}
                  className="w-full py-2 px-3 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg disabled:opacity-60"
                >
                  {savingPriority ? 'Saving...' : 'Save Priority Override'}
                </button>
              </form>

              {/* Status Override Form */}
              <form
                onSubmit={handleAdminUpdate}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <h3 className="text-sm font-bold text-slate-900 font-display">
                  Update Complaint Status
                </h3>

                <div>
                  <label
                    htmlFor="admin-status"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Status
                  </label>
                  <select
                    id="admin-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Awaiting Verification">Awaiting Verification</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-remark"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Administrator Remarks
                  </label>
                  <textarea
                    id="admin-remark"
                    rows={3}
                    maxLength={FIELD_LIMITS.REMARK_MAX}
                    value={adminRemark}
                    onChange={(e) => setAdminRemark(e.target.value)}
                    placeholder="Note maintenance updates or verification context..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingUpdate}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {savingUpdate ? 'Saving Update...' : 'Save Status Update'}
                </button>
              </form>

              {/* Request Info Card */}
              <form
                onSubmit={handleRequestInfo}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
                  <MessageSquarePlus className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  Request Info from Student
                </h3>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={infoMessage}
                  onChange={(e) => setInfoMessage(e.target.value)}
                  placeholder="Ask for exact room number or clearer landmark..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingInfo}
                  className="w-full py-2 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60"
                >
                  {sendingInfo ? 'Sending...' : 'Notify Student'}
                </button>
              </form>
            </>
          ) : null}

          {/* Priority Explanation Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              Priority Score Breakdown
            </h3>
            <div className="mt-3 flex items-center justify-between">
              <SeverityLabel severity={complaint.priorityLabel} score={complaint.priorityScore} />
              <span className="text-xs text-slate-500">Severity: {complaint.severity}</span>
            </div>
            {(complaint.upvoteCount ?? 0) > 0 ? (
              <div className="mt-3 rounded-md border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-900 flex items-center gap-2">
                <ThumbsUp className="h-3.5 w-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="tabular-nums">{complaint.upvoteCount}</strong> student
                  {complaint.upvoteCount === 1 ? '' : 's'} confirmed this issue (&ldquo;Me Too&rdquo;).
                </span>
              </div>
            ) : null}
            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              {priorityBreakdown.explanation}
            </p>
            {complaint.priorityOverrideReason ? (
              <p className="mt-2 rounded-md border border-indigo-200 bg-indigo-50/70 p-2 text-xs text-indigo-900">
                <strong>Admin override:</strong> {complaint.priorityOverrideReason}
              </p>
            ) : null}
          </div>

          {/* AI Suggestion Summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 font-display">
              <Bot className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              <h3>AI Image Classification</h3>
            </div>
            {complaint.aiSuggestion ? (
              <div className="mt-3 space-y-2 text-xs text-slate-600 leading-relaxed">
                <p>
                  <span className="font-semibold text-slate-800">Suggested Category:</span>{' '}
                  {formatCategoryLabel(complaint.aiSuggestion.predictedCategory)}
                  {typeof complaint.aiSuggestion.confidence === 'number'
                    ? ` (${Math.round(complaint.aiSuggestion.confidence * 100)}% confidence)`
                    : ''}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Observed:</span>{' '}
                  {complaint.aiSuggestion.visualDescription}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Reasoning:</span>{' '}
                  {complaint.aiSuggestion.reasoning}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                No AI image classification was recorded for this submission.
              </p>
            )}
          </div>

          {/* Duplicate Warnings */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 font-display">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <h3>Duplicate Check Matches</h3>
            </div>
            {complaint.duplicateMatches.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No similar complaints exceeded the 70% similarity threshold at submission time.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {complaint.duplicateMatches.map((m) => (
                  <li
                    key={m.complaintId}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-indigo-700">
                        {m.complaintId}
                      </span>
                      <span className="font-mono font-semibold text-amber-700 tabular-nums">
                        {m.similarity}%
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-800">{m.title}</p>
                    <p className="mt-0.5 text-slate-500">
                      {m.location} · {m.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <AssignStaffDialog
        open={assignOpen}
        complaint={complaint}
        staffList={staffList}
        workloadMap={workloadMap}
        submitting={assigning}
        onAssign={handleAssign}
        onClose={() => setAssignOpen(false)}
      />
    </DashboardLayout>
  );
}
