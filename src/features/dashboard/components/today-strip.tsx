import { getTranslations } from 'next-intl/server';

import { formatDate, formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';

import type { getFlow, getProfit } from '../api/server';
import { StatTile, type Stat } from './stat-tile';

type Flow = Awaited<ReturnType<typeof getFlow>>;
type Profit = Awaited<ReturnType<typeof getProfit>>;

// Today at a glance: what was sold, what it cost, what was spent and what is left.
export async function TodayStrip({
  today,
  flow,
  profit,
  sold,
}: {
  today: string;
  flow: Flow;
  profit: Profit;
  sold: { bills: number; total: string };
}) {
  const t = await getTranslations('dashboard.today');
  const money = (amount: string) => formatMoney(amount, 'en');
  const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString('en', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  const net = Number(profit.netProfit);
  const tiles: Stat[] = [
    {
      label: t('sold'),
      value: money(sold.total),
      note: t('bills', { count: sold.bills }),
      href: routes.salesBook(),
    },
    {
      label: t('moneyIn'),
      value: money(flow.money.receipts),
      note: t('moneyInNote'),
      href: routes.dayBook(),
      tone: 'good',
    },
    {
      label: t('moneyOut'),
      value: money(flow.money.out),
      note: t('moneyOutNote', {
        expenses: money(flow.money.expenses),
        suppliers: money(flow.money.supplierPayments),
      }),
      href: routes.dayBook(),
      tone: 'bad',
    },
    {
      label: t('cost'),
      value: money(profit.costOfSales),
      note: t('costNote'),
      href: routes.profitAndLoss(),
    },
    {
      label: t('expenses'),
      value: money(profit.totalExpenses),
      note: t('expensesNote'),
      href: routes.expenses(),
    },
    {
      label: net < 0 ? t('loss') : t('profit'),
      value: money(profit.netProfit),
      note: t('profitNote'),
      href: routes.profitAndLoss(),
      tone: net < 0 ? 'bad' : 'good',
    },
  ];

  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-base font-semibold">{t('title')}</h2>
        <span className="text-sm text-muted-foreground">
          {weekday}, {formatDate(today, 'en')}
        </span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <StatTile key={tile.label} {...tile} />
        ))}
      </div>
    </section>
  );
}
