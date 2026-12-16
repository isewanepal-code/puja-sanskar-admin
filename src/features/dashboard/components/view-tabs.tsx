import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export const VIEWS = ['business', 'catalogue'] as const;
export type View = (typeof VIEWS)[number];

// The money of the shop, or what it has to sell.
export function ViewTabs({ current, label }: { current: View; label: (view: View) => string }) {
  return (
    <nav className="flex gap-1 border-b border-border" aria-label="View">
      {VIEWS.map((view) => (
        <Link
          key={view}
          href={view === 'business' ? '/' : `/?view=${view}`}
          aria-current={view === current ? 'page' : undefined}
          className={cn(
            '-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors',
            view === current
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {label(view)}
        </Link>
      ))}
    </nav>
  );
}
