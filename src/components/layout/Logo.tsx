/**
 * BoroughLedger mark: a building outline whose floors are ledger lines.
 */
export function LogoMark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden>
      <rect width="36" height="36" rx="8" fill="#EEF2EF" />
      <path d="M10 28V12.5L18 8l8 4.5V28" fill="none" stroke="#294C3D" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M13.5 16.5h9M13.5 20.25h9M13.5 24h9" stroke="#5E8A72" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 28h20" stroke="#294C3D" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      <div className="leading-tight">
        <div className="text-[16px] font-semibold tracking-[-0.01em] text-white">BoroughLedger</div>
        <div className="text-[11px] text-[#9DB3A8]">Property analytics</div>
      </div>
    </div>
  )
}
