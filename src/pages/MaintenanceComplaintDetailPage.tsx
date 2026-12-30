import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ImageOff,
  Loader2,
  MapPin,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  acceptStaffAssignment,
  fetchComplaintByDocId,
  fetchStatusHistory,
  updateStaffProgressRemark,
} from '../services/complaintService';
import {
  fetchResolutionReportsForComplaint,
  submitResolutionReport,
} from '../services/resolutionService';
import { compressComplaintImage } from '../utils/imageCompressor';
import {
  FIELD_LIMITS,
  type Complaint,
  type ResolutionReport,
  type StatusHistoryEntry,
} from '../types';
import {
  formatBytes,
  formatCategoryLabel,
  formatTimestamp,
} from '../utils/formatters';
import {
  SeverityLabel,
  StatusLabel,
  VerificationLabel,
} from '../components/StatusIndicator';
import { PageLoadingState } from '../components/LoadingSkeleton';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';

export function MaintenanceComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [reports, setReports] = useState<ResolutionReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');

  // Progress update state
  const [progressRemark, setProgressRemark] = useState('');
  const [savingProgress, setSavingProgress] = useState(false);
  const [accepting, setAccepting] = useState(false);

  // Completion report state
  const [workDescription, setWorkDescription] = useState('');
  const [completionImageDataUrl, setCompletionImageDataUrl] = useState('');
  const [completionImageSize, setCompletionImageSize] = useState(0);
  const [compressing, setCompressing] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  const loadData = useCallback(async () => {
    if (!id || !profile) return;
    setLoading(true);
    setAccessError('');
    try {
      const docData = await fetchComplaintByDocId(id);
      if (!docData) {
        setAccessError('Assigned complaint record not found.');
        setComplaint(null);
        return;
      }

      if (docData.assignedStaffId !== profile.uid) {
        setAccessError(
          'Access denied. Maintenance staff can only open complaints assigned directly to them.'
        );
        setComplaint(null);
        return;
      }

      setComplaint(docData);
      const [historyRows, reportRows] = await Promise.all([
        fetchStatusHistory(docData.id, profile.uid, 'maintenance'),
        fetchResolutionReportsForComplaint(docData.id, profile),
      ]);
      setHistory(historyRows);
      setReports(reportRows);
    } catch (err) {
      setAccessError(
        err instanceof Error
          ? err.message.includes('Missing or insufficient permissions')
            ? 'Access denied. You do not have permission to view this complaint.'
            : err.message
          : 'Unable to load complaint details.'
      );
    } finally {
      setLoading(false);
    }
  }, [id, profile]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAccept = async () => {
    if (!complaint || !profile) return;
    setAccepting(true);
    try {
      await acceptStaffAssignment(complaint, profile);
      showToast({
        title: 'Assignment accepted',
        description: 'Status updated to In Progress and student notified.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to accept assignment.',
        variant: 'error',
      });
    } finally {
      setAccepting(false);
    }
  };

  const handleProgressSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !profile) return;
    if (progressRemark.trim().length < 5) {
      showToast({
        title: 'Remark too short',
        description: 'Please enter a clear progress update (at least 5 characters).',
        variant: 'error',
      });
      return;
    }

    setSavingProgress(true);
    try {
      await updateStaffProgressRemark({
        complaint,
        staff: profile,
        remark: progressRemark,
      });
      setProgressRemark('');
      showToast({
        title: 'Progress updated',
        description: 'Your work update was logged and shared with the student.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save progress.',
        variant: 'error',
      });
    } finally {
      setSavingProgress(false);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressComplaintImage(file);
      setCompletionImageDataUrl(compressed.dataUrl);
      setCompletionImageSize(compressed.byteSize);
      showToast({
        title: 'Completion photo ready',
        description: `Compressed to ${formatBytes(compressed.byteSize)} JPEG.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Image compression failed',
        description: err instanceof Error ? err.message : 'Please select a valid photo.',
        variant: 'error',
      });
    } finally {
      setCompressing(false);
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !profile) return;

    if (workDescription.trim().length < FIELD_LIMITS.WORK_DESC_MIN) {
      showToast({
        title: 'Description required',
        description: `Describe the completed repair (minimum ${FIELD_LIMITS.WORK_DESC_MIN} characters).`,
        variant: 'error',
      });
      return;
    }

    setSubmittingReport(true);
    try {
      await submitResolutionReport({
        complaint,
        staff: profile,
        workDescription,
        completionImageDataUrl,
      });
      setWorkDescription('');
      setCompletionImageDataUrl('');
      setCompletionImageSize(0);
      showToast({
        title: 'Completion report submitted',
        description:
          'Complaint is now Awaiting Verification. Only an administrator can approve and mark it Resolved.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Submission failed',
        description: err instanceof Error ? err.message : 'Could not submit report.',
        variant: 'error',
      });
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Assignment Details" breadcrumb="Maintenance Portal">
        <PageLoadingState label="Loading assignment..." />
      </DashboardLayout>
    );
  }

  if (accessError || !complaint) {
    return (
      <DashboardLayout title="Assignment Details" breadcrumb="Access Check">
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-6 text-center">
          <ShieldAlert className="h-10 w-10 text-rose-600 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">Record Unavailable</h2>
          <p className="mt-1.5 text-sm text-slate-600">{accessError}</p>
          <Link
            to="/maintenance/my-assignments"
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Assignments
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const isResolved = complaint.status === 'Resolved';
  const latestRejected = reports.find((r) => r.verificationStatus === 'Rejected');
  const latestPhotoReport = reports.find((r) => Boolean(r.completionImageDataUrl));

  return (
    <DashboardLayout
      title={complaint.complaintId}
      breadcrumb={`Maintenance Portal / Assignments / ${complaint.complaintId}`}
      actions={
        <Link
          to="/maintenance/my-assignments"
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Rejection Alert Banner */}
          {!isResolved && complaint.status === 'In Progress' && latestRejected ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p className="font-semibold flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden="true" />
                Previous Completion Report Rejected
              </p>
              <p className="mt-1 text-xs leading-relaxed">
                {latestRejected.verificationRemarks ||
                  'Administrator requested follow-up work before approval. Please address the issue and submit a new completion report.'}
              </p>
            </div>
          ) : null}

          {/* Complaint Overview */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-indigo-700">
                    {complaint.complaintId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Reported {formatTimestamp(complaint.createdAt)}</span>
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
              <span>Category: {formatCategoryLabel(complaint.category)}</span>
              <SeverityLabel severity={complaint.priorityLabel} score={complaint.priorityScore} />
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-semibold text-slate-500">Problem Description</h3>
              <p className="mt-1.5 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                {complaint.description}
              </p>
            </div>

            {complaint.adminRemarks ? (
              <div className="mt-5 rounded-lg border border-indigo-200 bg-indigo-50/60 p-4">
                <p className="text-xs font-semibold text-indigo-900">Administrator Notes</p>
                <p className="mt-1 text-sm text-slate-800">{complaint.adminRemarks}</p>
              </div>
            ) : null}
          </div>

          {/* Reported Photograph */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              Reported Issue Photograph
            </h3>
            {complaint.imageDataUrl ? (
              <img
                src={complaint.imageDataUrl}
                alt={`Reported issue for ${complaint.complaintId}`}
                className="mt-3 max-h-[380px] w-auto rounded-lg border border-slate-200 object-contain bg-slate-50"
              />
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 flex items-center gap-3 text-sm text-slate-500">
                <ImageOff className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>No photograph attached by the student.</span>
              </div>
            )}
          </div>

          {/* Before / After Photo Comparison Slider */}
          {complaint.imageDataUrl && latestPhotoReport?.completionImageDataUrl ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 font-display">
                  Before &amp; After Comparison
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

          {/* Submitted Completion Reports */}
          {reports.length > 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 font-display">
                Submitted Completion Reports ({reports.length})
              </h3>
              {reports.map((report) => (
                <div
                  key={report.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <VerificationLabel status={report.verificationStatus} />
                    <span className="text-xs text-slate-500 tabular-nums">
                      Submitted {formatTimestamp(report.submittedAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">
                    {report.workDescription}
                  </p>
                  {report.completionImageDataUrl ? (
                    <img
                      src={report.completionImageDataUrl}
                      alt="Submitted completion evidence"
                      className="max-h-64 w-auto rounded-lg border border-slate-200 object-contain bg-white"
                    />
                  ) : null}
                  {report.verificationRemarks ? (
                    <div className="rounded-md border border-slate-200 bg-white p-3 text-xs">
                      <p className="font-semibold text-slate-700">
                        Admin Verification Remarks ({report.verifiedByName || 'Admin'})
                      </p>
                      <p className="mt-1 text-slate-600">{report.verificationRemarks}</p>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {/* History */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-slate-900 font-display">Work History</h3>
            <div className="mt-4 space-y-3">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">
                      {entry.previousStatus} &rarr; {entry.newStatus}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{entry.updatedByName}</p>
                  {entry.remark ? (
                    <p className="mt-1.5 text-xs text-slate-800">{entry.remark}</p>
                  ) : null}
                </div>
              ))}
              <div className="border border-slate-200 rounded-lg p-3.5 bg-white text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Assigned to you
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {formatTimestamp(complaint.assignedAt ?? complaint.createdAt)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Staff Actions */}
        <aside className="lg:col-span-5 space-y-6">
          {isResolved ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                Verified &amp; Resolved
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-emerald-800">
                This complaint has been verified and closed by an administrator. No further work updates are needed.
              </p>
            </div>
          ) : (
            <>
              {/* Accept Assignment Card */}
              {complaint.status === 'Pending' ? (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                    New Assignment
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Accept this complaint to move its status to <strong>In Progress</strong> and notify the student that maintenance work has begun.
                  </p>
                  <button
                    type="button"
                    disabled={accepting}
                    onClick={() => void handleAccept()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-60"
                  >
                    {accepting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Wrench className="h-4 w-4" aria-hidden="true" />
                    )}
                    {accepting ? 'Accepting...' : 'Accept Assignment & Start Work'}
                  </button>
                </div>
              ) : null}

              {/* Progress Remarks Card */}
              <form
                onSubmit={handleProgressSubmit}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-slate-900 font-display">
                  Add Work Progress Remark
                </h3>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.REMARK_MAX}
                  value={progressRemark}
                  onChange={(e) => setProgressRemark(e.target.value)}
                  placeholder="Share inspection findings, spare parts ordered, or estimated completion..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
                <button
                  type="submit"
                  disabled={savingProgress}
                  className="w-full py-2 px-4 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-60"
                >
                  {savingProgress ? 'Saving Remark...' : 'Post Progress Update'}
                </button>
              </form>

              {/* Submit Completion Report Card */}
              <form
                onSubmit={handleReportSubmit}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-display flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-sky-700" aria-hidden="true" />
                    Submit Completion Report
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    Submitting sets the status to <strong>Awaiting Verification</strong>. Only an administrator can verify your work and mark the complaint as Resolved.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="work-desc"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Work Completed Description *
                  </label>
                  <textarea
                    id="work-desc"
                    rows={3}
                    required
                    maxLength={FIELD_LIMITS.WORK_DESC_MAX}
                    value={workDescription}
                    onChange={(e) => setWorkDescription(e.target.value)}
                    placeholder="Explain the repair performed, materials replaced, and confirmation that the hazard is resolved..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Completion Photograph (Compressed JPEG, Free Firestore Storage)
                  </label>
                  <label className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-5 cursor-pointer transition-colors">
                    {compressing ? (
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Compressing photo...
                      </div>
                    ) : (
                      <>
                        <Camera className="h-6 w-6 text-slate-400" aria-hidden="true" />
                        <span className="mt-1.5 text-xs font-medium text-slate-700">
                          {completionImageDataUrl
                            ? 'Replace completion photo'
                            : 'Upload after-repair photo'}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Auto-compressed to &le; 300 KB
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => void handlePhotoChange(e)}
                    />
                  </label>

                  {completionImageDataUrl ? (
                    <div className="mt-3 space-y-1.5">
                      <img
                        src={completionImageDataUrl}
                        alt="Completion preview"
                        className="max-h-48 w-auto rounded-lg border border-slate-200 object-contain"
                      />
                      <p className="text-[11px] text-slate-500 font-mono">
                        Compressed size: {formatBytes(completionImageSize)}
                      </p>
                    </div>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={submittingReport || compressing}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg disabled:opacity-60"
                >
                  {submittingReport ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  {submittingReport
                    ? 'Submitting Report...'
                    : 'Submit for Admin Verification'}
                </button>
              </form>
            </>
          )}
        </aside>
      </div>
    </DashboardLayout>
  );
}
