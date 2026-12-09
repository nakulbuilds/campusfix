import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  SearchCheck,
  Settings,
  ShieldCheck,
  User as UserIcon,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from '../components/Logo';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: number;
}

export function DashboardLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, demoMode, unreadNotifications, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const studentNav: NavItem[] = [
    { label: 'Overview', to: '/student', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Report an Issue', to: '/student/report', icon: <PlusCircle className="h-4 w-4" /> },
    { label: 'My Complaints', to: '/student/complaints', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Track Status', to: '/student/track', icon: <SearchCheck className="h-4 w-4" /> },
    {
      label: 'Notifications',
      to: '/notifications',
      icon: <Bell className="h-4 w-4" />,
      badge: unreadNotifications,
    },
    { label: 'Profile', to: '/profile', icon: <UserIcon className="h-4 w-4" /> },
  ];

  const adminNav: NavItem[] = [
    { label: 'Overview', to: '/admin', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'All Complaints', to: '/admin/complaints', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Manage Reports', to: '/admin/manage', icon: <ShieldCheck className="h-4 w-4" /> },
    { label: 'Assign Staff', to: '/admin/assign', icon: <Wrench className="h-4 w-4" /> },
    { label: 'Staff Management', to: '/admin/staff', icon: <Users className="h-4 w-4" /> },
    { label: 'Campus Analytics', to: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'Reports', to: '/admin/reports', icon: <FileSpreadsheet className="h-4 w-4" /> },
    { label: 'Settings', to: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const staffNav: NavItem[] = [
    { label: 'Assigned Tasks', to: '/staff', icon: <Wrench className="h-4 w-4" /> },
    { label: 'In Progress', to: '/staff/in-progress', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Completed', to: '/staff/completed', icon: <SearchCheck className="h-4 w-4" /> },
    {
      label: 'Notifications',
      to: '/notifications',
      icon: <Bell className="h-4 w-4" />,
      badge: unreadNotifications,
    },
    { label: 'Profile', to: '/profile', icon: <UserIcon className="h-4 w-4" /> },
  ];

  const navItems =
    user.role === 'admin' ? adminNav : user.role === 'staff' ? staffNav : studentNav;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (to: string) => {
    if (to === '/student' || to === '/admin' || to === '/staff') {
      return location.pathname === to;
    }
    return location.pathname.startsWith(to);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200/80">
      <div>
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <Logo />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3 py-4">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {user.role === 'admin'
              ? 'Administration'
              : user.role === 'staff'
              ? 'Maintenance Ops'
              : 'Student Portal'}
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-[#EAF2FF] text-[#14213D] shadow-2xs ring-1 ring-[#3478F6]/20'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-[#14213D]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={active ? 'text-[#3478F6]' : 'text-slate-400'}>{item.icon}</span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-[#3478F6] px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-slate-100 p-3 space-y-2">
        <div className="flex items-center gap-3 rounded-xl bg-[#F8FAFC] px-3 py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#14213D] text-xs font-bold text-white">
            {user.name
              .split(' ')
              .map((p) => p[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#14213D]">{user.name}</p>
            <p className="truncate text-[11px] text-slate-500 capitalize">
              {user.department ? user.department : user.role}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-[#EF4444] transition"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {SidebarContent}
      </aside>

      {/* Mobile/Tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw]">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-semibold text-[#14213D]">
                {title}
              </h1>
              {subtitle && <p className="hidden sm:block truncate text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {demoMode && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#EAF2FF] px-3 py-1 text-xs font-medium text-[#14213D] ring-1 ring-blue-200/80">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3478F6]" />
                Demo Mode
              </span>
            )}
            <Link
              to="/notifications"
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-[#14213D] transition"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </Link>
            {actions}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
