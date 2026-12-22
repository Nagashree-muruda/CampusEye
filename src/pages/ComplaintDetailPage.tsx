import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Clock,
  ImageOff,
  MapPin,
  ShieldAlert,
  User,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchComplaintByDocId,
  fetchStatusHistory,
  updateComplaintStatus,
} from '../services/complaintService';
import { calculatePriorityScore } from '../services/priorityService';
import {
  FIELD_LIMITS,
  type Complaint,
  type ComplaintStatus,
  type StatusHistoryEntry,
} from '../types';
import { formatCategoryLabel, formatTimestamp } from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';
import { PageLoadingState } from '../components/LoadingSkeleton';

interface ComplaintDetailPageProps {
  mode: 'student' | 'admin';
}

export function ComplaintDetailPage({ mode }: ComplaintDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');

  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('Pending');
  const [adminRemark, setAdminRemark] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);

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

      const historyRows = await fetchStatusHistory(docData.id, docData.userId, isAdmin);
      setHistory(historyRows);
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
  }, [id, profile]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAdminUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!complaint || !profile || profile.role !== 'admin') return;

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
    complaint.duplicateMatches.length
  );

  return (
    <DashboardLayout
      title={complaint.complaintId}
      breadcrumb={
        mode === 'admin'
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

            {complaint.adminRemarks ? (
              <div className="mt-5 rounded-lg border border-indigo-200 bg-indigo-50/60 p-4">
                <p className="text-xs font-semibold text-indigo-900">
                  Latest Administrator Remarks
                </p>
                <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                  {complaint.adminRemarks}
                </p>
              </div>
            ) : null}
          </div>

          {/* Photograph Evidence */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              Uploaded Photograph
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
              Status History
            </h3>
            <div className="mt-4 space-y-4">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="border border-slate-200 rounded-lg p-4 bg-slate-50/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900">
                      {entry.previousStatus} &rarr; {entry.newStatus}
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Updated by {entry.updatedByName}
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
          {/* Admin Status Update Form */}
          {mode === 'admin' && profile?.role === 'admin' ? (
            <form
              onSubmit={handleAdminUpdate}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900 font-display">
                Update Complaint Status
              </h3>

              <div>
                <label htmlFor="admin-status" className="block text-xs font-medium text-slate-700">
                  New Status
                </label>
                <select
                  id="admin-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>

              <div>
                <label htmlFor="admin-remark" className="block text-xs font-medium text-slate-700">
                  Administrator Remarks
                </label>
                <textarea
                  id="admin-remark"
                  rows={3}
                  maxLength={FIELD_LIMITS.REMARK_MAX}
                  value={adminRemark}
                  onChange={(e) => setAdminRemark(e.target.value)}
                  placeholder="Note maintenance team assigned, inspection findings, or resolution notes..."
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
          ) : null}

          {/* Priority Explanation Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-bold text-slate-900 font-display">
              Priority Score Breakdown
            </h3>
            <div className="mt-3 flex items-center justify-between">
              <SeverityLabel severity={complaint.priorityLabel} score={complaint.priorityScore} />
              <span className="text-xs text-slate-500">
                Severity: {complaint.severity}
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              {priorityBreakdown.explanation}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Decision-support indicator only; administrators retain full triage authority.
            </p>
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
    </DashboardLayout>
  );
}
