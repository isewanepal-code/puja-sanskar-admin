import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

import { Spinner } from './spinner';

type LoadingStateProps = {
  label?: string;
  // Placeholder cards that hold the layout while a grid loads.
  cards?: number;
  // A small one-line version for inside a modal, a panel or a table cell.
  compact?: boolean;
  className?: string;
};

// What every screen, panel and modal shows while it waits: a spinner and a short word, centred.
export function LoadingState({ label, cards = 0, compact = false, className }: LoadingStateProps) {
  const t = useTranslations('common');
  const text = label ?? t('loading');

  if (cards > 0) {
    return (
      <div className={cn('grid-products grid', className)} role="status" aria-live="polite">
        <span className="sr-only">{text}</span>
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="skeleton sk-card" aria-hidden="true" />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center gap-2.5 text-sm text-muted-foreground',
        compact ? 'py-3' : 'py-12',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <Spinner size={compact ? 16 : 20} />
      <span>{text}</span>
    </div>
  );
}
