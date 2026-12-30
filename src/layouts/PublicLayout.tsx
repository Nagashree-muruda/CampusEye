import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Menu, Phone, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CAMPUS_INFO } from '../utils/campusConfig';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { firebaseUser, profile } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const dashboardHref =
    profile?.role === 'admin'
      ? '/admin/dashboard'
      : profile?.role === 'maintenance'
        ? '/maintenance/dashboard'
        : '/student/dashboard';

  const ctaHref = firebaseUser
    ? profile?.role === 'admin'
      ? '/admin/complaints'
      : profile?.role === 'maintenance'
        ? '/maintenance/my-assignments'
        : '/student/report'
    : '/student/report';

  const ctaLabel =
    profile?.role === 'admin'
      ? 'Review Queue'
      : profile?.role === 'maintenance'
        ? 'My Assignments'
        : 'Report Issue';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            CampusEye
          </Link>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <Link
              to="/"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </Link>
            <Link
              to="/map"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Campus Map
            </Link>
            <Link
              to="/track"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Track Complaint
            </Link>
            {firebaseUser ? (
              <Link
                to={dashboardHref}
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Register
                </Link>
              </>
            )}
          </nav>

          {/* Zone 3: Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={ctaHref}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {ctaLabel}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Overview
            </Link>
            <Link
              to="/map"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Campus Map
            </Link>
            <Link
              to="/track"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Track Complaint
            </Link>
            {firebaseUser ? (
              <Link
                to={dashboardHref}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-indigo-700 bg-indigo-50"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Student Registration
                </Link>
                <Link
                  to="/admin/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Admin Login
                </Link>
              </>
            )}
          </div>
        ) : null}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-900 text-slate-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-800">
            {/* Brand Column */}
            <div className="md:col-span-5 space-y-2.5">
              <Link
                to="/"
                className="text-lg font-bold tracking-tight text-white font-display"
              >
                CampusEye
              </Link>
              <p className="text-xs font-medium text-indigo-300">
                {CAMPUS_INFO.name}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                Smart campus maintenance reporting, live issue heatmaps, and photo-verified repairs for students and staff.
              </p>
            </div>

            {/* Quick Links */}
            <div className="md:col-span-3 space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Quick Links
              </h2>
              <ul className="space-y-2 text-xs text-slate-400">
                <li>
                  <Link to="/map" className="hover:text-white transition-colors">
                    Campus Map
                  </Link>
                </li>
                <li>
                  <Link to="/track" className="hover:text-white transition-colors">
                    Track Complaint
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-white transition-colors">
                    Student &amp; Staff Login
                  </Link>
                </li>
                <li>
                  <Link to="/admin/login" className="hover:text-indigo-300 transition-colors">
                    Admin Portal
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact Column */}
            <div className="md:col-span-4 space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Campus Office
              </h2>
              <ul className="space-y-2 text-xs text-slate-400">
                <li className="flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 text-indigo-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">
                    208, Shabad Nagar Rd, Kusnoor Rd, Rajapur, Kalaburagi 585105
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                  <span>{CAMPUS_INFO.phones.join(' / ')}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                  <span>{CAMPUS_INFO.emails.regionalOffice}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
            <p>&copy; {new Date().getFullYear()} CampusEye &middot; {CAMPUS_INFO.shortName}</p>
            <p>Mon–Sat, 10:00 AM – 5:30 PM</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
