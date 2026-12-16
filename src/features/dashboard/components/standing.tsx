import { getTranslations } from 'next-intl/server';

import { formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';

import { StatTile, type Stat } from './stat-tile';

// Where the shop stands right now: owed to it, owed by it, money held and goods held.
export async function Standing({
  customers,
  suppliers,
  cash,
  stock,
}: {
  customers: { due: string; refunds: string } | null;
  suppliers: { total: string; suppliers: number } | null;
  cash: { total: string; accounts: number } | null;
  stock: { value: string; unitsIn: number | null; unitsOut: number | null } | null;
}) {
  const t = await getTranslations('dashboard.standing');
  const money = (amount: string) => formatMoney(amount, 'en');
  const tiles: Stat[] = [
    ...(customers
      ? [
          {
            label: t('customers'),
            value: money(customers.due),
            note: t('customersNote', { refunds: money(customers.refunds) }),
            href: routes.receivables(),
            tone: 'warn' as const,
          },
        ]
      : []),
    ...(suppliers
      ? [
          {
            label: t('suppliers'),
            value: money(suppliers.total),
            note: t('suppliersNote', { count: suppliers.suppliers }),
            href: routes.suppliers(),
            tone: 'bad' as const,
          },
        ]
      : []),
    ...(cash
      ? [
          {
            label: t('cash'),
            value: money(cash.total),
            note: t('cashNote', { count: cash.accounts }),
            href: routes.moneyAccounts(),
            tone: 'good' as const,
          },
        ]
      : []),
    ...(stock
      ? [
          {
            label: t('stock'),
            value: money(stock.value),
            note:
              stock.unitsIn === null || stock.unitsOut === null
                ? t('stockNote')
                : t('stockToday', { into: stock.unitsIn, out: stock.unitsOut }),
            href: routes.stock(),
          },
        ]
      : []),
  ];
  if (tiles.length === 0) return null;
  return (
    <section className="grid gap-3">
      <h2 className="text-base font-semibold">{t('title')}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <StatTile key={tile.label} {...tile} />
        ))}
      </div>
    </section>
  );
}
