import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  QrCode,
  Search,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NotificationBell } from '../components/NotificationBell';

interface DashboardLayoutProps {
  title: string;
  breadcrumb?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function DashboardLayout({
  title,
  breadcrumb,
  actions,
  children,
}: DashboardLayoutProps) {
  const { profile, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isAdmin = profile?.role === 'admin';
  const isMaintenance = profile?.role === 'maintenance';

  const navItems = isAdmin
    ? [
        { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
        { to: '/admin/complaints', label: 'All Complaints', icon: ClipboardList },
        { to: '/admin/staff', label: 'Maintenance Staff', icon: Users },
        { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
        { to: '/map', label: 'Campus Map', icon: MapPin },
        { to: '/admin/qr-codes', label: 'QR Codes', icon: QrCode },
        { to: '/track', label: 'Lookup by ID', icon: Search },
      ]
    : isMaintenance
      ? [
          { to: '/maintenance/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/maintenance/my-assignments', label: 'My Assignments', icon: Wrench },
          { to: '/map', label: 'Campus Map', icon: MapPin },
          { to: '/track', label: 'Lookup Assigned ID', icon: Search },
        ]
      : [
          { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/student/report', label: 'Report Problem', icon: FilePlus2 },
          { to: '/student/my-complaints', label: 'My Complaints', icon: ClipboardList },
          { to: '/map', label: 'Campus Map', icon: MapPin },
          { to: '/track', label: 'Track by ID', icon: Search },
        ];

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await signOut();
      showToast({
        title: 'Signed out',
        description: 'Your session has been closed securely.',
        variant: 'info',
      });
      navigate(isAdmin ? '/admin/login' : '/login');
    } catch {
      showToast({
        title: 'Sign out failed',
        description: 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSigningOut(false);
      setConfirmLogout(false);
    }
  };

  const portalLabel = isAdmin
    ? 'Administrator Portal'
    : isMaintenance
      ? 'Maintenance Portal'
      : 'Student Portal';

  const portalSubId = isAdmin
    ? profile?.email
    : isMaintenance
      ? `${profile?.employeeId || profile?.studentId} · ${profile?.department || 'Maintenance'}`
      : profile?.studentId;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
        <Link
          to="/"
          className="text-lg font-bold tracking-tight text-white font-display whitespace-nowrap"
        >
          CampusEye
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-slate-800">
        <p className="text-xs font-medium text-slate-400">{portalLabel}</p>
        <p className="mt-1 text-sm font-semibold text-white truncate">
          {profile?.fullName || 'Campus User'}
        </p>
        <p className="mt-0.5 text-xs text-slate-400 font-mono truncate">
          {portalSubId}
        </p>
      </div>

      <nav aria-label="Workspace Navigation" className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2">
        {isAdmin ? (
          <div className="px-3 py-2 rounded-lg bg-slate-800/70 text-xs text-slate-300 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Verified Admin Role</span>
          </div>
        ) : isMaintenance ? (
          <div className="px-3 py-2 rounded-lg bg-slate-800/70 text-xs text-slate-300 flex items-center gap-2">
            <Wrench className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Active Staff Account</span>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {breadcrumb ? (
                <p className="text-xs text-slate-500 truncate">{breadcrumb}</p>
              ) : null}
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate font-display">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell />
            {actions ? actions : null}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of CampusEye?"
        description="You will need to sign in again with your email and password to access your dashboard."
        confirmLabel="Sign Out"
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
        loading={signingOut}
      />
    </div>
  );
}
