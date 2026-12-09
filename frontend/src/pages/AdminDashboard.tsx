import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { CampusPulse } from '../components/CampusPulse';
import { ComplaintTimeline } from '../components/ComplaintTimeline';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CategoryChip, PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { EmptyState, SkeletonCard, SkeletonTable } from '../components/UIStates';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api, ApiError, resolveMediaUrl } from '../services/api';
import type {
  CampusInsightsResponse,
  CampusPulseData,
  Complaint,
  ComplaintDetail,
  ComplaintPriority,
  ComplaintStatus,
  DuplicateCheckResult,
  StaffMember,
} from '../types';
import {
  CAMPUS_BUILDINGS,
  COMPLAINT_CATEGORIES,
  formatDateTime,
  formatShortDate,
  STATUS_LABELS,
} from '../utils/format';

export type AdminSection =
  | 'overview'
  | 'complaints'
  | 'manage'
  | 'assign'
  | 'staff'
  | 'analytics'
  | 'reports'
  | 'settings';

export function AdminDashboard({ section = 'overview' }: { section?: AdminSection }) {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [pulse, setPulse] = useState<CampusPulseData | null>(null);
  const [insights, setInsights] = useState<CampusInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  // Detail modal state
  const [selectedDetail, setSelectedDetail] = useState<ComplaintDetail | null>(null);
  const [detailDuplicates, setDetailDuplicates] = useState<DuplicateCheckResult | null>(null);
  const [statusChoice, setStatusChoice] = useState<ComplaintStatus>('acknowledged');
  const [statusNote, setStatusNote] = useState('');
  const [assignStaffId, setAssignStaffId] = useState('');
  const [assignPriority, setAssignPriority] = useState<ComplaintPriority>('medium');
  const [internalNote, setInternalNote] = useState('');
  const [noteIsInternal, setNoteIsInternal] = useState(true);

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant?: 'primary' | 'danger';
    action: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Staff creation modal
  const [newStaffOpen, setNewStaffOpen] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffDept, setNewStaffDept] = useState('Electrical & Power Systems');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPass, setNewStaffPass] = useState('Staff@123');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cList, sList, pData, iData] = await Promise.all([
        api.complaints.list(),
        api.staff.list(),
        api.complaints.pulse(),
        api.intelligence.insights(),
      ]);
      setComplaints(cList);
      setStaff(sList);
      setPulse(pData);
      setInsights(iData);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to load administrative data.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openComplaintDrawer = async (complaintId: string) => {
    try {
      const detail = await api.complaints.get(complaintId);
      setSelectedDetail(detail);
      setStatusChoice(detail.status);
      setStatusNote('');
      setAssignStaffId(detail.assigned_staff_id || staff[0]?.staff_id || '');
      setAssignPriority(detail.priority);
      setInternalNote('');

      const dup = await api.intelligence.checkDuplicates({
        title: detail.title,
        description: detail.description,
        category: detail.category,
        building: detail.building,
        room: detail.room,
      });
      setDetailDuplicates({
        ...dup,
        matches: dup.matches.filter((m) => m.complaint_id !== detail.complaint_id),
        has_potential_duplicates: dup.matches.some((m) => m.complaint_id !== detail.complaint_id),
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to load complaint details.',
      });
    }
  };

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (section === 'assign' && (c.assigned_staff_id || c.status === 'resolved')) {
        return false;
      }
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (buildingFilter && c.building !== buildingFilter) return false;
      if (statusFilter && c.status !== statusFilter) return false;
      if (priorityFilter && c.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hit =
          c.complaint_id.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          c.reporter_name.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [complaints, section, categoryFilter, buildingFilter, statusFilter, priorityFilter, search]);

  const runConfirmed = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleStatusUpdate = () => {
    if (!selectedDetail) return;
    setConfirmState({
      open: true,
      title: `Update status to "${STATUS_LABELS[statusChoice]}"?`,
      description: `This will transition ${selectedDetail.complaint_id} and notify ${selectedDetail.reporter_name}.`,
      confirmLabel: 'Confirm Status Update',
      action: async () => {
        const updated = await api.complaints.updateStatus(selectedDetail.complaint_id, {
          status: statusChoice,
          notes: statusNote,
        });
        setSelectedDetail(updated);
        setStatusNote('');
        setBanner({ type: 'success', text: `${updated.complaint_id} updated to ${STATUS_LABELS[updated.status]}.` });
        await loadAll();
      },
    });
  };

  const handleAssignStaff = () => {
    if (!selectedDetail || !assignStaffId) return;
    const targetStaff = staff.find((s) => s.staff_id === assignStaffId);
    setConfirmState({
      open: true,
      title: `Assign ${selectedDetail.complaint_id} to ${targetStaff?.name || 'Staff'}?`,
      description: `This will dispatch the ticket to ${targetStaff?.department || 'Maintenance'} and send notifications to both the technician and student.`,
      confirmLabel: 'Confirm Assignment',
      action: async () => {
        const updated = await api.complaints.assign(selectedDetail.complaint_id, {
          staff_id: assignStaffId,
          priority: assignPriority,
          notes: statusNote || undefined,
        });
        setSelectedDetail(updated);
        setStatusChoice(updated.status);
        setStatusNote('');
        setBanner({
          type: 'success',
          text: `${updated.complaint_id} assigned to ${updated.assigned_staff_name}.`,
        });
        await loadAll();
      },
    });
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail || internalNote.trim().length < 2) return;
    try {
      const updated = await api.complaints.addNote(selectedDetail.complaint_id, {
        notes: internalNote.trim(),
        is_internal: noteIsInternal,
      });
      setSelectedDetail(updated);
      setInternalNote('');
      setBanner({
        type: 'success',
        text: noteIsInternal ? 'Internal admin note recorded.' : 'Public update note sent to student.',
      });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof ApiError ? err.message : 'Failed to save note.' });
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.staff.create({
        name: newStaffName,
        department: newStaffDept,
        email: newStaffEmail,
        password: newStaffPass,
        availability: 'available',
      });
      setNewStaffOpen(false);
      setNewStaffName('');
      setNewStaffEmail('');
      setBanner({ type: 'success', text: 'New maintenance staff member added.' });
      await loadAll();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof ApiError ? err.message : 'Unable to add staff member.' });
    }
  };

  const handleToggleAvailability = (member: StaffMember, nextAvail: 'available' | 'busy' | 'off_duty') => {
    setConfirmState({
      open: true,
      title: `Change ${member.name}'s availability to ${nextAvail.replace('_', ' ')}?`,
      description: 'Administrators use availability status when dispatching new tasks.',
      confirmLabel: 'Update Availability',
      action: async () => {
        await api.staff.update(member.staff_id, { availability: nextAvail });
        setBanner({ type: 'success', text: `Updated ${member.name}'s availability.` });
        await loadAll();
      },
    });
  };

  const handleExportCsv = () => {
    const headers = [
      'Complaint ID',
      'Title',
      'Category',
      'Building',
      'Room',
      'Priority',
      'Status',
      'Reporter',
      'Assigned Staff',
      'Department',
      'Created At',
    ];
    const escape = (val: string | null | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredComplaints.map((c) =>
      [
        c.complaint_id,
        c.title,
        c.category,
        c.building,
        c.room,
        c.priority,
        c.status,
        c.reporter_name,
        c.assigned_staff_name || 'Unassigned',
        c.assigned_department || '',
        c.created_at,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusfix-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = () => {
    setConfirmState({
      open: true,
      title: 'Reset demo dataset?',
      description:
        'This restores the sample campus complaints, staff assignments, and notifications back to the initial demonstration snapshot.',
      confirmLabel: 'Reset Demo Data',
      variant: 'danger',
      action: async () => {
        await api.auth.resetDemo();
        setSelectedDetail(null);
        setBanner({ type: 'success', text: 'Demo dataset restored cleanly.' });
        await loadAll();
      },
    });
  };

  const pageTitles: Record<AdminSection, { title: string; subtitle: string }> = {
    overview: {
      title: 'Admin Operations Overview',
      subtitle: 'Monitor Campus Pulse, high-priority queues, trends, and department resolution SLA',
    },
    complaints: {
      title: 'All Complaints',
      subtitle: 'Search, filter, inspect photos, and manage every campus ticket',
    },
    manage: {
      title: 'Manage Reports & Triage',
      subtitle: 'Update statuses, check potential duplicates, and record internal audit notes',
    },
    assign: {
      title: 'Assign Staff',
      subtitle: 'Unassigned complaints awaiting technician dispatch',
    },
    staff: {
      title: 'Staff Management',
      subtitle: 'Monitor technician workload, availability, and onboard maintenance personnel',
    },
    analytics: {
      title: 'Campus Analytics & Intelligence',
      subtitle: 'Verified operational metrics paired with transparent rule-based insights',
    },
    reports: {
      title: 'Operational Reports',
      subtitle: 'Filter campus ticket logs and export structured CSV reports',
    },
    settings: {
      title: 'Platform Settings',
      subtitle: 'Environment mode, Firebase readiness, and demo sandbox controls',
    },
  };

  const highPriorityOpen = complaints.filter(
    (c) => (c.priority === 'high' || c.priority === 'critical') && c.status !== 'resolved'
  );

  return (
    <DashboardLayout
      title={pageTitles[section].title}
      subtitle={pageTitles[section].subtitle}
      actions={
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#14213D] hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#3478F6]" />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
    >
      {banner && (
        <div
          className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
              : 'border-red-200 bg-red-50 text-[#EF4444]'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* OVERVIEW SECTION */}
      {section === 'overview' && (
        <div className="space-y-6">
          {/* Top KPI Row */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
                    {pulse?.total_reported ?? complaints.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {pulse?.pending_triage ?? 0} awaiting triage
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Active Resolution</span>
                    <Wrench className="h-4 w-4 text-[#3478F6]" />
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
                    {pulse?.being_resolved ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Assigned & in progress</p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Avg Resolution Time</span>
                    <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
                    {pulse?.avg_resolution_hours ?? 0}h
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {pulse?.resolved_issues ?? 0} tickets resolved
                  </p>
                </div>

                <div className="rounded-2xl border border-red-200/80 bg-red-50/40 p-5 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-[#EF4444]">
                    <span>High-Priority Open</span>
                    <AlertOctagon className="h-4 w-4 text-[#EF4444]" />
                  </div>
                  <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#14213D] tabular-nums">
                    {highPriorityOpen.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Needs priority attention</p>
                </div>
              </>
            )}
          </div>

          <CampusPulse data={pulse} loading={loading} />

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#14213D]">Complaint Trend</h3>
                  <p className="text-xs text-slate-500">Reported vs. resolved volume over time</p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={insights?.verified_metrics.trend_series || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="reported"
                      name="Reported"
                      stroke="#3478F6"
                      fill="#EAF2FF"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      name="Resolved"
                      stroke="#16A34A"
                      fill="#DCFCE7"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-[#14213D]">Category Distribution</h3>
                <p className="text-xs text-slate-500">Live issue count by maintenance domain</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={insights?.verified_metrics.top_categories || []}
                    layout="vertical"
                    margin={{ left: 16, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={130}
                      tick={{ fontSize: 11, fill: '#14213D' }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" name="Complaints" fill="#14213D" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* High Priority Queue + Department Performance */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-[#14213D] mb-3 flex items-center gap-2">
                <AlertOctagon className="h-4 w-4 text-[#EF4444]" />
                High-Priority Issues Queue
              </h3>
              {highPriorityOpen.length === 0 ? (
                <p className="text-sm text-slate-500">No unresolved high-priority issues.</p>
              ) : (
                <div className="space-y-2.5">
                  {highPriorityOpen.map((c) => (
                    <button
                      key={c.complaint_id}
                      type="button"
                      onClick={() => openComplaintDrawer(c.complaint_id)}
                      className="w-full text-left rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 hover:border-[#3478F6]/50 hover:bg-white transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#3478F6]">
                          {c.complaint_id}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <PriorityBadge priority={c.priority} />
                          <StatusBadge status={c.status} />
                        </div>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#14213D] truncate">{c.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {c.location} · {c.assigned_staff_name || 'Unassigned'}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-[#14213D] mb-3 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#3478F6]" />
                Department & Resolution Performance
              </h3>
              <div className="space-y-3">
                {(insights?.verified_metrics.department_performance || []).map((dept) => (
                  <div key={dept.department} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#14213D] truncate pr-2">
                        {dept.department}
                      </span>
                      <span className="text-slate-500 tabular-nums shrink-0">
                        {dept.resolved}/{dept.total} resolved ({dept.resolution_rate_pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#16A34A]"
                        style={{ width: `${dept.resolution_rate_pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COMPLAINTS / MANAGE / ASSIGN / REPORTS TABLE */}
      {['overview', 'complaints', 'manage', 'assign', 'reports'].includes(section) && (
        <div className={`${section === 'overview' ? 'mt-6' : ''} rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
            <div>
              <h2 className="text-base font-semibold text-[#14213D]">
                {section === 'assign'
                  ? 'Unassigned Tickets Queue'
                  : section === 'overview'
                  ? 'Recent Complaints'
                  : 'Campus Complaint Directory'}
              </h2>
              <p className="text-xs text-slate-500">
                Click any ticket to inspect photographs, assign staff, update status, or add internal notes.
              </p>
            </div>
            {section === 'reports' && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#14213D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3159]"
              >
                <Download className="h-3.5 w-3.5" /> Export Filtered CSV ({filteredComplaints.length})
              </button>
            )}
          </div>

          {section !== 'overview' && (
            <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, title, student..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs text-[#14213D] focus:border-[#3478F6] focus:outline-none"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14213D]"
              >
                <option value="">All Categories</option>
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={buildingFilter}
                onChange={(e) => setBuildingFilter(e.target.value)}
                aria-label="Filter by location"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14213D]"
              >
                <option value="">All Locations</option>
                {CAMPUS_BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14213D]"
              >
                <option value="">All Statuses</option>
                <option value="submitted">Submitted</option>
                <option value="acknowledged">Acknowledged</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by priority"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#14213D]"
              >
                <option value="">All Priorities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          )}

          {loading ? (
            <div className="p-4">
              <SkeletonTable rows={5} />
            </div>
          ) : filteredComplaints.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<ClipboardList className="h-5 w-5" />}
                title="No complaints match the current filter"
                description="Adjust your filters or check back when new student reports arrive."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Issue</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Assigned To</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(section === 'overview' ? filteredComplaints.slice(0, 7) : filteredComplaints).map(
                    (c) => (
                      <tr
                        key={c.complaint_id}
                        onClick={() => openComplaintDrawer(c.complaint_id)}
                        className="cursor-pointer hover:bg-[#F8FAFC] transition"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#3478F6] whitespace-nowrap">
                          {c.complaint_id}
                        </td>
                        <td className="px-4 py-3.5 max-w-xs">
                          <p className="truncate font-medium text-[#14213D]">{c.title}</p>
                          <p className="truncate text-[11px] text-slate-400">By {c.reporter_name}</p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <CategoryChip category={c.category} />
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {c.location}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                          {c.assigned_staff_name || (
                            <span className="text-amber-600 font-medium">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <PriorityBadge priority={c.priority} />
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatShortDate(c.created_at)}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STAFF MANAGEMENT */}
      {section === 'staff' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {staff.length} active maintenance specialists across campus departments
            </p>
            <button
              type="button"
              onClick={() => setNewStaffOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478F6] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-600"
            >
              <Plus className="h-4 w-4" /> Add Staff Member
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {staff.map((m) => (
              <div
                key={m.staff_id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#3478F6]">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#14213D]">{m.name}</h3>
                      <p className="text-xs text-slate-500">{m.department}</p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">{m.email}</p>
                    </div>
                  </div>
                  <select
                    value={m.availability}
                    onChange={(e) =>
                      handleToggleAvailability(
                        m,
                        e.target.value as 'available' | 'busy' | 'off_duty'
                      )
                    }
                    aria-label={`Availability for ${m.name}`}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      m.availability === 'available'
                        ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                        : m.availability === 'busy'
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    <option value="available">Available</option>
                    <option value="busy">Busy</option>
                    <option value="off_duty">Off Duty</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                  <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                    <span className="text-slate-500">Active Tasks</span>
                    <p className="text-base font-bold text-[#14213D] tabular-nums">
                      {m.active_tasks_count}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                    <span className="text-slate-500">Resolved Total</span>
                    <p className="text-base font-bold text-[#16A34A] tabular-nums">
                      {m.resolved_tasks_count}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CAMPUS ANALYTICS & INTELLIGENCE */}
      {section === 'analytics' && insights && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-blue-200/80 bg-[#EAF2FF]/55 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#3478F6]" />
                <h2 className="text-base font-bold text-[#14213D]">Campus Intelligence Insights</h2>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                {insights.engine_label}
              </span>
            </div>
            <p className="text-xs text-slate-600 mb-4">{insights.insights_disclaimer}</p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {insights.ai_insights.map((ins) => (
                <div
                  key={ins.id}
                  className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#14213D]">{ins.title}</h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                      {ins.source}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{ins.summary}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-[#14213D] mb-4">
                Verified Recurring Locations
              </h3>
              <div className="space-y-3">
                {insights.verified_metrics.recurring_locations.map((loc) => (
                  <div
                    key={loc.building}
                    className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-4 py-3 text-xs"
                  >
                    <span className="font-semibold text-[#14213D]">{loc.building}</span>
                    <span className="tabular-nums text-slate-600">
                      <strong>{loc.total}</strong> total ·{' '}
                      <strong className="text-[#3478F6]">{loc.open}</strong> open
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-[#14213D] mb-4">
                Category Breakdown (Verified)
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={insights.verified_metrics.top_categories}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Tickets" fill="#3478F6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {section === 'settings' && (
        <div className="max-w-2xl space-y-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-[#14213D]">Runtime Mode & Persistence</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              CampusFix automatically separates demonstration data (local SQLite persistence) from
              production Firebase Authentication, Cloud Firestore, and Firebase Storage.
            </p>
            <div className="mt-4 rounded-xl bg-[#EAF2FF]/60 p-4 text-xs text-[#14213D]">
              Active Mode: <strong>{pulse?.is_demo_data ? 'Demo Mode (SQLite)' : 'Production Firebase'}</strong>
            </div>
          </div>

          {pulse?.is_demo_data && (
            <div className="rounded-2xl border border-red-200 bg-white p-6 shadow-xs">
              <h3 className="text-base font-semibold text-[#14213D]">Demo Sandbox Reset</h3>
              <p className="mt-1 text-sm text-slate-600">
                Restore the sample complaints, staff roster, and notifications back to the initial
                state for a clean presentation.
              </p>
              <button
                type="button"
                onClick={handleResetDemo}
                className="mt-4 rounded-xl bg-[#EF4444] px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-600"
              >
                Reset Sample Demo Data
              </button>
            </div>
          )}
        </div>
      )}

      {/* ADMIN COMPLAINT MANAGEMENT DRAWER MODAL */}
      {selectedDetail && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-[2px]"
            onClick={() => setSelectedDetail(null)}
          />
          <div className="relative z-10 h-full w-full max-w-2xl overflow-y-auto bg-[#F8FAFC] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[#3478F6]">
                    {selectedDetail.complaint_id}
                  </span>
                  <StatusBadge status={selectedDetail.status} />
                  <PriorityBadge priority={selectedDetail.priority} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Reported by {selectedDetail.reporter_name} ·{' '}
                  {formatDateTime(selectedDetail.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Issue Overview & Photos */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="text-base font-bold text-[#14213D]">{selectedDetail.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {selectedDetail.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                  <CategoryChip category={selectedDetail.category} />
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium">
                    {selectedDetail.location}
                  </span>
                </div>

                {(selectedDetail.image_url || selectedDetail.resolution_image_url) && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                    {selectedDetail.image_url && (
                      <div>
                        <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-500">
                          <ImageIcon className="h-3.5 w-3.5" /> Student Photo
                        </p>
                        <img
                          src={resolveMediaUrl(selectedDetail.image_url) || ''}
                          alt="Student evidence"
                          className="h-44 w-full rounded-xl border border-slate-200 object-cover"
                        />
                      </div>
                    )}
                    {selectedDetail.resolution_image_url && (
                      <div>
                        <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
                          <ImageIcon className="h-3.5 w-3.5" /> Resolution Photo
                        </p>
                        <img
                          src={resolveMediaUrl(selectedDetail.resolution_image_url) || ''}
                          alt="Resolution proof"
                          className="h-44 w-full rounded-xl border border-emerald-200 object-cover"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Potential Duplicate Review */}
              {detailDuplicates?.has_potential_duplicates && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#14213D]">
                    <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                    Potential Duplicate Reports Detected ({detailDuplicates.matches.length})
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {detailDuplicates.matches.map((m) => (
                      <button
                        key={m.complaint_id}
                        type="button"
                        onClick={() => openComplaintDrawer(m.complaint_id)}
                        className="w-full text-left rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs hover:border-[#3478F6]"
                      >
                        <div className="flex justify-between font-semibold">
                          <span className="font-mono text-[#3478F6]">{m.complaint_id}</span>
                          <span className="text-amber-700">
                            {Math.round(m.similarity_score * 100)}% similarity
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#14213D] font-medium">{m.title}</p>
                        <p className="text-[11px] text-slate-500">{m.match_reasons.join(' · ')}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Assign Staff & Update Status Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <UserCheck className="h-3.5 w-3.5 text-[#3478F6]" /> Assign Technician
                  </h4>
                  <select
                    value={assignStaffId}
                    onChange={(e) => setAssignStaffId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D]"
                  >
                    {staff.map((s) => (
                      <option key={s.staff_id} value={s.staff_id}>
                        {s.name} ({s.department.split(' ')[0]} · {s.active_tasks_count} active)
                      </option>
                    ))}
                  </select>
                  <select
                    value={assignPriority}
                    onChange={(e) => setAssignPriority(e.target.value as ComplaintPriority)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D]"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="critical">Critical Priority</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAssignStaff}
                    className="w-full rounded-xl bg-[#14213D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1e3159]"
                  >
                    Assign Staff
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Update Status
                  </h4>
                  <select
                    value={statusChoice}
                    onChange={(e) => setStatusChoice(e.target.value as ComplaintStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D]"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="acknowledged">Acknowledged</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Optional status update note..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D]"
                  />
                  <button
                    type="button"
                    onClick={handleStatusUpdate}
                    className="w-full rounded-xl bg-[#3478F6] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                  >
                    Update Status
                  </button>
                </div>
              </div>

              {/* Add Internal or Public Note */}
              <form
                onSubmit={handleAddNote}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Add Note
                  </h4>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noteIsInternal}
                      onChange={(e) => setNoteIsInternal(e.target.checked)}
                      className="rounded border-slate-300 text-[#3478F6]"
                    />
                    <Lock className="h-3 w-3 text-amber-600" /> Internal admin/staff note only
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Record triage findings, parts ordered, or coordination notes..."
                    className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D]"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#14213D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3159]"
                  >
                    Save Note
                  </button>
                </div>
              </form>

              <ComplaintTimeline
                currentStatus={selectedDetail.status}
                history={selectedDetail.history}
              />
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {newStaffOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-[2px]"
            onClick={() => setNewStaffOpen(false)}
          />
          <form
            onSubmit={handleCreateStaff}
            className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#14213D]">Add Maintenance Staff</h3>
              <button type="button" onClick={() => setNewStaffOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Full Name</label>
              <input
                required
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="e.g., Alex Morgan"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Department</label>
              <input
                required
                value={newStaffDept}
                onChange={(e) => setNewStaffDept(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">Email</label>
              <input
                type="email"
                required
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
                placeholder="alex.ops@campusfix.edu"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1">
                Initial Password
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={newStaffPass}
                onChange={(e) => setNewStaffPass(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewStaffOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#3478F6] px-4 py-2 text-xs font-semibold text-white"
              >
                Create Staff Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          variant={confirmState.variant}
          loading={confirmLoading}
          onConfirm={runConfirmed}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </DashboardLayout>
  );
}
