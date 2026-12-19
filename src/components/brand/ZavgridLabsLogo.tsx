import { cn } from '@/lib/utils';

interface ZavgridLabsLogoProps {
  className?: string;
  compact?: boolean;
}

/**
 * Official Zavgrid Labs Logo Lockup (Grid Modular 3x3).
 * Canonical 240x240 Z monogram: 5 Ink Charcoal (#111315) base blocks +
 * 2 Quantum Cyan (#007F99) diagonal accent blocks (Zavgrid Labs theme).
 */
export function ZavgridLabsLogo({
  className,
  compact = false,
}: ZavgridLabsLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={compact ? 28 : 34}
        height={compact ? 28 : 34}
        viewBox="0 0 240 240"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Horizontal connectors (top & bottom rows) */}
        <line x1="52" y1="52" x2="188" y2="52" stroke="#111315" strokeWidth="12" strokeLinecap="round" />
        <line x1="52" y1="188" x2="188" y2="188" stroke="#111315" strokeWidth="12" strokeLinecap="round" />
        {/* Diagonal connector: bottom-left to center */}
        <line x1="52" y1="188" x2="120" y2="120" stroke="#111315" strokeWidth="12" strokeLinecap="round" />
        {/* Diagonal connector: center to top-right (Quantum Cyan) */}
        <line x1="120" y1="120" x2="188" y2="52" stroke="#007F99" strokeWidth="12" strokeLinecap="round" />

        {/* Base blocks (Ink Charcoal #111315) */}
        <rect x="25" y="25" width="54" height="54" rx="11" fill="#111315" />
        <rect x="93" y="25" width="54" height="54" rx="11" fill="#111315" />
        <rect x="25" y="161" width="54" height="54" rx="11" fill="#111315" />
        <rect x="93" y="161" width="54" height="54" rx="11" fill="#111315" />
        <rect x="161" y="161" width="54" height="54" rx="11" fill="#111315" />

        {/* Accent blocks (center & top-right — Quantum Cyan #007F99) */}
        <rect x="93" y="93" width="54" height="54" rx="11" fill="#007F99" />
        <rect x="161" y="25" width="54" height="54" rx="11" fill="#007F99" />
      </svg>

      <span className="flex flex-col leading-none">
        <span className="font-wordmark text-[15px] font-bold tracking-[0.04em] text-[#111315]">
          ZAVGRID
        </span>
        {!compact && (
          <span className="mt-1 text-[8.5px] font-medium uppercase tracking-[0.16em] text-[#007F99]">
            AI LABS &amp; R&amp;D
          </span>
        )}
      </span>
    </span>
  );
}
