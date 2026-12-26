'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';

import { useToast } from '@/components/overlays';
import { fieldErrors, isApiError, request, type ApiError, type Schema } from '@/lib/api';
import { routes } from '@/lib/routes';
import { usePageDraft } from '@/lib/use-page-draft';

import { CataloguePanel } from './counter/catalogue-panel';
import { EMPTY_SOCIAL, type SocialForm } from './counter/social';
import { SocialDetails } from './counter/social-details';
import { TicketPanel } from './counter/ticket-panel';
import { EMPTY_FORM, type Line, type Pack, type SaleForm } from './counter/types';

type Order = Schema<'AdminOrderResponse'>;
type Short = {
  sku?: string | null;
  name?: string | null;
  label?: string | null;
  requested?: number;
  available?: number;
};

// "Not enough stock" says which packs, how many are wanted and how many are here.
function shortMessage(
  error: ApiError,
  t: (key: 'notEnough', values: { items: string }) => string,
): string {
  if (error.code !== 'INVENTORY_INSUFFICIENT_STOCK' || error.details.length === 0)
    return error.message;
  const items = (error.details as Short[])
    .map((d) =>
      `${d.name ?? d.sku ?? ''} ${d.label ?? ''}: ${d.requested ?? '?'} wanted, ${d.available ?? 0} here`.trim(),
    )
    .join('; ');
  return t('notEnough', { items });
}

const MONEY = /^\d{1,13}(\.\d{1,2})?$/;
const PHONE = /^9[678][0-9]{8}$/;

