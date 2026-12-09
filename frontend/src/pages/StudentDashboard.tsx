import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Clock3,
  Plus,
  Search,
  Wrench,
} from 'lucide-react';
import { CampusPulse } from '../components/CampusPulse';
import { CategoryChip, PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { EmptyState, SkeletonCard, SkeletonTable } from '../components/UIStates';
import { useAuth } from '../contexts/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api } from '../services/api';
import type { CampusPulseData, Complaint } from '../types';
import { COMPLAINT_CATEGORIES, formatShortDate, getGreeting } from '../utils/format';

export function StudentDashboard({ view = 'overview' }: { view?: 'overview' | 'complaints' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [pulse, setPulse] = useState<CampusPulseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const [listData, pulseData] = await Promise.all([
          api.complaints.list({
            search: search || undefined,
            status: statusFilter || undefined,
            category: categoryFilter || undefined,
          }),
          view === 'overview' ? api.complaints.pulse() : Promise.resolve(null),
        ]);
        if (mounted) {
          setComplaints(listData);
          if (pulseData) setPulse(pulseData);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [search, statusFilter, categoryFilter, view]);

  const totalCount = complaints.length;
  const pendingCount = complaints.filter((c) => c.status === 'submitted').length;
  const inProgressCount = complaints.filter((c) =>
    ['acknowledged', 'assigned', 'in_progress'].includes(c.status)
  ).length;
  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;

  const recentList = view === 'overview' ? complaints.slice(0, 6) : complaints;

  return (
    <DashboardLayout
      title={view === 'overview' ? `${getGreeting()} Let's make your campus better.` : 'My Complaints'}
      subtitle={
        view === 'overview'
          ? `Welcome back, ${user?.name || 'Student'}. Track your reported campus issues below.`
          : 'Search, filter, and open any complaint to view its live progress timeline.'
      }
      actions={
        <Link
          to="/student/report"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478F6] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-600 transition"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Report New Issue</span>
          <span className="sm:hidden">Report</span>
        </Link>
      }
    >
      {view === 'overview' && (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 mb-6">
            {loading ? (
              [0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)
            ) : (
              <>
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Total Complaints</span>
                    <ClipboardList className="h-4 w-4 text-[#14213D]" />
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
                    {totalCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Submitted by you</p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Pending</span>
                    <Clock3 className="h-4 w-4 text-[#F59E0B]" />
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
                    {pendingCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Awaiting acknowledgement</p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>In Progress</span>
                    <Wrench className="h-4 w-4 text-[#3478F6]" />
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
                    {inProgressCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Assigned or actively repaired</p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Resolved</span>
                    <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
                    {resolvedCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Completed & verified</p>
                </div>
              </>
            )}
          </div>

          <div className="mb-6">
            <CampusPulse data={pulse} loading={loading} compact />
          </div>
        </>
      )}

      {/* Search & Filters (always available on My Complaints, subtle header on Overview) */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div>
            <h2 className="text-base font-semibold text-[#14213D]">
              {view === 'overview' ? 'Recent Complaints' : 'All Your Reported Issues'}
            </h2>
            <p className="text-xs text-slate-500">
              Click any complaint to inspect its 5-stage progress timeline and update history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, title, room..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-8 pr-3 py-2 text-xs text-[#14213D] focus:border-[#3478F6] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D] focus:border-[#3478F6] focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="submitted">Submitted</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="assigned">Assigned</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
            {view === 'complaints' && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D] focus:border-[#3478F6] focus:outline-none"
              >
                <option value="">All categories</option>
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-4">
            <SkeletonTable rows={4} />
          </div>
        ) : recentList.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ClipboardList className="h-5 w-5" />}
              title="No matching complaints found"
              description="Try clearing your search filters or report a new campus issue."
              action={
                <Link
                  to="/student/report"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478F6] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" /> Report New Issue
                </Link>
              }
            />
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">Complaint ID</th>
                    <th className="px-5 py-3">Issue Title</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Location</th>
                    <th className="px-5 py-3">Submitted</th>
                    <th className="px-5 py-3">Priority</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentList.map((item) => (
                    <tr
                      key={item.complaint_id}
                      onClick={() => navigate(`/student/track/${item.complaint_id}`)}
                      className="cursor-pointer hover:bg-[#F8FAFC] transition"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#3478F6] whitespace-nowrap">
                        {item.complaint_id}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-[#14213D] max-w-xs truncate">
                        {item.title}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <CategoryChip category={item.category} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {item.location}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatShortDate(item.created_at)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <PriorityBadge priority={item.priority} />
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {recentList.map((item) => (
                <button
                  key={item.complaint_id}
                  type="button"
                  onClick={() => navigate(`/student/track/${item.complaint_id}`)}
                  className="w-full text-left p-4 hover:bg-slate-50 transition space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#3478F6]">
                      {item.complaint_id}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-sm font-semibold text-[#14213D]">{item.title}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <CategoryChip category={item.category} />
                    <PriorityBadge priority={item.priority} />
                    <span>{item.location}</span>
                    <span>· {formatShortDate(item.created_at)}</span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {view === 'overview' && complaints.length > 6 && (
          <div className="border-t border-slate-100 bg-[#F8FAFC] px-5 py-3 text-right">
            <Link
              to="/student/complaints"
              className="text-xs font-semibold text-[#3478F6] hover:underline"
            >
              View all {complaints.length} complaints →
            </Link>
          </div>
        )}
      </div>

      {/* Prominent Floating Report Button on Mobile/Tablet */}
      <Link
        to="/student/report"
        className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-[#3478F6] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#3478F6]/30 hover:bg-blue-600 transition md:hidden"
      >
        <Plus className="h-4 w-4" />
        Report New Issue
      </Link>
    </DashboardLayout>
  );
}
