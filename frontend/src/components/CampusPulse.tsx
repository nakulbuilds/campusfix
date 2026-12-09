import { Activity, AlertOctagon, Building2, CheckCircle2, Clock3, Wrench } from 'lucide-react';
import type { CampusPulseData } from '../types';

interface CampusPulseProps {
  data: CampusPulseData | null;
  loading?: boolean;
  compact?: boolean;
}

export function CampusPulse({ data, loading = false, compact = false }: CampusPulseProps) {
  if (loading || !data) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs animate-pulse">
        <div className="h-5 w-44 rounded bg-slate-200" />
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-20 rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  const maxLocationCount = Math.max(
    1,
    ...data.frequently_reported_locations.map((item) => item.total_issues)
  );
  const resolutionRate =
    data.total_reported > 0
      ? Math.round((data.resolved_issues / data.total_reported) * 100)
      : 0;

  return (
    <section
      aria-label="Campus Pulse Live Overview"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#3478F6]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#14213D]">Campus Pulse</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-[#16A34A] ring-1 ring-emerald-200/80">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#16A34A] opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#16A34A]" />
                </span>
                Live Ops
              </span>
              {data.is_demo_data && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  Sample Demo Data
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Real-time infrastructure health, active resolution throughput, and campus hotspots
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="h-3.5 w-3.5 text-[#3478F6]" />
            Avg resolution:{' '}
            <strong className="font-semibold text-[#14213D] tabular-nums">
              {data.avg_resolution_hours}h
            </strong>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            Resolution rate:{' '}
            <strong className="font-semibold text-[#16A34A] tabular-nums">{resolutionRate}%</strong>
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/70 bg-[#F8FAFC] p-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Reported</span>
            <Activity className="h-3.5 w-3.5 text-[#14213D]" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#14213D] tabular-nums">
            {data.total_reported}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {data.pending_triage} awaiting triage
          </p>
        </div>

        <div className="rounded-xl border border-blue-200/70 bg-[#EAF2FF]/65 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#1D4ED8]">
            <span>Being Resolved</span>
            <Wrench className="h-3.5 w-3.5 text-[#3478F6]" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#14213D] tabular-nums">
            {data.being_resolved}
          </p>
          <p className="mt-1 text-[11px] text-slate-600">Acknowledged, assigned & active</p>
        </div>

        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/55 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#16A34A]">
            <span>Resolved Issues</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#14213D] tabular-nums">
            {data.resolved_issues}
          </p>
          <p className="mt-1 text-[11px] text-slate-600">{resolutionRate}% closed cleanly</p>
        </div>

        <div className="rounded-xl border border-red-200/70 bg-red-50/55 p-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-[#EF4444]">
            <span>High-Priority Open</span>
            <AlertOctagon className="h-3.5 w-3.5 text-[#EF4444]" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#14213D] tabular-nums">
            {data.high_priority_issues}
          </p>
          <p className="mt-1 text-[11px] text-slate-600">High & critical open tickets</p>
        </div>
      </div>

      {!compact && data.frequently_reported_locations.length > 0 && (
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Building2 className="h-3.5 w-3.5 text-[#3478F6]" />
              Frequently Reported Campus Locations
            </h3>
            <span className="text-[11px] text-slate-400">Open vs. total volume</span>
          </div>
          <div className="space-y-2.5">
            {data.frequently_reported_locations.map((loc) => {
              const totalPct = Math.round((loc.total_issues / maxLocationCount) * 100);
              const openPct = Math.round((loc.open_issues / maxLocationCount) * 100);
              return (
                <div key={loc.location} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-5 sm:col-span-4 truncate font-medium text-[#14213D]">
                    {loc.location}
                  </div>
                  <div className="col-span-5 sm:col-span-6">
                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[#EAF2FF] ring-1 ring-inset ring-blue-200"
                        style={{ width: `${totalPct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-[#3478F6] transition-all duration-500"
                        style={{ width: `${openPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="col-span-2 text-right text-slate-600 tabular-nums">
                    <span className="font-semibold text-[#14213D]">{loc.open_issues}</span>
                    <span className="text-slate-400">/{loc.total_issues}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
