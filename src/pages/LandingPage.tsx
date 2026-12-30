import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Droplets,
  ExternalLink,
  FileSearch,
  Layers,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../context/AuthContext';
import { CampusMap } from '../components/CampusMap';
import { CAMPUS_INFO } from '../utils/campusConfig';

export function LandingPage() {
  const { firebaseUser, profile } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const primaryHref = firebaseUser
    ? profile?.role === 'admin'
      ? '/admin/dashboard'
      : profile?.role === 'maintenance'
        ? '/maintenance/dashboard'
        : '/student/report'
    : '/register';

  const primaryLabel = firebaseUser
    ? profile?.role === 'admin'
      ? 'Open Admin Console'
      : profile?.role === 'maintenance'
        ? 'Open Staff Workspace'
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
                {CAMPUS_INFO.name} &middot; Smart Maintenance Portal
              </p>
              <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12] font-display text-balance">
                Report campus issues. Verify every resolution.
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                CampusEye connects students, administrators, and maintenance teams with QR-code reporting, interactive campus heatmaps, &ldquo;Me Too&rdquo; priority upvoting, and before/after photo-verified repairs.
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
                  to="/map"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <MapPin className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  Explore Campus Map
                </Link>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <span>QR Code Reporting</span>
                <span aria-hidden="true">·</span>
                <span>Live Heatmap &amp; Pins</span>
                <span aria-hidden="true">·</span>
                <span>Before / After Slider</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm relative">
                {!heroImgFailed ? (
                  <img
                    src="/assets/aistudio/image_d316f8b3.png"
                    alt="VTU Regional Campus Kalaburagi showing the library dome, central courtyard pond, walkways, and main academic building"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-slate-800 via-indigo-900 to-slate-900 flex flex-col items-center justify-center p-8 text-center text-white">
                    <Building2 className="h-12 w-12 text-indigo-300 mb-3" aria-hidden="true" />
                    <p className="text-base font-semibold">CampusEye Maintenance Portal</p>
                    <p className="mt-1 text-xs text-slate-300 max-w-xs">
                      Centralized reporting, dispatch, and verification for campus facilities.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Categories */}
      <section className="py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 font-display text-balance">
              Four core campus issue categories
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every submission captures the location, severity level, compressed photograph, and supporting context so administrators can assign the right maintenance department immediately.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-xl bg-white border border-slate-200 p-5 hover:border-indigo-200 transition-colors">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Garbage accumulation
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Overflowing bins, uncollected waste piles, and sanitation hotspots routed to Sanitation &amp; Housekeeping.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5 hover:border-indigo-200 transition-colors">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Road pothole
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Broken pavement, sunken footpaths, and roadway hazards routed to Civil &amp; Road Maintenance.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5 hover:border-indigo-200 transition-colors">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Droplets className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Water leakage
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Leaking drinking fountains, burst supply lines, and corridor waterlogging routed to Plumbing.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-5 hover:border-indigo-200 transition-colors">
              <div className="h-10 w-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <Wrench className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Damaged equipment
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                Broken benches, faulty lighting, lab fixtures, and electrical fittings routed to Electrical or General Maintenance.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section className="py-14 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 font-display text-balance">
              Accountable end-to-end maintenance workflow
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every complaint flows through structured checks, department dispatch, and independent admin verification before it is closed.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="border-t-2 border-indigo-700 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Camera className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>01. Smart Capture &amp; AI Assist</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Photos are compressed client-side to JPEG. Optional Gemini vision suggests a category while students always keep full manual control.
              </p>
            </div>

            <div className="border-t-2 border-slate-300 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileSearch className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>02. Duplicate &amp; Priority Checks</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                TF-IDF cosine similarity flags possible duplicates (&ge;70%) and computes a transparent 0–100 priority score combining severity and cluster count.
              </p>
            </div>

            <div className="border-t-2 border-slate-300 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Wrench className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>03. Dispatch &amp; Repair Proof</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Admins assign active department staff. Technicians accept jobs, post progress updates, and submit after-repair photos for verification.
              </p>
            </div>

            <div className="border-t-2 border-slate-300 pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>04. Verified Closure &amp; Analytics</span>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Complaints close only after admin approval. Interactive dashboards track resolution rates, location hotspots, SLA breaches, and staff throughput.
              </p>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-700 shrink-0" aria-hidden="true" />
              <span>
                Strict role separation enforced in Cloud Firestore Security Rules: public sign-ups are always students; only admins can provision staff or approve resolutions.
              </span>
            </div>
            <Link
              to="/admin/login"
              className="font-semibold text-indigo-700 hover:underline whitespace-nowrap"
            >
              Administrator Portal &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* VTU Regional Campus Kalaburagi Location & Contact */}
      <section className="py-14 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold tracking-wide text-indigo-700">
                Campus Directory &amp; Location
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 font-display text-balance">
                {CAMPUS_INFO.name}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {CAMPUS_INFO.address}
              </p>
              <p className="text-xs text-slate-500">
                Landmark: {CAMPUS_INFO.landmark}
              </p>

              <ul className="pt-2 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-indigo-700 shrink-0" aria-hidden="true" />
                  <span>{CAMPUS_INFO.officeHours}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 text-indigo-700 shrink-0" aria-hidden="true" />
                  <span>{CAMPUS_INFO.phones.join(' / ')}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-indigo-700 shrink-0" aria-hidden="true" />
                  <span>
                    {CAMPUS_INFO.emails.regionalOffice} (Regional Office) &middot;{' '}
                    {CAMPUS_INFO.emails.alternate}
                  </span>
                </li>
              </ul>

              <div className="pt-3 flex flex-wrap items-center gap-3">
                <Link
                  to="/map"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Full Heatmap
                </Link>
                <a
                  href={CAMPUS_INFO.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  Google Maps
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
                <CampusMap
                  mode="explore"
                  heightClass="h-[300px]"
                  items={[]}
                  compact={true}
                  showHeatmapDefault={false}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
