import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in restricted contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[8px] border border-[#E2E7EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#2D333B] transition-colors hover:border-[#111315] hover:text-[#111315] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007F99]',
        className
      )}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[#0F7B55]" aria-hidden="true" />
          <span>{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 text-[#525B66]" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
