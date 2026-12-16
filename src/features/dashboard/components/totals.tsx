import { getTranslations } from 'next-intl/server';

import { formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';

import type { getTotals } from '../api/server';
import { StatTile, type Stat } from './stat-tile';

type Totals = Awaited<ReturnType<typeof getTotals>>;

// Since the shop began: orders, sales, customers and staff.
export async function AllTime({ totals }: { totals: Totals }) {
  const t = await getTranslations('dashboard.totals');
  const tr = (await getTranslations('dashboard.totals.roles')) as unknown as {
    (role: string): string;
    has: (role: string) => boolean;
  };
  const { orders, bills, customers, staff } = totals;
  const roleName = (role: string) => (tr.has(role) ? tr(role) : t('customRole'));
  const tiles: Stat[] = [
    {
      label: t('orders'),
      value: String(orders.total),
      note: t('ordersNote', { online: orders.online, counter: orders.counter }),
      href: routes.orders(),
    },
    {
      label: t('orderValue'),
      value: formatMoney(orders.value, 'en'),
      note: t('statusNote', {
        completed: orders.completed,
        open: orders.open,
        cancelled: orders.cancelled,
      }),
      href: routes.orders(),
    },
    {
      label: t('billed'),
      value: formatMoney(bills.value, 'en'),
      note: t('billsNote', { count: bills.total }),
      href: routes.salesBook(),
      tone: 'good',
    },
    {
      label: t('customers'),
      value: String(customers.total),
      note: t('customersNote', { recent: customers.recent, off: customers.turnedOff }),
      href: routes.customers(),
    },
    {
      label: t('buyers'),
      value: String(customers.ordered),
      note: t('buyersNote', { repeat: customers.repeat }),
      href: routes.customers(),
    },
    {
      label: t('staff'),
      value: String(staff.total),
      note: [
        ...staff.byRole.map((row) => `${roleName(row.role)} ${row.count}`),
        ...(staff.turnedOff ? [t('off', { count: staff.turnedOff })] : []),
      ].join(' · '),
      href: routes.staff(),
    },
  ];
  return (
    <section className="grid gap-3">
      <h2 className="text-base font-semibold">{t('title')}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((tile) => (
          <StatTile key={tile.label} {...tile} />
        ))}
      </div>
    </section>
  );
}
