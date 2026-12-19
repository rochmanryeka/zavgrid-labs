import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[8px] border text-[11px] font-medium transition-colors',
  {
    variants: {
      variant: {
        eyebrow:
          'border-[#A3DCE8] bg-[#E6F5F8] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#007F99]',
        subtle:
          'border-[#E2E7EE] bg-[#F6F8FA] px-2.5 py-0.5 text-xs text-[#525B66]',
        accent:
          'border-[#A3DCE8] bg-[#E6F5F8] px-2.5 py-0.5 text-xs font-medium text-[#007F99]',
        mono:
          'border-[#E2E7EE] bg-[#F6F8FA] px-2 py-0.5 font-mono text-[11px] text-[#2D333B]',
        pass:
          'border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#0F7B55]',
        warn:
          'border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#B45309]',
        fail:
          'border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#B91C1C]',
      },
    },
    defaultVariants: {
      variant: 'subtle',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
