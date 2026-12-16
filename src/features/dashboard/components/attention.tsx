import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export type AttentionCounts = {
  orders: number;
  returns: number;
  lists: number;
  questions: number;
  out: number;
  low: number;
  expiring: number;
};

// Only what is waiting shows, each opening the screen where it is dealt with.
export async function Attention({ counts }: { counts: AttentionCounts }) {
  const t = await getTranslations('dashboard.attention');
  const hrefs: Record<keyof AttentionCounts, string> = {
    orders: `${routes.orders()}?status=PENDING`,
    returns: routes.returnRequests(),
    lists: routes.listPhotos(),
    questions: routes.questions(),
    out: routes.stock('out'),
    low: routes.stock('low'),
    expiring: routes.expiring(),
  };
  const waiting = (Object.keys(hrefs) as (keyof AttentionCounts)[]).filter(
    (key) => counts[key] > 0,
  );
  return (
    <section className="panel flex flex-wrap items-center gap-3">
      <h2 className="mr-1 text-base font-semibold">{t('title')}</h2>
      {waiting.length === 0 ? (
        <p className="text-sm text-success">{t('none')}</p>
      ) : (
        waiting.map((key) => (
          <Link
            key={key}
            href={hrefs[key]}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm hover:border-primary',
              (key === 'out' || key === 'orders') && 'border-destructive/40 bg-destructive/5',
            )}
          >
            <span className="font-semibold tabular-nums">{counts[key]}</span>
            {t(key)}
          </Link>
        ))
      )}
    </section>
  );
}
