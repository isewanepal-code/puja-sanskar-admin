import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';

import { getPaymentMethodLabel, type getSummary, type getTopItems } from '../api/server';
import { BarRow } from './bar-row';

type TopItems = Awaited<ReturnType<typeof getTopItems>>;
type Methods = Awaited<ReturnType<typeof getSummary>>['collections']['byMethod'];

export async function TopItems({ items }: { items: TopItems }) {
  const t = await getTranslations('dashboard.top');
  const money = (amount: string) => formatMoney(amount, 'en');
  return (
    <div className="panel grid content-start gap-3 lg:col-span-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{t('title')}</h2>
        <Link href={routes.itemSales()} className="text-sm text-primary">
          {t('all')}
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('none')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2 text-left font-medium">{t('item')}</th>
                <th className="py-2 text-right font-medium">{t('sold')}</th>
                <th className="py-2 text-right font-medium">{t('value')}</th>
                <th className="py-2 text-right font-medium">{t('left')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3">
                    {item.name}
                    <span className="ml-2 text-xs text-muted-foreground">{item.pack}</span>
                  </td>
                  <td className="py-2 text-right font-semibold">{item.sold}</td>
                  <td className="py-2 text-right">{money(item.value)}</td>
                  <td className={`py-2 text-right ${item.left <= 0 ? 'text-destructive' : ''}`}>
                    {item.left}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// How customers paid in the days shown.
export async function PaymentMethods({ methods }: { methods: Methods }) {
  const t = await getTranslations('dashboard.methods');
  const methodLabel = await getPaymentMethodLabel(await getLocale());
  const top = Math.max(...methods.map((row) => Number(row.receipts)), 1);
  return (
    <div className="panel grid content-start gap-3">
      <h2 className="text-base font-semibold">{t('title')}</h2>
      {methods.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('none')}</p>
      ) : (
        methods.map((row) => (
          <BarRow
            key={row.method}
            label={methodLabel(row.method)}
            value={Number(row.receipts)}
            max={top}
            display={formatMoney(row.receipts, 'en')}
          />
        ))
      )}
    </div>
  );
}
