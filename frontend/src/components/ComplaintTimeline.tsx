import { Check, ClipboardCheck, Clock, Lock, Send, UserCheck, Wrench } from 'lucide-react';
import type { ComplaintHistoryItem, ComplaintStatus } from '../types';
import { formatDateTime, STATUS_LABELS, STATUS_ORDER } from '../utils/format';

const STEP_ICONS: Record<ComplaintStatus, React.ReactNode> = {
  submitted: <Send className="h-4 w-4" />,
  acknowledged: <ClipboardCheck className="h-4 w-4" />,
  assigned: <UserCheck className="h-4 w-4" />,
  in_progress: <Wrench className="h-4 w-4" />,
  resolved: <Check className="h-4 w-4" />,
};

export function ComplaintTimeline({
  currentStatus,
  history,
}: {
  currentStatus: ComplaintStatus;
  history: ComplaintHistoryItem[];
}) {
  const currentIndex = Math.max(0, STATUS_ORDER.indexOf(currentStatus));

  return (
    <div className="space-y-6">
      {/* Visual 5-Stage Progress Stepper */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-sm font-semibold text-[#14213D]">Resolution Progress</h3>
          <span className="text-xs font-medium text-[#3478F6]">
            Stage {currentIndex + 1} of {STATUS_ORDER.length}
          </span>
        </div>

        <div className="relative">
          {/* Desktop horizontal connector */}
          <div className="hidden sm:block absolute top-5 left-6 right-6 h-0.5 bg-slate-200">
            <div
              className="h-full bg-[#3478F6] transition-all duration-500"
              style={{ width: `${(currentIndex / (STATUS_ORDER.length - 1)) * 100}%` }}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-5 sm:gap-2">
            {STATUS_ORDER.map((step, idx) => {
              const isCompleted = idx < currentIndex || (currentStatus === 'resolved' && idx === currentIndex);
              const isCurrent = idx === currentIndex && currentStatus !== 'resolved';

              return (
                <div
                  key={step}
                  className="relative flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2"
                >
                  <div
                    className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                      isCompleted
                        ? 'border-[#16A34A] bg-[#16A34A] text-white shadow-xs'
                        : isCurrent
                        ? 'border-[#3478F6] bg-[#EAF2FF] text-[#3478F6] ring-4 ring-[#3478F6]/15'
                        : 'border-slate-200 bg-white text-slate-400'
                    }`}
                  >
                    {isCompleted ? <Check className="h-4 w-4 stroke-[2.5]" /> : STEP_ICONS[step]}
                  </div>
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        isCompleted || isCurrent ? 'text-[#14213D]' : 'text-slate-400'
                      }`}
                    >
                      {STATUS_LABELS[step]}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {isCompleted ? 'Completed' : isCurrent ? 'Current stage' : 'Pending'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chronological Update History */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
        <h3 className="text-sm font-semibold text-[#14213D] mb-4">Activity & Update History</h3>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No activity entries recorded yet.</p>
        ) : (
          <ol className="relative space-y-5 border-l border-slate-200 ml-3 pl-6">
            {history.map((item) => (
              <li key={item.history_id} className="relative">
                <span
                  className={`absolute -left-[30px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white ${
                    item.new_status === 'resolved'
                      ? 'bg-[#16A34A]'
                      : item.is_internal
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#3478F6]'
                  }`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#14213D]">
                      {item.previous_status && item.previous_status !== item.new_status
                        ? `${STATUS_LABELS[item.previous_status as ComplaintStatus] || item.previous_status} → ${
                            STATUS_LABELS[item.new_status as ComplaintStatus] || item.new_status
                          }`
                        : item.previous_status === item.new_status
                        ? 'Update Note'
                        : STATUS_LABELS[item.new_status as ComplaintStatus] || item.new_status}
                    </span>
                    {item.is_internal && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                        <Lock className="h-2.5 w-2.5" /> Internal
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {formatDateTime(item.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.notes}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  By {item.updated_by_name} ({item.updated_by_role})
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
