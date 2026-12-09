import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  ImagePlus,
  MapPin,
  MessageSquarePlus,
  Play,
  Trash2,
  UploadCloud,
  Wrench,
  X,
} from 'lucide-react';
import { ComplaintTimeline } from '../components/ComplaintTimeline';
import { CategoryChip, PriorityBadge, StatusBadge } from '../components/StatusBadge';
import { EmptyState, SkeletonCard, SkeletonTable } from '../components/UIStates';
import { useAuth } from '../contexts/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api, ApiError, resolveMediaUrl } from '../services/api';
import type { Complaint, ComplaintDetail } from '../types';
import { formatDateTime, formatShortDate } from '../utils/format';

export function StaffDashboard({
  filter = 'all',
}: {
  filter?: 'all' | 'in_progress' | 'resolved';
}) {
  const { user, refreshUnreadNotifications } = useAuth();
  const [tasks, setTasks] = useState<Complaint[]>([]);
  const [selected, setSelected] = useState<ComplaintDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteInput, setNoteInput] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Resolution modal state
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolutionImgUrl, setResolutionImgUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.complaints.list();
      setTasks(list);
      if (list.length > 0 && !selected) {
        const d = await api.complaints.get(list[0].complaint_id);
        setSelected(d);
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to load assigned tasks.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const selectTask = async (complaintId: string) => {
    try {
      const d = await api.complaints.get(complaintId);
      setSelected(d);
      setNoteInput('');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to load task details.',
      });
    }
  };

  const handleStartWork = async (task: ComplaintDetail) => {
    setSubmittingAction(true);
    try {
      const updated = await api.complaints.updateStatus(task.complaint_id, {
        status: 'in_progress',
        notes: 'Technician began on-site inspection and repair work.',
      });
      setSelected(updated);
      setBanner({ type: 'success', text: `${updated.complaint_id} marked as In Progress.` });
      await loadTasks();
      await refreshUnreadNotifications();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof ApiError ? err.message : 'Update failed.' });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleAddProgressNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || noteInput.trim().length < 2) return;
    setSubmittingAction(true);
    try {
      const updated = await api.complaints.addNote(selected.complaint_id, {
        notes: noteInput.trim(),
        is_internal: false,
      });
      setSelected(updated);
      setNoteInput('');
      setBanner({ type: 'success', text: 'Work progress note added.' });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof ApiError ? err.message : 'Could not add note.' });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleUploadCompletionPhoto = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const res = await api.complaints.uploadImage(file);
      setResolutionImgUrl(res.image_url);
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof ApiError ? err.message : 'Upload failed.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleConfirmResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || resolutionNote.trim().length < 5) return;
    setSubmittingAction(true);
    try {
      const updated = await api.complaints.updateStatus(selected.complaint_id, {
        status: 'resolved',
        notes: resolutionNote.trim(),
        resolution_image_url: resolutionImgUrl,
      });
      setSelected(updated);
      setResolveModalOpen(false);
      setResolutionNote('');
      setResolutionImgUrl(null);
      setBanner({ type: 'success', text: `${updated.complaint_id} resolved and student notified.` });
      await loadTasks();
      await refreshUnreadNotifications();
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof ApiError ? err.message : 'Resolution failed.' });
    } finally {
      setSubmittingAction(false);
    }
  };

  const visibleTasks = tasks.filter((t) => {
    if (filter === 'in_progress') return t.status === 'in_progress' || t.status === 'assigned';
    if (filter === 'resolved') return t.status === 'resolved';
    return true;
  });

  const activeCount = tasks.filter((t) => t.status !== 'resolved').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const resolvedCount = tasks.filter((t) => t.status === 'resolved').length;
  const highCount = tasks.filter(
    (t) => t.status !== 'resolved' && (t.priority === 'high' || t.priority === 'critical')
  ).length;

  return (
    <DashboardLayout
      title={
        filter === 'in_progress'
          ? 'Active Field Work'
          : filter === 'resolved'
          ? 'Completed Repairs'
          : 'Maintenance Staff Workspace'
      }
      subtitle={`${user?.name || 'Technician'} · ${user?.department || 'Campus Facilities'} (Assigned tasks only)`}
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
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-6">
        {loading ? (
          [0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)
        ) : (
          <>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">Assigned Queue</p>
              <p className="mt-2 text-2xl font-bold text-[#14213D] tabular-nums">{activeCount}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">In Progress</p>
              <p className="mt-2 text-2xl font-bold text-[#3478F6] tabular-nums">
                {inProgressCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">Completed</p>
              <p className="mt-2 text-2xl font-bold text-[#16A34A] tabular-nums">
                {resolvedCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">High Priority</p>
              <p className="mt-2 text-2xl font-bold text-[#EF4444] tabular-nums">{highCount}</p>
            </div>
          </>
        )}
      </div>

      {loading ? (
        <SkeletonTable rows={4} />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-5 w-5" />}
          title="No assigned tasks in this view"
          description="Only complaints explicitly assigned to you appear in your workspace."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Task List */}
          <div className="lg:col-span-5 space-y-3">
            {visibleTasks.map((t) => {
              const isSelected = selected?.complaint_id === t.complaint_id;
              return (
                <button
                  key={t.complaint_id}
                  type="button"
                  onClick={() => selectTask(t.complaint_id)}
                  className={`w-full text-left rounded-2xl border p-4 transition ${
                    isSelected
                      ? 'border-[#3478F6] bg-white ring-2 ring-[#3478F6]/20 shadow-sm'
                      : 'border-slate-200/90 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#3478F6]">
                      {t.complaint_id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge priority={t.priority} />
                      <StatusBadge status={t.status} />
                    </div>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-[#14213D]">{t.title}</h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#3478F6]" />
                      {t.location}
                    </span>
                    <span>· {formatShortDate(t.created_at)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Task Workspace */}
          <div className="lg:col-span-7 space-y-5">
            {selected && (
              <>
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#3478F6]">
                          {selected.complaint_id}
                        </span>
                        <StatusBadge status={selected.status} />
                        <PriorityBadge priority={selected.priority} />
                        <CategoryChip category={selected.category} />
                      </div>
                      <h2 className="mt-2.5 text-lg font-bold text-[#14213D]">{selected.title}</h2>
                    </div>

                    {selected.status !== 'resolved' && (
                      <div className="flex flex-wrap gap-2">
                        {selected.status === 'assigned' && (
                          <button
                            type="button"
                            disabled={submittingAction}
                            onClick={() => handleStartWork(selected)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478F6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                          >
                            <Play className="h-3.5 w-3.5" /> Start Work
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={submittingAction}
                          onClick={() => setResolveModalOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" /> Mark Resolved
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {selected.description}
                  </p>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#F8FAFC] p-3.5 text-xs">
                    <div>
                      <span className="text-slate-500">Location</span>
                      <p className="mt-0.5 font-semibold text-[#14213D]">{selected.location}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Reported On</span>
                      <p className="mt-0.5 font-semibold text-[#14213D] tabular-nums">
                        {formatDateTime(selected.created_at)}
                      </p>
                    </div>
                  </div>

                  {selected.image_url && (
                    <div className="mt-4">
                      <p className="mb-1.5 text-xs font-semibold text-slate-500">
                        Reported Issue Photograph
                      </p>
                      <img
                        src={resolveMediaUrl(selected.image_url) || ''}
                        alt="Issue photo"
                        className="max-h-56 w-full rounded-xl border border-slate-200 object-cover"
                      />
                    </div>
                  )}

                  {selected.resolution_image_url && (
                    <div className="mt-4">
                      <p className="mb-1.5 text-xs font-semibold text-[#16A34A]">
                        Completion Verification Photo
                      </p>
                      <img
                        src={resolveMediaUrl(selected.resolution_image_url) || ''}
                        alt="Completion photo"
                        className="max-h-56 w-full rounded-xl border border-emerald-200 object-cover"
                      />
                    </div>
                  )}

                  {selected.status !== 'resolved' && (
                    <form
                      onSubmit={handleAddProgressNote}
                      className="mt-5 border-t border-slate-100 pt-4"
                    >
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                        <MessageSquarePlus className="h-3.5 w-3.5 text-[#3478F6]" />
                        Log Work Progress Note
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="e.g., Replaced faulty relay; monitoring voltage stability..."
                          className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#14213D]"
                        />
                        <button
                          type="submit"
                          disabled={submittingAction || noteInput.trim().length < 2}
                          className="rounded-xl bg-[#14213D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3159] disabled:opacity-50"
                        >
                          Add Note
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                <ComplaintTimeline
                  currentStatus={selected.status}
                  history={selected.history}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Resolution Confirmation Modal */}
      {resolveModalOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-[2px]"
            onClick={() => setResolveModalOpen(false)}
          />
          <form
            onSubmit={handleConfirmResolve}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#14213D]">Confirm Task Resolution</h3>
                  <p className="text-xs text-slate-500">{selected.complaint_id}</p>
                </div>
              </div>
              <button type="button" onClick={() => setResolveModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14213D] mb-1.5">
                Resolution Summary Note (Required)
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Describe the repair completed and verification checks performed..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#14213D] mb-1.5">
                Optional Completion Photograph
              </span>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadCompletionPhoto(file);
                }}
              />
              {!resolutionImgUrl ? (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] py-4 text-xs font-semibold text-slate-600 hover:border-[#3478F6]"
                >
                  <UploadCloud className="h-4 w-4 text-[#3478F6]" />
                  {uploadingPhoto ? 'Uploading photo...' : 'Attach completion photo (PNG, JPG, WEBP)'}
                </button>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                      <ImagePlus className="h-4 w-4" /> Photo attached
                    </span>
                    <button
                      type="button"
                      onClick={() => setResolutionImgUrl(null)}
                      className="text-xs font-semibold text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5 inline" /> Remove
                    </button>
                  </div>
                  <img
                    src={resolveMediaUrl(resolutionImgUrl) || ''}
                    alt="Completion preview"
                    className="h-36 w-full rounded-lg object-cover"
                  />
                </div>
              )}
            </div>

            {resolutionNote.trim().length > 0 && resolutionNote.trim().length < 5 && (
              <p className="flex items-center gap-1 text-xs text-[#EF4444]">
                <AlertCircle className="h-3.5 w-3.5" /> Please enter at least 5 characters.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResolveModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingAction || uploadingPhoto || resolutionNote.trim().length < 5}
                className="rounded-xl bg-[#16A34A] px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submittingAction ? 'Resolving...' : 'Confirm & Mark Resolved'}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
