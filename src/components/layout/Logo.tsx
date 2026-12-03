/**
 * BoroughLedger mark: a building whose floors are ledger rules, the top floor
 * picked out in the accent like a highlighted line in a ledger.
 */
export function LogoMark({ className = 'size-[22px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 22" className={className} aria-hidden>
      <rect width="22" height="22" rx="6" className="fill-ink" />
      <path d="M6 7.5h10" className="stroke-accent" strokeWidth="1.6" strokeLinecap="round" style={{ filter: 'brightness(1.35)' }} />
      <path d="M6 11h10M6 14.5h10" className="stroke-card" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">BoroughLedger</span>
    </span>
  )
}
