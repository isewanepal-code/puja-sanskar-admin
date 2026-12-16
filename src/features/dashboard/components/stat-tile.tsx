import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export type Stat = {
  label: string;
  value: string;
  note?: string;
  href: string;
  tone?: 'good' | 'bad' | 'warn';
};

const EDGE = {
  good: 'border-l-success',
  bad: 'border-l-destructive',
  warn: 'border-l-warning',
} as const;

// One figure that opens the screen it comes from.
export function StatTile({ label, value, note, href, tone }: Stat) {
  return (
    <Link
      href={href}
      className={cn(
        'panel grid content-start gap-1 border-l-4 transition-colors hover:border-primary',
        tone ? EDGE[tone] : 'border-l-border',
      )}
    >
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="font-heading text-2xl font-semibold tabular-nums">{value}</span>
      {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
    </Link>
  );
}
