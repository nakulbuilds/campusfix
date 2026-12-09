import { Calendar, Mail, ShieldCheck, Wrench } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { formatDateTime } from '../utils/format';

export function ProfilePage() {
  const { user, demoMode } = useAuth();
  if (!user) return null;

  return (
    <DashboardLayout title="Profile & Account" subtitle="Your identity, role permissions, and environment status">
      <div className="max-w-2xl space-y-6">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#14213D] text-lg font-bold text-white">
              {user.name
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#14213D]">{user.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2FF] px-2.5 py-0.5 text-xs font-semibold capitalize text-[#14213D]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3478F6]" />
                  {user.role}
                </span>
                {user.department && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    <Wrench className="h-3 w-3" />
                    {user.department}
                  </span>
                )}
              </div>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Mail className="h-3.5 w-3.5" /> Email Address
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#14213D]">{user.email}</dd>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Calendar className="h-3.5 w-3.5" /> Member Since
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#14213D]">
                {formatDateTime(user.created_at)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h3 className="text-sm font-semibold text-[#14213D]">Environment & Authorization</h3>
          <p className="mt-1.5 text-sm text-slate-600">
            {demoMode
              ? 'Running in Demo Mode with local SQLite persistence and server-enforced JWT role checks. No external institutional credentials are exposed.'
              : 'Connected to production Firebase Authentication and Cloud Firestore rules.'}
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