// A sale at the shop counter: tap what is sold onto the bill, then the order it becomes takes the payment.
// With `social`, the same screen records a sale taken over chat or phone: it also asks where
// the customer came from, who they are (found by phone) and how it reaches them.
export function CounterSale({ social: isSocial = false }: { social?: boolean }) {
  const t = useTranslations('counterSale');
  const ts = useTranslations('socialSale');
  const tf = useTranslations('forms');
  const toast = useToast();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);

  const [lines, setLines] = useState<Line[]>([]);
  const [form, setForm] = useState<SaleForm>(EMPTY_FORM);
  const [social, setSocial] = useState<SocialForm>(EMPTY_SOCIAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // One key per sale: a resend after a lost answer gives back the same order.
  const [saleKey, setSaleKey] = useState(() => crypto.randomUUID());
  // The latest submit, for the key handler below.
  const submitRef = useRef<() => void>(() => undefined);

  const schema = useMemo(
    () =>
      z
        .object({
          lines: z
            .array(
              z.object({
                id: z.string(),
                kind: z.string(),
                quantity: z.number().min(0.001).max(999),
              }),
            )
            .min(1, t('noLines')),
          contactName: isSocial
            ? z.string().trim().min(1, ts('nameNeeded')).max(120)
            : z.string().max(120),
          contactPhone: isSocial
            ? z.string().regex(PHONE, ts('phoneNeeded'))
            : z.union([z.literal(''), z.string().regex(PHONE, t('phone'))]),
          couponCode: z.string().max(40),
          discountValue: z.union([z.literal(''), z.string().regex(MONEY, t('amount'))]),
          discountReason: z.string().max(300),
          note: z.string().max(500),
        })
        .refine((v) => !v.discountValue || v.discountReason.trim(), {
          path: ['discountReason'],
          message: t('reasonNeeded'),
        })
        .refine(
          (v) =>
            form.discountKind !== 'PERCENT' || !v.discountValue || Number(v.discountValue) <= 100,
          { path: ['discountValue'], message: t('percent') },
        )
        // A flat discount cannot be more than what is being sold.
        .refine(
          (v) =>
            form.discountKind !== 'FLAT' ||
            !v.discountValue ||
            Number(v.discountValue) <=
              lines.reduce((sum, line) => sum + Number(line.price) * line.quantity, 0),
          { path: ['discountValue'], message: t('discountTooBig') },
        ),
    [t, ts, isSocial, form.discountKind, lines],
  );

  // Changing a box takes its message away.
  function clearErrors(patch: object) {
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key];
      if ('platform' in patch) delete next.platform;
      return next;
    });
  }

  // Tapping a thing again adds one more of it.
  function add(pack: Pack) {
    setLines((current) =>
      current.some((line) => line.id === pack.id)
        ? current.map((line) =>
            line.id === pack.id
              ? { ...line, quantity: Math.min(999, line.quantity + (pack.fraction ? 0.5 : 1)) }
              : line,
          )
        : [...current, { ...pack, quantity: 1 }],
    );
    setErrors({});
  }

  const sell = useMutation({
    mutationFn: (body: unknown) =>
      request<Order>('POST', isSocial ? '/admin/social-sales' : '/admin/store-sales', {
        body,
        headers: { 'Idempotency-Key': saleKey },
      }),
    onSuccess: (order) => {
      toast.success(t('sold', { number: order.number }));
      setSaleKey(crypto.randomUUID());
      router.push(routes.order(order.id));
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(isApiError(error) ? shortMessage(error, t) : tf('failed'));
    },
  });

  // A sale half-made is kept as a draft in this browser: a power cut or lost connection costs nothing.
  const page = usePageDraft({
    key: isSocial ? 'social-sale' : 'counter-sale',
    value: { lines, form, social },
    dirty:
      lines.length > 0 ||
      JSON.stringify(form) !== JSON.stringify(EMPTY_FORM) ||
      JSON.stringify(social) !== JSON.stringify(EMPTY_SOCIAL),
    saved: sell.isSuccess,
    onRestore: (kept) => {
      setLines(kept.lines);
      setForm({ ...EMPTY_FORM, ...kept.form });
      setSocial({ ...EMPTY_SOCIAL, ...kept.social });
    },
  });
  function submit() {
    if (sell.isPending) return;
    const values = {
      lines: lines.map((line) => ({ id: line.id, kind: line.kind, quantity: line.quantity })),
      contactName: form.contactName.trim(),
      contactPhone: form.contactPhone.trim(),
      couponCode: form.couponCode.trim(),
      discountValue: form.discountValue.trim(),
      discountReason: form.discountReason.trim(),
      note: form.note.trim(),
    };
    const parsed = schema.safeParse(values);
    const problems: Record<string, string> = parsed.success
      ? {}
      : Object.fromEntries(
          parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
        );
    if (isSocial) {
      if (!social.platform) problems.platform = ts('platformNeeded');
      if (social.fulfilment === 'DELIVERY' && !social.addressLine.trim())
        problems.addressLine = ts('addressNeeded');
      if (social.deliveryFee.trim() && !MONEY.test(social.deliveryFee.trim()))
        problems.deliveryFee = t('amount');
    }
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }
    setErrors({});
    if (isSocial) {
      const delivery = social.fulfilment === 'DELIVERY';
      sell.mutate({
        platform: social.platform,
        phone: `+977${values.contactPhone}`,
        name: values.contactName,
        fulfilment: social.fulfilment,
        lines: values.lines
          .filter((line) => line.kind === 'pack')
          .map((line) => ({ variantId: line.id, quantity: line.quantity })),
        kits: values.lines
          .filter((line) => line.kind === 'kit')
          .map((line) => ({ kitId: line.id, quantity: line.quantity })),
        ...(delivery && {
          address: {
            addressLine: social.addressLine.trim(),
            ...(social.area.trim() && { area: social.area.trim() }),
            ...(social.city.trim() && { city: social.city.trim() }),
            ...(social.landmark.trim() && { landmark: social.landmark.trim() }),
          },
          ...(social.deliveryFee.trim() && { deliveryFee: social.deliveryFee.trim() }),
          ...(social.neededBy && { neededBy: social.neededBy }),
        }),
        ...(!delivery && social.handedOver && { handedOver: true }),
        ...(values.couponCode && { couponCode: values.couponCode.toUpperCase() }),
        ...(values.note && { note: values.note }),
        ...(values.discountValue && {
          discount: {
            kind: form.discountKind,
            value: values.discountValue,
            reason: values.discountReason,
          },
        }),
      });
      return;
    }
    sell.mutate({
      lines: values.lines
        .filter((line) => line.kind === 'pack')
        .map((line) => ({ variantId: line.id, quantity: line.quantity })),
      kits: values.lines
        .filter((line) => line.kind === 'kit')
        .map((line) => ({ kitId: line.id, quantity: line.quantity })),
      ...(values.contactName && { contactName: values.contactName }),
      ...(values.contactPhone && { contactPhone: `+977${values.contactPhone}` }),
      ...(values.couponCode && { couponCode: values.couponCode.toUpperCase() }),
      ...(values.note && { note: values.note }),
      ...(values.discountValue && {
        discount: {
          kind: form.discountKind,
          value: values.discountValue,
          reason: values.discountReason,
        },
      }),
    });
  }

  useEffect(() => {
    submitRef.current = submit;
  });

  // "/" jumps to the search box; Ctrl or Cmd with Enter records the sale.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const typing = (event.target as HTMLElement | null)?.closest('input, textarea, select');
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        submitRef.current();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      {page.guard}
      {page.banner}
      {isSocial ? (
        <div className="mb-5">
          <SocialDetails
            social={social}
            sale={form}
            errors={errors}
            onSocial={(patch) => {
              setSocial((current) => ({ ...current, ...patch }));
              clearErrors(patch);
            }}
            onSale={(patch) => {
              setForm((current) => ({ ...current, ...patch }));
              clearErrors(patch);
            }}
          />
        </div>
      ) : null}
      <div className="grid gap-5 lg:h-[calc(100vh-13rem)] lg:min-h-[32rem] lg:grid-cols-[minmax(0,1fr)_25rem]">
        <CataloguePanel onAdd={add} searchRef={searchRef} />
        <TicketPanel
          lines={lines}
          form={form}
          errors={errors}
          pending={sell.isPending}
          social={isSocial}
          deliveryFee={isSocial && social.fulfilment === 'DELIVERY' ? social.deliveryFee : ''}
          onQuantity={(id, quantity) =>
            setLines((current) =>
              current.map((line) => (line.id === id ? { ...line, quantity } : line)),
            )
          }
          onRemove={(id) => setLines((current) => current.filter((line) => line.id !== id))}
          onClear={() => {
            setLines([]);
            setForm(EMPTY_FORM);
            setSocial(EMPTY_SOCIAL);
            setErrors({});
          }}
          onForm={(patch) => setForm((current) => ({ ...current, ...patch }))}
          onSell={submit}
        />
      </div>
    </>
  );
}
