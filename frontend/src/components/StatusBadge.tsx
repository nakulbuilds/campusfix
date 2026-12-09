import type { ComplaintPriority, ComplaintStatus } from '../types';
import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/format';

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  submitted: 'bg-slate-100 text-slate-700 ring-slate-200',
  acknowledged: 'bg-[#EAF2FF] text-[#1D4ED8] ring-blue-200',
  assigned: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  in_progress: 'bg-amber-50 text-amber-700 ring-amber-200',
  resolved: 'bg-emerald-50 text-[#16A34A] ring-emerald-200',
};

const STATUS_DOT: Record<ComplaintStatus, string> = {
  submitted: 'bg-slate-500',
  acknowledged: 'bg-[#3478F6]',
  assigned: 'bg-indigo-500',
  in_progress: 'bg-[#F59E0B]',
  resolved: 'bg-[#16A34A]',
};

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        STATUS_STYLES[status] || STATUS_STYLES.submitted
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status] || 'bg-slate-400'}`} />
      {STATUS_LABELS[status] || status}
    </span>
  );
}

const PRIORITY_STYLES: Record<ComplaintPriority, string> = {
  low: 'bg-slate-50 text-slate-600 ring-slate-200',
  medium: 'bg-[#EAF2FF] text-[#14213D] ring-blue-200/80',
  high: 'bg-amber-50 text-[#B45309] ring-amber-200',
  critical: 'bg-red-50 text-[#EF4444] ring-red-200',
};

export function PriorityBadge({ priority }: { priority: ComplaintPriority }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium
      }`}
    >
      {PRIORITY_LABELS[priority] || priority}
    </span>
  );
}

export function CategoryChip({ category }: { category: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100/90 px-2 py-0.5 text-xs font-medium text-[#14213D] ring-1 ring-inset ring-slate-200/70">
      {category}
    </span>
  );
}
