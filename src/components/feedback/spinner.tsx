import { Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';

// The one spinning mark for anything that is still loading. It carries no words: pair it with a
// label (LoadingState does) or, inside a button, leave the button's own text beside it.
export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <Loader2
      size={size}
      aria-hidden="true"
      className={cn('shrink-0 animate-spin text-primary motion-reduce:animate-none', className)}
    />
  );
}
