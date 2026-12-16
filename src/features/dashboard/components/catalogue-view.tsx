import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

import type { getAllKits, getCatalogue } from '../api/server';
import { StatTile } from './stat-tile';

type Catalogue = Awaited<ReturnType<typeof getCatalogue>>;
type Kits = Awaited<ReturnType<typeof getAllKits>>;

function Panel({
  title,
  href,
  open,
  children,
}: {
  title: string;
  href?: string;
  open?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel grid content-start gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {href ? (
          <Link href={href} className="text-sm text-primary">
            {open}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

// A table that scrolls inside its panel when long.
function Sheet({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
          <tr className="border-b border-border">
            {head.map((label, i) => (
              <th
                key={label}
                className={cn('py-2 font-medium', i ? 'pl-3 text-right' : 'text-left')}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border tabular-nums">{children}</tbody>
      </table>
    </div>
  );
}

const NUMBER = 'py-2 pl-3 text-right';

function Status({ shown, yes, no }: { shown: boolean; yes: string; no: string }) {
  return (
    <span className={shown ? 'text-success' : 'text-muted-foreground'}>{shown ? yes : no}</span>
  );
}

export async function CatalogueView({
  catalogue,
  kits,
  locale,
}: {
  catalogue: Catalogue;
  kits: Kits;
  locale: string;
}) {
  const t = await getTranslations('dashboard.catalogue');
  const { items, pujas } = catalogue;
  const name = (row: { nameEn: string; nameNe: string }) =>
    locale === 'ne' ? row.nameNe : row.nameEn;
  const split = (row: { total: number; shown: number }) =>
    t('split', { shown: row.shown, hidden: row.total - row.shown });

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={t('items')}
          value={String(items.total)}
          note={split(items)}
          href={routes.products()}
        />
        <StatTile
          label={t('kits')}
          value={String(catalogue.kits.total)}
          note={split(catalogue.kits)}
          href={routes.kits()}
        />
        <StatTile
          label={t('pujas')}
          value={String(pujas.total)}
          note={`${split(pujas)} · ${t('withKit', { count: pujas.withKit })}`}
          href={routes.pujas()}
        />
        <StatTile
          label={t('noPrice')}
          value={String(items.withoutPrice)}
          note={t('noPhoto', { count: items.withoutPhoto })}
          href={routes.products()}
          tone={items.withoutPrice + items.withoutPhoto > 0 ? 'bad' : 'good'}
        />
      </div>

      <Panel title={t('everyKit')} href={routes.kits()} open={t('open')}>
        {kits.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noKits')}</p>
        ) : (
          <Sheet head={[t('kit'), t('puja'), t('price'), t('canSell'), t('status')]}>
            {kits.map((kit) => (
              <tr key={kit.id}>
                <td className="py-2">
                  <Link href={routes.kit(kit.id)} className="hover:text-primary">
                    {name(kit)}
                  </Link>
                  {kit.tier ? (
                    <span className="ml-2 text-xs text-muted-foreground">{kit.tier}</span>
                  ) : null}
                </td>
                <td className={NUMBER}>{kit.puja ? name(kit.puja) : '—'}</td>
                <td className={NUMBER}>{formatMoney(kit.salePrice, 'en')}</td>
                <td className={cn(NUMBER, kit.availableCount <= 0 && 'text-destructive')}>
                  {kit.availableCount}
                </td>
                <td className={NUMBER}>
                  <Status shown={kit.isActive} yes={t('shown')} no={t('hidden')} />
                </td>
              </tr>
            ))}
          </Sheet>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={t('byCategory')} href={routes.products()} open={t('allItems')}>
          <Sheet head={[t('category'), t('items'), t('shown'), t('hidden')]}>
            {items.byCategory.map((row) => (
              <tr key={row.id}>
                <td className="py-2">{name(row)}</td>
                <td className={cn(NUMBER, 'font-semibold')}>{row.total}</td>
                <td className={NUMBER}>{row.shown}</td>
                <td className={NUMBER}>{row.total - row.shown}</td>
              </tr>
            ))}
          </Sheet>
        </Panel>

        <Panel title={t('unfinished')}>
          {items.needsWork.length === 0 ? (
            <p className="text-sm text-success">{t('allDone')}</p>
          ) : (
            <Sheet head={[t('item'), t('missing')]}>
              {items.needsWork.map((row) => (
                <tr key={row.id}>
                  <td className="py-2">
                    <Link href={routes.item(row.id)} className="hover:text-primary">
                      {name(row)}
                    </Link>
                  </td>
                  <td className={cn(NUMBER, 'text-destructive')}>{t(`lacks.${row.missing}`)}</td>
                </tr>
              ))}
            </Sheet>
          )}
        </Panel>

        <Panel title={t('everyPuja')} href={routes.pujas()} open={t('open')}>
          <Sheet head={[t('puja'), t('kits'), t('kitsShown'), t('status')]}>
            {pujas.rows.map((row) => (
              <tr key={row.id}>
                <td className="py-2">
                  <Link href={routes.puja(row.id)} className="hover:text-primary">
                    {name(row)}
                  </Link>
                </td>
                <td className={NUMBER}>{row.kits}</td>
                <td className={NUMBER}>{row.kitsShown}</td>
                <td className={NUMBER}>
                  <Status shown={row.shown > 0} yes={t('shown')} no={t('hidden')} />
                </td>
              </tr>
            ))}
          </Sheet>
        </Panel>

        <Panel title={t('byGroup')}>
          <Sheet head={[t('group'), t('pujas'), t('shown'), t('haveKit')]}>
            {pujas.byGroup.map((row) => (
              <tr key={row.id}>
                <td className="py-2">{name(row)}</td>
                <td className={cn(NUMBER, 'font-semibold')}>{row.total}</td>
                <td className={NUMBER}>{row.shown}</td>
                <td className={NUMBER}>{row.withKit}</td>
              </tr>
            ))}
            {pujas.ungrouped > 0 ? (
              <tr>
                <td className="py-2 text-muted-foreground">{t('noGroup')}</td>
                <td className={cn(NUMBER, 'font-semibold')}>{pujas.ungrouped}</td>
                <td className={NUMBER}>—</td>
                <td className={NUMBER}>—</td>
              </tr>
            ) : null}
          </Sheet>
        </Panel>
      </div>
    </div>
  );
}
