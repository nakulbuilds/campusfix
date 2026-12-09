import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Armchair,
  Building2,
  Check,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  ImagePlus,
  Droplets,
  Sparkles,
  Trash2,
  UploadCloud,
  Wifi,
  Zap,
  Brush,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { api, ApiError, resolveMediaUrl } from '../services/api';
import type {
  CategorizeResult,
  ComplaintDetail,
  ComplaintPriority,
  DuplicateCheckResult,
} from '../types';
import { CAMPUS_BUILDINGS, COMPLAINT_CATEGORIES, PRIORITY_LABELS } from '../utils/format';

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  Electrical: <Zap className="h-5 w-5" />,
  Plumbing: <Droplets className="h-5 w-5" />,
  Furniture: <Armchair className="h-5 w-5" />,
  Cleanliness: <Brush className="h-5 w-5" />,
  'Internet/Wi-Fi': <Wifi className="h-5 w-5" />,
  'Laboratory equipment': <FlaskConical className="h-5 w-5" />,
  'Classroom infrastructure': <Building2 className="h-5 w-5" />,
  Other: <HelpCircle className="h-5 w-5" />,
};

const STEPS = [
  'Select Category',
  'Describe Issue',
  'Upload Photo',
  'Review & Submit',
];

export function ReportIssuePage() {
  const { refreshUnreadNotifications } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState(1);
  const [category, setCategory] = useState('Electrical');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [building, setBuilding] = useState(CAMPUS_BUILDINGS[0]);
  const [customBuilding, setCustomBuilding] = useState('');
  const [room, setRoom] = useState('');
  const [priority, setPriority] = useState<ComplaintPriority>('medium');

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [aiSuggestion, setAiSuggestion] = useState<CategorizeResult | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateCheckResult | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedComplaint, setSubmittedComplaint] = useState<ComplaintDetail | null>(null);

  const effectiveBuilding = building === '__custom__' ? customBuilding.trim() : building;

  // Debounced Smart Categorization + Duplicate Detection
  useEffect(() => {
    const combined = `${title} ${description}`.trim();
    if (combined.length < 8) {
      setAiSuggestion(null);
      setDuplicates(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const [catRes, dupRes] = await Promise.all([
          api.intelligence.categorize(title, description),
          api.intelligence.checkDuplicates({
            title,
            description,
            category,
            building: effectiveBuilding,
            room,
          }),
        ]);
        setAiSuggestion(catRes);
        setDuplicates(dupRes);
      } catch {
        // non-blocking helper
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [title, description, category, effectiveBuilding, room]);

  const handleFileSelected = async (file: File) => {
    setError(null);
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Please upload a PNG, JPG, or WEBP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.');
      return;
    }

    setUploading(true);
    try {
      const res = await api.complaints.uploadImage(file);
      setImageUrl(res.image_url);
      setImageName(file.name);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to upload photograph.');
    } finally {
      setUploading(false);
    }
  };

  const handleNext = () => {
    setError(null);
    if (step === 2) {
      if (title.trim().length < 5) {
        setError('Please enter an issue title of at least 5 characters.');
        return;
      }
      if (description.trim().length < 10) {
        setError('Please describe the problem in at least 10 characters.');
        return;
      }
      if (effectiveBuilding.length < 2) {
        setError('Please specify the building or campus location.');
        return;
      }
      if (room.trim().length < 1) {
        setError('Please enter the floor, room, or area number.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const created = await api.complaints.create({
        title: title.trim(),
        description: description.trim(),
        category,
        building: effectiveBuilding,
        room: room.trim(),
        priority,
        image_url: imageUrl,
      });
      setSubmittedComplaint(created);
      await refreshUnreadNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetWizard = () => {
    setStep(1);
    setTitle('');
    setDescription('');
    setRoom('');
    setPriority('medium');
    setImageUrl(null);
    setImageName(null);
    setAiSuggestion(null);
    setDuplicates(null);
    setSubmittedComplaint(null);
    setError(null);
  };

  if (submittedComplaint) {
    return (
      <DashboardLayout title="Complaint Submitted" subtitle="Your campus issue has been logged">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#16A34A]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-[#14213D]">Issue Reported Successfully</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your report has been routed to{' '}
            <strong className="text-[#14213D]">
              {submittedComplaint.assigned_department || 'Campus Facilities'}
            </strong>
            . Save your unique Complaint ID below for quick tracking.
          </p>

          <div className="mt-6 rounded-xl border border-blue-200/80 bg-[#EAF2FF]/60 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Unique Complaint ID
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#14213D]">
              {submittedComplaint.complaint_id}
            </p>
            <p className="mt-1 text-xs text-slate-600">{submittedComplaint.title}</p>
          </div>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to={`/student/track/${submittedComplaint.complaint_id}`}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#3478F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 transition"
            >
              Track Complaint
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={resetWizard}
              className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#14213D] hover:bg-slate-50"
            >
              Report Another Issue
            </button>
          </div>
        </motion.div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Report an Issue"
      subtitle="Submit a campus maintenance or IT ticket in four quick steps"
    >
      <div className="mx-auto max-w-3xl">
        {/* Stepper Bar */}
        <div className="mb-6 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="grid grid-cols-4 gap-2">
            {STEPS.map((label, idx) => {
              const num = idx + 1;
              const active = step === num;
              const done = step > num;
              return (
                <div key={label} className="flex items-center gap-2">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                      done
                        ? 'bg-[#16A34A] text-white'
                        : active
                        ? 'bg-[#3478F6] text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : num}
                  </div>
                  <span
                    className={`hidden sm:block text-xs font-semibold truncate ${
                      active || done ? 'text-[#14213D]' : 'text-slate-400'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#EF4444]"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-8 shadow-xs">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.16 }}
              >
                <h2 className="text-lg font-semibold text-[#14213D]">
                  Step 1: What kind of issue are you reporting?
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Choose the category that best matches the problem so it reaches the right team.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {COMPLAINT_CATEGORIES.map((cat) => {
                    const selected = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                          selected
                            ? 'border-[#3478F6] bg-[#EAF2FF]/65 ring-2 ring-[#3478F6]/20'
                            : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            selected
                              ? 'bg-[#3478F6] text-white'
                              : 'bg-white text-[#14213D] ring-1 ring-slate-200'
                          }`}
                        >
                          {CATEGORY_ICONS[cat.id]}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#14213D]">{cat.label}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{cat.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.16 }}
                className="space-y-4"
              >
                <div>
                  <h2 className="text-lg font-semibold text-[#14213D]">
                    Step 2: Describe the issue & location
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Include exact building and room details so staff can locate it immediately.
                  </p>
                </div>

                <div>
                  <label htmlFor="issue-title" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                    Issue Title
                  </label>
                  <input
                    id="issue-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., The ceiling fan in classroom 204 is not working"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D] focus:border-[#3478F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3478F6]/20"
                  />
                </div>

                <div>
                  <label htmlFor="issue-desc" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                    Detailed Description
                  </label>
                  <textarea
                    id="issue-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe what is happening, any safety concerns, and when it started..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D] focus:border-[#3478F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3478F6]/20"
                  />
                </div>

                {/* Campus Intelligence: Smart Categorization Card */}
                {aiSuggestion && (
                  <div className="rounded-xl border border-blue-200/80 bg-[#EAF2FF]/60 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#14213D]">
                        <Sparkles className="h-4 w-4 text-[#3478F6]" />
                        Smart Suggestion: {aiSuggestion.suggested_category} ·{' '}
                        {PRIORITY_LABELS[aiSuggestion.suggested_priority]} priority
                      </div>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200">
                        {aiSuggestion.engine_label}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-600">
                        Confidence: {Math.round(aiSuggestion.confidence * 100)}%
                        {aiSuggestion.matched_signals.length > 0 &&
                          ` · Signals: ${aiSuggestion.matched_signals.join(', ')}`}
                      </p>
                      {(aiSuggestion.suggested_category !== category ||
                        aiSuggestion.suggested_priority !== priority) && (
                        <button
                          type="button"
                          onClick={() => {
                            setCategory(aiSuggestion.suggested_category);
                            setPriority(aiSuggestion.suggested_priority);
                          }}
                          className="rounded-lg bg-[#3478F6] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-600"
                        >
                          Apply suggestion
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="building" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                      Building / Campus Area
                    </label>
                    <select
                      id="building"
                      value={building}
                      onChange={(e) => setBuilding(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                    >
                      {CAMPUS_BUILDINGS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="__custom__">Other building...</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="room" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                      Floor / Room Number
                    </label>
                    <input
                      id="room"
                      type="text"
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      placeholder="e.g., Room 204 or 3rd Floor East"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {building === '__custom__' && (
                  <div>
                    <label htmlFor="custom-bld" className="block text-xs font-semibold text-[#14213D] mb-1.5">
                      Specify Building Name
                    </label>
                    <input
                      id="custom-bld"
                      type="text"
                      value={customBuilding}
                      onChange={(e) => setCustomBuilding(e.target.value)}
                      placeholder="Enter campus building name"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#14213D] focus:border-[#3478F6] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <span className="block text-xs font-semibold text-[#14213D] mb-1.5">
                    Urgency / Priority Level
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {(['low', 'medium', 'high', 'critical'] as ComplaintPriority[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setPriority(lvl)}
                        className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                          priority === lvl
                            ? 'border-[#3478F6] bg-[#EAF2FF] text-[#14213D] ring-1 ring-[#3478F6]/30'
                            : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-white'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Campus Intelligence: Duplicate Detection Alert (non-blocking) */}
                {duplicates?.has_potential_duplicates && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-4">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-[#F59E0B]" />
                      <div className="flex-1">
                        <p className="text-xs font-semibold text-[#14213D]">
                          Similar open report(s) detected nearby
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          You can still submit your report if this is a separate issue.
                        </p>
                        <div className="mt-2.5 space-y-2">
                          {duplicates.matches.map((m) => (
                            <div
                              key={m.complaint_id}
                              className="rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-[#3478F6]">
                                  {m.complaint_id}
                                </span>
                                <span className="font-semibold text-amber-700 tabular-nums">
                                  {Math.round(m.similarity_score * 100)}% match
                                </span>
                              </div>
                              <p className="mt-0.5 font-medium text-[#14213D]">{m.title}</p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {m.location} · {m.match_reasons.join(' · ')}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.16 }}
              >
                <h2 className="text-lg font-semibold text-[#14213D]">
                  Step 3: Upload a photograph (optional)
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  A photo helps technicians bring the right tools and replacement parts on the first
                  visit. Accepts PNG, JPG, or WEBP up to 5 MB.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileSelected(file);
                  }}
                />

                {!imageUrl ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) handleFileSelected(file);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
                      dragActive
                        ? 'border-[#3478F6] bg-[#EAF2FF]/60'
                        : 'border-slate-200 bg-[#F8FAFC] hover:border-[#3478F6]/50 hover:bg-white'
                    }`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#3478F6]">
                      <UploadCloud className="h-6 w-6" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-[#14213D]">
                      {uploading ? 'Validating & uploading image...' : 'Drag & drop an image, or click to browse'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">PNG, JPG, WEBP up to 5 MB</p>
                  </div>
                ) : (
                  <div className="mt-5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#14213D]">
                        <ImagePlus className="h-4 w-4 text-[#16A34A]" />
                        {imageName || 'Uploaded evidence image'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setImageUrl(null);
                          setImageName(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#EF4444] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove image
                      </button>
                    </div>
                    <img
                      src={resolveMediaUrl(imageUrl) || ''}
                      alt="Uploaded issue preview"
                      className="max-h-72 w-full rounded-xl object-contain bg-white border border-slate-200"
                    />
                  </div>
                )}
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.16 }}
              >
                <h2 className="text-lg font-semibold text-[#14213D]">
                  Step 4: Review & submit your report
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Verify the details below before dispatching your complaint.
                </p>

                <dl className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-5">
                  <div className="py-3.5 flex justify-between gap-4 text-sm">
                    <dt className="text-slate-500">Category</dt>
                    <dd className="font-semibold text-[#14213D]">{category}</dd>
                  </div>
                  <div className="py-3.5 flex justify-between gap-4 text-sm">
                    <dt className="text-slate-500">Priority</dt>
                    <dd className="font-semibold capitalize text-[#14213D]">{priority}</dd>
                  </div>
                  <div className="py-3.5 flex justify-between gap-4 text-sm">
                    <dt className="text-slate-500">Location</dt>
                    <dd className="font-semibold text-[#14213D]">
                      {effectiveBuilding} — {room}
                    </dd>
                  </div>
                  <div className="py-3.5 text-sm">
                    <dt className="text-slate-500">Issue Title</dt>
                    <dd className="mt-1 font-semibold text-[#14213D]">{title}</dd>
                  </div>
                  <div className="py-3.5 text-sm">
                    <dt className="text-slate-500">Description</dt>
                    <dd className="mt-1 text-slate-700 leading-relaxed">{description}</dd>
                  </div>
                  {imageUrl && (
                    <div className="py-3.5 text-sm">
                      <dt className="text-slate-500 mb-2">Attached Photograph</dt>
                      <img
                        src={resolveMediaUrl(imageUrl) || ''}
                        alt="Issue evidence"
                        className="h-36 rounded-xl border border-slate-200 object-cover bg-white"
                      />
                    </div>
                  )}
                </dl>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => s - 1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#14213D] hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/student')}
                className="text-sm font-medium text-slate-500 hover:text-[#14213D]"
              >
                Cancel
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                disabled={uploading}
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478F6] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-600 disabled:opacity-60 transition"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60 transition"
              >
                {submitting ? 'Submitting...' : 'Submit Complaint'}
                <Check className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
