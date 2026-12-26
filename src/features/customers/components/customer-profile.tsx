'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { ErrorState, LoadingState } from '@/components/feedback';
import { Badge } from '@/components/ui/badge';
import { OrderStatusBadge } from '@/features/sales';
import { Link } from '@/i18n/navigation';
import { isApiError, request, type Schema } from '@/lib/api';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';

type Profile = Schema<'CustomerProfileResponse'>;
type Order = Profile['orders'][number];
type Item = Order['singles'][number];

const money = (amount: string) => formatMoney(amount, 'en');

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'bad' }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={`mt-1 font-heading text-xl font-semibold tabular-nums ${tone === 'bad' ? 'text-destructive' : ''}`}
      >
        {value}
      </div>
    </div>
  );
}

function Lines({ items, name }: { items: Item[]; name: (i: Item) => string }) {
  return (
    <ul className="grid gap-1 text-sm">
      {items.map((item) => (
        <li key={item.sku} className="grid grid-cols-[1fr_auto_auto] gap-3">
          <span className="min-w-0 truncate">
            {name(item)} <span className="text-xs text-muted-foreground">{item.label}</span>
          </span>
          <span className="text-muted-foreground tabular-nums">
            {item.quantity} × {money(item.unitPrice)}
          </span>
          <span className="w-24 text-right tabular-nums">{money(item.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}

function OrderCard({ order, ne }: { order: Order; ne: boolean }) {
  const t = useTranslations('customerProfile');
  const ts = useTranslations('socialSale.platforms');
  const tc = useTranslations('orders.channel');
  const pick = (i: { nameNe: string; nameEn: string }) => (ne ? i.nameNe : i.nameEn) || i.nameEn;
  const cancelled = order.status === 'CANCELLED';
  return (
    <article
      className={`grid gap-3 rounded-xl border border-border bg-card p-4 ${cancelled ? 'opacity-70' : ''}`}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Link href={routes.order(order.id)} className="font-semibold text-primary hover:underline">
          {order.number}
        </Link>
        <OrderStatusBadge status={order.status as never} />
        <span className="text-sm text-muted-foreground">
          {formatDateTime(order.createdAt, 'en')} · {tc(order.channel as 'ONLINE')}
          {order.socialPlatform ? ` (${ts(order.socialPlatform)})` : ''} ·{' '}
          {t(order.fulfilment === 'DELIVERY' ? 'fulfilments.DELIVERY' : 'fulfilments.PICKUP')}
        </span>
        <span className="ml-auto font-heading text-lg font-semibold tabular-nums">
          {money(order.total)}
        </span>
      </header>

      {order.singles.length > 0 ? (
        <div className="grid gap-1">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase">{t('items')}</h4>
          <Lines items={order.singles} name={pick} />
        </div>
      ) : null}
      {order.kits.map((kit) => (
        <div key={kit.bundleNo} className="grid gap-1 rounded-lg bg-muted/40 p-3">
          <h4 className="text-sm font-semibold">
            {t('kit')}: {(ne ? kit.nameNe : kit.nameEn) || kit.nameEn || kit.code}
          </h4>
          <Lines items={kit.items} name={pick} />
        </div>
      ))}

      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{t('subtotal')}</dt>
          <dd className="tabular-nums">{money(order.subtotal)}</dd>
        </div>
        {Number(order.discount) > 0 ? (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('discount')}</dt>
            <dd className="tabular-nums">− {money(order.discount)}</dd>
          </div>
        ) : null}
        {Number(order.deliveryFee) > 0 ? (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('deliveryFee')}</dt>
            <dd className="tabular-nums">{money(order.deliveryFee)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{t('paid')}</dt>
          <dd className="tabular-nums">{money(order.paid)}</dd>
        </div>
        {Number(order.due) > 0 ? (
          <div className="flex justify-between text-destructive">
            <dt>{t('due')}</dt>
            <dd className="tabular-nums">{money(order.due)}</dd>
          </div>
        ) : null}
      </dl>

      {order.payments.length > 0 ? (
        <ul className="grid gap-0.5 text-xs text-muted-foreground">
          {order.payments.map((p) => (
            <li key={`${p.paidAt}${p.amount}${p.method}`}>
              {formatDateTime(p.paidAt, 'en')} · {p.kind === 'REFUND' ? t('refund') : t('payment')}{' '}
              {money(p.amount)} · {p.method}
              {p.reference ? ` · ${p.reference}` : ''}
              {p.status !== 'RECORDED' ? ` · ${p.status}` : ''}
            </li>
          ))}
        </ul>
      ) : null}

      <footer className="grid gap-0.5 text-xs text-muted-foreground">
        {order.address ? (
          <div>
            {t('address')}: {order.address}
          </div>
        ) : null}
        {order.neededBy ? (
          <div>
            {t('neededBy')}: {formatDate(order.neededBy, 'en')}
          </div>
        ) : null}
        {order.note ? (
          <div>
            {t('note')}: {order.note}
          </div>
        ) : null}
        {order.cancelReason ? (
          <div>
            {t('cancelReason')}: {order.cancelReason}
          </div>
        ) : null}
        {order.returns > 0 ? <div>{t('returns', { count: order.returns })}</div> : null}
        <div>
          {order.branchName}
          {order.staffName ? ` · ${t('enteredBy')} ${order.staffName}` : ''}
        </div>
      </footer>
    </article>
  );
}

// One customer, known by phone: who they are, what they buy, and every order in full.
export function CustomerProfileScreen() {
  const t = useTranslations('customerProfile');
  const ts = useTranslations('socialSale.platforms');
  const tc = useTranslations('orders.channel');
  const ne = useLocale() === 'ne';
  const phone = useSearchParams().get('phone') ?? '';
  const profile = useQuery({
    queryKey: ['customer-profile', phone],
    enabled: phone !== '',
    queryFn: () =>
      request<Profile>('GET', `/admin/customer-profile?phone=${encodeURIComponent(phone)}`),
  });

  if (profile.isPending) return <LoadingState />;
  if (profile.isError)
    return (
      <ErrorState message={isApiError(profile.error) ? profile.error.message : t('notFound')} />
    );
  const p = profile.data;
  const pick = (i: { nameNe: string; nameEn: string }) => (ne ? i.nameNe : i.nameEn) || i.nameEn;
  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-heading text-2xl font-semibold">{p.name}</h2>
          {p.userId ? <Badge tone="success">{t('siteAccount')}</Badge> : null}
          {p.stats.channels.map((c) => (
            <Badge key={c.channel} tone="info">
              {tc(c.channel as 'ONLINE')} · {c.orders}
            </Badge>
          ))}
          {p.stats.platforms.map((pl) => (
            <Badge key={pl}>{ts(pl)}</Badge>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {p.phone}
          {p.email ? ` · ${p.email}` : ''}
          {p.registeredAt
            ? ` · ${t('registered', { date: formatDate(p.registeredAt, 'en') })}`
            : ''}
        </p>
        {p.note ? <p className="text-sm">{p.note}</p> : null}
      </header>

      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label={t('orders')} value={String(p.stats.orders)} />
        <Stat label={t('spent')} value={money(p.stats.spent)} />
        <Stat label={t('paid')} value={money(p.stats.paid)} />
        <Stat
          label={t('due')}
          value={money(p.stats.due)}
          tone={Number(p.stats.due) > 0 ? 'bad' : undefined}
        />
        <Stat label={t('average')} value={money(p.stats.average)} />
        <Stat
          label={t('customerSince')}
          value={p.stats.firstOrderAt ? formatDate(p.stats.firstOrderAt, 'en') : '—'}
        />
      </section>
      <p className="-mt-3 text-xs text-muted-foreground">
        {t('last', { date: p.stats.lastOrderAt ? formatDateTime(p.stats.lastOrderAt, 'en') : '—' })}
        {p.stats.cancelled > 0 ? ` · ${t('cancelled', { count: p.stats.cancelled })}` : ''}
      </p>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="panel grid content-start gap-2">
          <h3 className="font-semibold">{t('topItems')}</h3>
          {p.topItems.length === 0 ? <p className="text-sm text-muted-foreground">—</p> : null}
          <ul className="grid gap-1 text-sm">
            {p.topItems.map((i) => (
              <li key={i.key} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {pick(i)} <span className="text-xs text-muted-foreground">{i.label}</span>
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {i.quantity} · {t('times', { count: i.times })}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel grid content-start gap-2">
          <h3 className="font-semibold">{t('topKits')}</h3>
          {p.topKits.length === 0 ? <p className="text-sm text-muted-foreground">—</p> : null}
          <ul className="grid gap-1 text-sm">
            {p.topKits.map((i) => (
              <li key={i.key} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">{pick(i)}</span>
                <span className="text-muted-foreground tabular-nums">
                  {t('times', { count: i.times })}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="panel grid content-start gap-2">
          <h3 className="font-semibold">{t('addresses')}</h3>
          {p.addresses.length === 0 ? <p className="text-sm text-muted-foreground">—</p> : null}
          <ul className="grid gap-1 text-sm">
            {p.addresses.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="font-semibold">{t('history', { count: p.orders.length })}</h3>
        {p.orders.map((order) => (
          <OrderCard key={order.id} order={order} ne={ne} />
        ))}
      </section>
    </div>
  );
}
