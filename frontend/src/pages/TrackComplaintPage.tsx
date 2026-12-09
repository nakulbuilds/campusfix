import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  MapPin,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { ComplaintTimeline } from '../components/ComplaintTimeline';
import { CategoryChip, PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { EmptyState, SkeletonTable } from '../components/UIStates';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api, ApiError, resolveMediaUrl } from '../services/api';
import type { Complaint, ComplaintDetail } from '../types';
import { formatDateTime } from '../utils/format';

export function TrackComplaintPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();

  const [myComplaints, setMyComplaints] = useState<Complaint[]>([]);
  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [lookupId, setLookupId] = useState(id || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await api.complaints.list();
        if (!mounted) return;
        setMyComplaints(list);

        const targetId = id || list[0]?.complaint_id;
        if (targetId) {
          setLookupId(targetId);
          const d = await api.complaints.get(targetId);
          if (mounted) setDetail(d);
        } else {
          setDetail(null);
        }
      } catch (err) {
        if (mounted) {
          setDetail(null);
          setError(err instanceof ApiError ? err.message : 'Unable to load complaint tracking details.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [id]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupId.trim().toUpperCase();
    if (cleaned) {
      navigate(`/student/track/${cleaned}`);
    }
  };

  return (
    <DashboardLayout
      title="Track Complaint Status"
      subtitle="Follow real-time progress across every maintenance stage"
      actions={
        <Link
          to="/student/complaints"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#14213D] hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> My Complaints
        </Link>
      }
    >
      {/* Quick Complaint Selector & ID Lookup */}
      <div className="mb-6 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={handleLookup} className="flex items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="Enter Complaint ID (e.g. CF-2026-1001)"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm text-[#14213D] focus:border-[#3478F6] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#14213D] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#1e3159]"
          >
            Track
          </button>
        </form>

        {myComplaints.length > 0 && (
          <select
            value={detail?.complaint_id || ''}
            onChange={(e) => {
              if (e.target.value) navigate(`/student/track/${e.target.value}`);
            }}
            aria-label="Select one of your complaints"
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#14213D] max-w-xs"
          >
            {myComplaints.map((c) => (
              <option key={c.complaint_id} value={c.complaint_id}>
                {c.complaint_id} — {c.title.slice(0, 38)}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : error ? (
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5 text-[#EF4444]" />}
          title="Unable to access complaint"
          description={error}
          action={
            <Link
              to="/student"
              className="rounded-xl bg-[#3478F6] px-4 py-2 text-xs font-semibold text-white"
            >
              Return to Overview
            </Link>
          }
        />
      ) : !detail ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No complaints to track yet"
          description="Submit your first campus issue report to follow its live resolution timeline."
          action={
            <Link
              to="/student/report"
              className="rounded-xl bg-[#3478F6] px-4 py-2 text-xs font-semibold text-white"
            >
              Report an Issue
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Metadata Card */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold text-[#3478F6]">
                  {detail.complaint_id}
                </span>
                <StatusBadge status={detail.status} />
              </div>
              <h2 className="mt-3 text-lg font-bold text-[#14213D]">{detail.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{detail.description}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                <CategoryChip category={detail.category} />
                <PriorityBadge priority={detail.priority} />
              </div>

              <dl className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> Location
                  </dt>
                  <dd className="font-semibold text-[#14213D] text-right">{detail.location}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <Calendar className="h-3.5 w-3.5" /> Submitted
                  </dt>
                  <dd className="font-medium text-[#14213D] tabular-nums">
                    {formatDateTime(detail.created_at)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <Building2 className="h-3.5 w-3.5" /> Assigned Department
                  </dt>
                  <dd className="font-semibold text-[#14213D] text-right">
                    {detail.assigned_department || 'Pending triage'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <UserCheck className="h-3.5 w-3.5" /> Technician
                  </dt>
                  <dd className="font-semibold text-[#14213D]">
                    {detail.assigned_staff_name || 'Not assigned yet'}
                  </dd>
                </div>
              </dl>

              {detail.image_url && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="mb-2 text-xs font-semibold text-slate-500">Submitted Photo</p>
                  <img
                    src={resolveMediaUrl(detail.image_url) || ''}
                    alt="Reported issue evidence"
                    className="max-h-56 w-full rounded-xl border border-slate-200 object-cover"
                  />
                </div>
              )}

              {detail.resolution_image_url && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="mb-2 text-xs font-semibold text-[#16A34A]">
                    Completion Verification Photo
                  </p>
                  <img
                    src={resolveMediaUrl(detail.resolution_image_url) || ''}
                    alt="Resolution verification"
                    className="max-h-56 w-full rounded-xl border border-emerald-200 object-cover"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Timeline + Activity */}
          <div className="lg:col-span-7">
            <ComplaintTimeline currentStatus={detail.status} history={detail.history} />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
