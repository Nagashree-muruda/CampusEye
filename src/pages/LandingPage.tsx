import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Droplets,
  FileSearch,
  Layers,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { firebaseUser, profile } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const primaryHref = firebaseUser
    ? profile?.role === 'admin'
      ? '/admin/dashboard'
      : '/student/report'
    : '/register';

  const primaryLabel = firebaseUser
    ? profile?.role === 'admin'
      ? 'Open Admin Console'
      : 'Report a Problem'
    : 'Register as Student';

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-indigo-700">
                Smart Campus Maintenance Operations
              </p>
              <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12] font-display text-balance">
                Report campus maintenance issues with transparent triage.
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                CampusEye connects students and facility administrators in one accountable workspace—combining compressed photo reporting, optional AI category suggestions, local duplicate detection, and rule-based priority scoring.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={primaryHref}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {primaryLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/track"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Track Complaint ID
                </Link>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <span>Email &amp; Password Auth</span>
                <span aria-hidden="true">·</span>
                <span>Role-Scoped Firestore Rules</span>
                <span aria-hidden="true">·</span>
                <span>Full Status Audit Trail</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm relative">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/campus_hero_courtyard_1797573493196.jpg"
                    alt="Modern university campus courtyard with paved walkways and academic buildings"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-slate-800 via-indigo-900 to-slate-900 flex flex-col items-center justify-center p-8 text-center text-white">
                    <Building2 className="h-12 w-12 text-indigo-300 mb-3" aria-hidden="true" />
                    <p className="text-base font-semibold">CampusEye Maintenance Portal</p>
                    <p className="mt-1 text-xs text-slate-300 max-w-xs">
                      Centralized reporting and resolution workflow for campus facilities.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Categories */}
      <section className="py-14 lg:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 font-display">
              Four core campus issue categories
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every submission captures the location, severity level, compressed photograph, and supporting context so maintenance staff can dispatch the right team quickly.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Garbage accumulation
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Overflowing bins, uncollected waste piles, and sanitation hotspots across academic blocks or hostels.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Road pothole
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Broken pavement, sunken footpaths, and roadway hazards around campus gates and parking zones.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Droplets className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Water leakage
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Leaking drinking fountains, burst supply lines, restroom pipe drips, and corridor waterlogging.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Wrench className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Damaged campus equipment
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Broken benches, faulty corridor lighting, damaged lab fixtures, doors, or electrical fittings.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section className="py-14 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 font-display">
              How CampusEye processes each report
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              Automated checks assist students and administrators without ever silently rejecting a complaint or hiding how priority was calculated.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="border-t-2 border-indigo-700 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Camera className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>01. Photo Compression &amp; AI Assist</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Uploaded photos are compressed in your browser to JPEG (150–250 KB target). Gemini vision suggests a category when available, while you keep final control.
              </p>
            </div>

            <div className="border-t-2 border-slate-300 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileSearch className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>02. Local Similarity Detection</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                A browser-side TF-IDF cosine similarity engine checks existing campus summaries for possible duplicates above 70% similarity and warns before submission.
              </p>
            </div>

            <div className="border-t-2 border-slate-300 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>03. Transparent Priority Score</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Rule-based scoring (0–100) combines declared severity with verified similar report counts—giving admins an explainable decision-support score.
              </p>
            </div>

            <div className="border-t-2 border-slate-300 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>04. Auditable Resolution</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Every complaint receives a unique ID (CE-YYYY-NNNN). Status changes and admin remarks are recorded in an immutable audit timeline.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
