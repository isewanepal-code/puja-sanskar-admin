import { useQueries, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchSelect } from '@/components/controls';
import { Field } from '@/components/forms/field';
import { Icon } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { request, type Schema } from '@/lib/api';
import { choices } from '@/lib/choices';
import { formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type RemindList = Schema<'AdminReminderListResponse'>;
type Tier = 'BASIC' | 'STANDARD' | 'PREMIUM';
const TIERS: Tier[] = ['BASIC', 'STANDARD', 'PREMIUM'];
const money = (amount: number) => formatMoney(String(amount), 'en');

// The list of things to remind the shopper of beside this package. The list picked shows in full, a
// package at a time (Basic, Standard, Premium), each with what its items cost and sell at and a total.
// A package with no list is offered the one that belongs to it: the list another package of this kit
// uses, or the one made for this kit or its puja. When there is none, the section stays small.
export function KitReminders({
  tier,
  value,
  onChange,
  siblingListIds,
  kitIds,
  pujaId,
}: {
  tier: Tier;
  value: string;
  onChange: (id: string) => void;
  // The lists the other packages of this kit already use.
  siblingListIds: string[];
  // The saved kits of this set, to match a list made for them.
  kitIds: string[];
  pujaId: string;
}) {
  const t = useTranslations('kitPage');
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<Tier>>(new Set([tier]));
  const lists = useQuery({
    queryKey: ['reminderLists', 'all'],
    queryFn: () => request<RemindList[]>('GET', '/admin/reminder-lists'),
    staleTime: 60_000,
  });
  const ofPuja = useQuery({
    queryKey: ['kits', 'of-puja-ids', pujaId],
    enabled: pujaId !== '',
    staleTime: 60_000,
    queryFn: async () =>
      (
        await request<{ items: Array<{ id: string }> }>('GET', '/admin/kits', {
          query: { pujaId, limit: 100 },
        })
      ).items.map((kit) => kit.id),
  });
  const active = (lists.data ?? []).filter((list) => list.isActive);
  const list = active.find((candidate) => candidate.id === value) ?? null;

  // What belongs to this package: matched on the kit, never guessed.
  const reasons = new Map<string, string>();
  for (const candidate of active) {
    if (siblingListIds.includes(candidate.id)) reasons.set(candidate.id, t('remindersWhySibling'));
    else if (candidate.kit && kitIds.includes(candidate.kit.id))
      reasons.set(candidate.id, t('remindersWhyKit'));
    else if (candidate.kit && (ofPuja.data ?? []).includes(candidate.kit.id))
      reasons.set(candidate.id, t('remindersWhyPuja'));
  }
  const suggestions = value === '' ? active.filter((candidate) => reasons.has(candidate.id)) : [];

  const wanted = [
    ...new Set((list?.packages ?? []).flatMap((pack) => pack.items.map((i) => i.variantId))),
  ];
  const priced = useQueries({
    queries: wanted.map((variantId) => ({
      queryKey: ['kit-pack-price', variantId],
      staleTime: 60_000,
      queryFn: async () => {
        const { items } = await request<{ items: Schema<'AdminProductResponse'>[] }>(
          'GET',
          '/admin/products',
          { query: { variantId, limit: 1 } },
        );
        const found = items.flatMap((item) => item.variants).find((v) => v.id === variantId);
        const owner = items.find((item) => item.variants.some((v) => v.id === variantId));
        return {
          variantId,
          productId: owner?.id ?? '',
          price: Number(found?.price ?? 0),
          cost: Number(found?.cost ?? 0),
        };
      },
    })),
  });
  const costOf = (variantId: string) =>
    priced.find((q) => q.data?.variantId === variantId)?.data?.cost ?? 0;

  const toggle = (name: Tier) =>
    setOpen((now) => {
      const next = new Set(now);
      if (!next.delete(name)) next.add(name);
      return next;
    });

  const newLink = (
    <Link
      href={routes.newReminderList()}
      className="text-xs text-primary underline-offset-2 hover:underline"
    >
      {t('remindersNew')}
    </Link>
  );

  // No list for this package and nothing that belongs to it: a single quiet line.
  if (value === '' && suggestions.length === 0 && !picking) {
    return (
      <section className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-dashed border-border px-4 py-2.5 text-sm">
        <span className="font-semibold">{t('remindersTitle')}</span>
        <span className="text-xs text-muted-foreground">{t('remindersNoneYet')}</span>
        {active.length > 0 ? (
          <Button type="button" size="sm" variant="secondary" onClick={() => setPicking(true)}>
            {t('remindersChoose')}
          </Button>
        ) : null}
        {newLink}
      </section>
    );
  }

  return (
    <section className="grid gap-3 rounded-lg border border-border p-4">
      <div>
        <h3 className="text-sm font-semibold">{t('remindersTitle')}</h3>
        <p className="text-xs text-muted-foreground">{t('remindersNote')}</p>
      </div>

      {suggestions.map((candidate) => (
        <div
          key={candidate.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm"
        >
          <p>
            <b>{candidate.nameNe}</b>{' '}
            <span className="text-xs text-muted-foreground">{reasons.get(candidate.id)}</span>
          </p>
          <Button type="button" size="sm" onClick={() => onChange(candidate.id)}>
            {t('remindersUse')}
          </Button>
        </div>
      ))}

      <Field label={t('remindersPick')} htmlFor="kit-reminders">
        <SearchSelect
          id="kit-reminders"
          source={choices.reminderLists}
          value={value}
          onChange={(next) => onChange(String(next))}
          placeholder={t('remindersNone')}
        />
      </Field>

      {list ? (
        <div className="grid gap-2">
          {list.packages.some((p) => p.tier === tier) ? null : (
            <p role="alert" className="text-xs text-destructive">
              {t('remindersNoPackage', { tier: t(`tier.${tier}`) })}
            </p>
          )}
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-muted/60 text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">{t('pack')}</th>
                  <th className="w-20 px-2 py-2 text-right font-semibold">{t('quantity')}</th>
                  <th className="w-24 px-2 py-2 text-right font-semibold">{t('buyPrice')}</th>
                  <th className="w-24 px-2 py-2 text-right font-semibold">{t('sellPrice')}</th>
                  <th className="w-28 px-2 py-2 text-right font-semibold">{t('lineTotal')}</th>
                </tr>
              </thead>
              {TIERS.map((name) => {
                const pack = list.packages.find((p) => p.tier === name);
                if (!pack) return null;
                const isOpen = open.has(name);
                const sell = pack.items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);
                const buy = pack.items.reduce(
                  (sum, i) => sum + costOf(i.variantId) * i.quantity,
                  0,
                );
                return (
                  <tbody key={name} className="border-t border-border">
                    <tr
                      className={cn(
                        'cursor-pointer hover:bg-muted/70',
                        name === tier ? 'bg-primary/10' : 'bg-muted/40',
                      )}
                      onClick={() => toggle(name)}
                    >
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          className="flex items-center gap-2 text-left font-medium"
                        >
                          <Icon name={isOpen ? 'down' : 'right'} size={14} aria-hidden="true" />
                          {t(`tier.${name}`)}
                          {name === tier ? <Badge>{t('remindersThisPackage')}</Badge> : null}
                          <span className="text-xs font-normal text-muted-foreground">
                            {t('remindersCount', { count: pack.items.length })}
                          </span>
                        </button>
                      </td>
                      <td />
                      <td className="px-2 text-right text-muted-foreground tabular-nums">
                        {buy > 0 ? money(buy) : '—'}
                      </td>
                      <td />
                      <td className="px-2 text-right font-semibold tabular-nums">{money(sell)}</td>
                    </tr>
                    {isOpen
                      ? pack.items.map((item) => (
                          <tr key={item.variantId} className="border-t border-border/50">
                            <td className="border-l-2 border-primary/40 py-1.5 pr-3 pl-8">
                              {item.nameNe} · {item.label}
                            </td>
                            <td className="px-2 text-right tabular-nums">{item.quantity}</td>
                            <td className="px-2 text-right text-muted-foreground tabular-nums">
                              {costOf(item.variantId) > 0 ? money(costOf(item.variantId)) : '—'}
                            </td>
                            <td className="px-2 text-right tabular-nums">
                              {money(Number(item.price))}
                            </td>
                            <td className="px-2 text-right font-medium tabular-nums">
                              {money(Number(item.price) * item.quantity)}
                            </td>
                          </tr>
                        ))
                      : null}
                  </tbody>
                );
              })}
            </table>
          </div>
          <p className="text-xs text-muted-foreground">{t('remindersApartNote')}</p>
        </div>
      ) : null}
      <div>{newLink}</div>
    </section>
  );
}
