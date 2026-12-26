'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { BsDatePicker } from '@/components/ui/bs-date-picker';
import { Input, Switch } from '@/components/ui/input';
import { PhoneInput } from '@/components/ui/phone-input';
import { Link } from '@/i18n/navigation';
import { request, type Schema } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

import { PLATFORMS, type SocialForm } from './social';
import type { SaleForm } from './types';

type Listed = Schema<'SocialCustomerListedResponse'>;
type Detail = Schema<'SocialCustomerDetailResponse'>;

function Field({ text, error, children }: { text: string; error?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      {text}
      {children}
      {error ? <span className="text-destructive">{error}</span> : null}
    </label>
  );
}

type Props = {
  social: SocialForm;
  sale: SaleForm;
  errors: Record<string, string>;
  onSocial: (patch: Partial<SocialForm>) => void;
  onSale: (patch: Partial<SaleForm>) => void;
};

// Who bought and how it reaches them: the chat app, the phone (found or added), the name and
// the delivery or pickup. An old customer is recognised by phone, so nobody is added twice.
export function SocialDetails({ social, sale, errors, onSocial, onSale }: Props) {
  const t = useTranslations('socialSale');
  const phone = sale.contactPhone;
  const full = `+977${phone}`;

  const found = useQuery({
    queryKey: ['social-customers', phone],
    enabled: phone.length >= 5,
    queryFn: () => request<Listed[]>('GET', `/admin/social-customers?q=${phone}`),
  });
  const known = found.data?.find((c) => c.phone === full);
  const similar = (found.data ?? []).filter((c) => c.phone !== full).slice(0, 4);
  const history = useQuery({
    queryKey: ['social-customer', known?.id],
    enabled: !!known,
    queryFn: () => request<Detail>('GET', `/admin/social-customers/${known?.id}`),
  });

  // An old customer's name and address come in once, unless something was already typed.
  const filled = useRef<string>('');
  useEffect(() => {
    if (!known || filled.current === known.id) return;
    filled.current = known.id;
    if (!sale.contactName) onSale({ contactName: known.name });
    if (!social.addressLine && known.addressLine)
      onSocial({
        addressLine: known.addressLine,
        area: known.area ?? '',
        city: known.city ?? '',
        landmark: known.landmark ?? '',
      });
    // Only the customer being found matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known?.id]);

  const delivery = social.fulfilment === 'DELIVERY';

  return (
    <section className="grid gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="grid gap-1.5">
        <span className="text-xs text-muted-foreground">{t('platform')}</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('platform')}>
          {PLATFORMS.map((platform) => (
            <button
              key={platform}
              type="button"
              aria-pressed={social.platform === platform}
              onClick={() => onSocial({ platform })}
              className={cn(
                'h-9 rounded-lg border px-3 text-sm font-medium',
                social.platform === platform
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border hover:bg-muted',
              )}
            >
              {t(`platforms.${platform}`)}
            </button>
          ))}
        </div>
        {errors.platform ? (
          <span className="text-xs text-destructive">{errors.platform}</span>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="grid content-start gap-3">
          <Field text={t('phone')} error={errors.contactPhone}>
            <PhoneInput
              value={phone}
              onChange={(e) => onSale({ contactPhone: e.target.value })}
              aria-invalid={!!errors.contactPhone}
            />
          </Field>
          {phone.length === 10 && !errors.contactPhone ? (
            <div className="text-xs">
              {found.isFetching ? (
                <span className="text-muted-foreground">{t('looking')}</span>
              ) : known ? (
                <Badge tone="success">{t('existing')}</Badge>
              ) : (
                <Badge tone="info">{t('newCustomer')}</Badge>
              )}
            </div>
          ) : similar.length > 0 ? (
            <ul
              className="grid gap-1 rounded-lg border border-border p-1 text-sm"
              aria-label={t('matches')}
            >
              {similar.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left hover:bg-muted"
                    onClick={() => onSale({ contactPhone: c.phone.replace(/^\+977/, '') })}
                  >
                    <span className="truncate">{c.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {c.phone.replace(/^\+977/, '')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <Field text={t('name')} error={errors.contactName}>
            <Input
              value={sale.contactName}
              onChange={(e) => onSale({ contactName: e.target.value })}
              aria-invalid={!!errors.contactName}
            />
          </Field>

          {known && history.data ? (
            <div className="grid gap-1.5 rounded-lg bg-muted/50 p-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="font-medium">
                  {t('history')}{' '}
                  <Link
                    href={routes.customerProfile(known.phone)}
                    className="text-xs font-normal text-primary hover:underline"
                  >
                    {t('fullProfile')}
                  </Link>
                </span>
                <span className="text-xs text-muted-foreground">
                  {t('orderCount', { count: history.data.orderCount })} ·{' '}
                  {formatMoney(history.data.spent, 'en')}
                </span>
              </div>
              {history.data.orders.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t('noOrders')}</p>
              ) : (
                <ul className="grid gap-0.5 text-xs">
                  {history.data.orders.slice(0, 5).map((o) => (
                    <li key={o.id} className="flex justify-between gap-2">
                      <Link href={routes.order(o.id)} className="text-primary hover:underline">
                        {o.number}
                      </Link>
                      <span className="text-muted-foreground">
                        {o.socialPlatform ? t(`platforms.${o.socialPlatform}`) : o.channel} ·{' '}
                        {formatDate(o.createdAt, 'en')}
                      </span>
                      <span className="tabular-nums">{formatMoney(o.total, 'en')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        <div className="grid content-start gap-3">
          <div className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">{t('how')}</span>
            <div
              className="inline-flex w-fit rounded-lg bg-muted p-0.5"
              role="group"
              aria-label={t('how')}
            >
              {(['PICKUP', 'DELIVERY'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={social.fulfilment === kind}
                  onClick={() => onSocial({ fulfilment: kind })}
                  className={cn(
                    'h-8 rounded-md px-4 text-sm font-semibold',
                    social.fulfilment === kind ? 'bg-card shadow-sm' : 'text-muted-foreground',
                  )}
                >
                  {t(`fulfilments.${kind}`)}
                </button>
              ))}
            </div>
          </div>
          {delivery ? (
            <>
              <Field text={t('addressLine')} error={errors.addressLine}>
                <Input
                  value={social.addressLine}
                  onChange={(e) => onSocial({ addressLine: e.target.value })}
                  aria-invalid={!!errors.addressLine}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field text={t('area')}>
                  <Input value={social.area} onChange={(e) => onSocial({ area: e.target.value })} />
                </Field>
                <Field text={t('city')}>
                  <Input value={social.city} onChange={(e) => onSocial({ city: e.target.value })} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field text={t('landmark')}>
                  <Input
                    value={social.landmark}
                    onChange={(e) => onSocial({ landmark: e.target.value })}
                  />
                </Field>
                <Field text={t('deliveryFee')} error={errors.deliveryFee}>
                  <Input
                    inputMode="decimal"
                    value={social.deliveryFee}
                    onChange={(e) => onSocial({ deliveryFee: e.target.value })}
                  />
                </Field>
              </div>
              <Field text={t('neededBy')}>
                <BsDatePicker
                  value={social.neededBy}
                  onChange={(neededBy) => onSocial({ neededBy })}
                  aria-label={t('neededBy')}
                />
              </Field>
            </>
          ) : (
            <Switch
              checked={social.handedOver}
              onChange={(e) => onSocial({ handedOver: e.target.checked })}
              label={t('handedOver')}
            />
          )}
        </div>
      </div>
    </section>
  );
}
