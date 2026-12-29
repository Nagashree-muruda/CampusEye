import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Search } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { findComplaintByHumanId } from '../services/complaintService';
import type { Complaint } from '../types';
import { formatCategoryLabel, formatTimestamp } from '../utils/formatters';
import { SeverityLabel, StatusLabel } from '../components/StatusIndicator';

export function TrackComplaintPage() {
  const { firebaseUser, profile, authReady } = useAuth();
  const navigate = useNavigate();

  const [complaintIdInput, setComplaintIdInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<Complaint | null>(null);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const trimmed = complaintIdInput.trim().toUpperCase();
    if (!trimmed) {
      setErrorMsg('Please enter a Complaint ID (for example, CE-2026-0001).');
      return;
    }

    setErrorMsg('');
    setSearching(true);
    setSearchedOnce(true);
    try {
      const found = await findComplaintByHumanId(trimmed, profile);
      setResult(found);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to look up that complaint right now.'
      );
      setResult(null);
    } finally {
      setSearching(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-2xl mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900 font-display">
            Track Complaint Status
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Look up a campus complaint by its unique tracking identifier (e.g.,{' '}
            <span className="font-mono text-slate-800">CE-2026-0001</span>).
          </p>

          {authReady && !firebaseUser ? (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex items-start gap-3">
                <LockKeyhole className="h-5 w-5 text-indigo-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Authentication required for complaint privacy
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    To protect student identities, USN numbers, and uploaded photographs, complaint tracking is restricted to signed-in account holders. Students view their own complaints, maintenance staff view assigned complaints, and administrators inspect all campus records.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Link
                      to="/login"
                      state={{ from: '/track' }}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
                    >
                      Sign In to Track
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/register"
                      className="inline-flex items-center px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                    >
                      Register Student Account
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              <form onSubmit={handleLookup} className="mt-6 flex flex-col sm:flex-row gap-3">
                <div className="flex-1 relative">
                  <Search
                    className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    aria-label="Complaint Tracking ID"
                    value={complaintIdInput}
                    onChange={(e) => setComplaintIdInput(e.target.value)}
                    placeholder="Enter Complaint ID (e.g. CE-2026-0001)"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching || !profile}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {searching ? 'Searching...' : 'Look Up'}
                </button>
              </form>

              {errorMsg ? (
                <p role="alert" className="mt-3 text-sm text-rose-700">
                  {errorMsg}
                </p>
              ) : null}

              {searchedOnce && !searching && !result && !errorMsg ? (
                <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  No matching complaint found under your account permissions for{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {complaintIdInput.trim().toUpperCase()}
                  </span>
                  . Students can only look up complaints they submitted, and maintenance staff can only look up complaints assigned to them.
                </div>
              ) : null}

              {result ? (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-slate-500">{result.complaintId}</p>
                      <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                        {result.title}
                      </h2>
                    </div>
                    <StatusLabel status={result.status} />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>{formatCategoryLabel(result.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{result.location}</span>
                    <span aria-hidden="true">·</span>
                    <span>Submitted {formatTimestamp(result.createdAt)}</span>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-4 pt-4 border-t border-slate-200">
                    <SeverityLabel severity={result.priorityLabel} score={result.priorityScore} />
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          profile?.role === 'admin'
                            ? `/admin/complaint/${result.id}`
                            : profile?.role === 'maintenance'
                              ? `/maintenance/complaint/${result.id}`
                              : `/student/complaint/${result.id}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:text-indigo-800"
                    >
                      View Full Details
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
