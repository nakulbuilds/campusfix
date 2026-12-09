interface LogoProps {
  compact?: boolean;
  darkText?: boolean;
}

export function Logo({ compact = false, darkText = true }: LogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#14213D] shadow-sm ring-1 ring-[#14213D]/10">
        <svg viewBox="0 0 36 36" className="h-7 w-7" fill="none" aria-hidden="true">
          <path
            d="M9 18C9 13.0294 13.0294 9 18 9H26.5V13.8H18C15.6804 13.8 13.8 15.6804 13.8 18C13.8 20.3196 15.6804 22.2 18 22.2H26.5V27H18C13.0294 27 9 22.9706 9 18Z"
            fill="#EAF2FF"
          />
          <circle cx="24" cy="18" r="3.4" fill="#3478F6" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={`text-[17px] font-bold tracking-tight ${
              darkText ? 'text-[#14213D]' : 'text-white'
            }`}
          >
            Campus<span className="text-[#3478F6]">Fix</span>
          </span>
          <span
            className={`mt-0.5 text-[10px] font-medium tracking-wide uppercase ${
              darkText ? 'text-slate-500' : 'text-slate-300'
            }`}
          >
            Campus Ops
          </span>
        </div>
      )}
    </div>
  );
}
