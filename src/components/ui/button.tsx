import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007F99] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F8FA] disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-[#007F99] text-white hover:bg-[#006378] active:bg-[#004E5F]',
        dark:
          'bg-[#111315] text-white hover:bg-[#2D333B]',
        outline:
          'border border-[#C7D0DC] bg-white text-[#111315] hover:border-[#111315] hover:bg-[#F6F8FA]',
        secondary:
          'bg-[#EEF2F6] text-[#111315] hover:bg-[#E2E7EE]',
        ghost:
          'text-[#525B66] hover:bg-[#EEF2F6] hover:text-[#111315]',
        link: 'text-[#007F99] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-5 rounded-[8px]',
        sm: 'h-9 px-3.5 text-xs rounded-[8px]',
        lg: 'h-11 px-6 text-sm rounded-[8px]',
        icon: 'h-9 w-9 rounded-[8px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
