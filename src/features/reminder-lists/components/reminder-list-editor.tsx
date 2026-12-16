'use client';

import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import Link from '@/components/ui/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useAllowed } from '@/lib/access';
import { SearchSelect } from '@/components/controls';
import { VariantSizeSelect } from '@/components/forms/variant-size-select';
import { DraftFound, DraftSave } from '@/components/forms';
import { Field } from '@/components/forms/field';
import { Icon } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { Button, buttonVariants, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { codeOf, createWithFreeCode } from '@/features/kits';
import { isApiError, request } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { choices } from '@/lib/choices';
import { routes } from '@/lib/routes';
import { useDraft } from '@/lib/use-draft';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';
import { cn } from '@/lib/utils';
import { variantInfoQuery } from '@/lib/variant-info';

import type { ReminderList } from '../resources';

const TIERS = ['BASIC', 'STANDARD', 'PREMIUM'] as const;
type Tier = (typeof TIERS)[number];
type Row = { variantId: string; productId?: string; quantity: string };
type Pack = { on: boolean; rows: Row[] };

const blank = (count: number): Row[] =>
  Array.from({ length: count }, () => ({ variantId: '', quantity: '1' }));

const packsOf = (existing?: ReminderList): Record<Tier, Pack> =>
  Object.fromEntries(
    TIERS.map((tier) => {
      const found = existing?.packages.find((p) => p.tier === tier);
      const rows: Row[] = (found?.items ?? []).map((item) => ({
        variantId: item.variantId,
        productId: item.productId,
        quantity: String(item.quantity),
      }));
      return [
        tier,
        {
          on: Boolean(found) || (!existing && tier === 'BASIC'),
          rows: [...rows, ...blank(Math.max(3, 5 - rows.length))],
        },
      ];
    }),
  ) as Record<Tier, Pack>;

// A list of things to remind the shopper of beside a kit: its name, the kit it was made for, and a package
// of items each for Basic, Standard and Premium. A kit picks the list and shows the part for its own package.
export function ReminderListEditor({ existing }: { existing?: ReminderList }) {
  const allowed = useAllowed();
  const t = useTranslations('reminderLists');
  const tf = useTranslations('forms');
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [nameNe, setNameNe] = useState(existing?.nameNe ?? '');
  const [nameEn, setNameEn] = useState(existing?.nameEn ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [kitId, setKitId] = useState(existing?.kit?.id ?? '');
  const [tier, setTier] = useState<Tier>('BASIC');
  const [packs, setPacks] = useState<Record<Tier, Pack>>(() => packsOf(existing));
  const pack = packs[tier];

  const change = (patch: Partial<Pack>) =>
    setPacks((all) => ({ ...all, [tier]: { ...all[tier], ...patch } }));
  const changeRow = (index: number, patch: Partial<Row>) =>
    change({ rows: pack.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  const known = (existing?.packages ?? []).flatMap((p) =>
    p.items.map((item) => ({
      value: item.variantId,
      label: `${item.nameNe} · ${item.label}`,
      productId: item.productId,
    })),
  );
  const filled = (rows: Row[]) => rows.filter((row) => row.variantId);
  // What each chosen pack costs and sells at today, as the kit's table shows it.
  const wanted = [
    ...new Set(TIERS.flatMap((name) => packs[name].rows.map((r) => r.variantId)).filter(Boolean)),
  ];
  const priced = useQueries({
    queries: wanted.map((variantId) => variantInfoQuery(variantId)),
  });
  const priceOf = (variantId: string) =>
    priced.find((q) => q.data?.variantId === variantId)?.data?.price ?? 0;
  const costOf = (variantId: string) =>
    priced.find((q) => q.data?.variantId === variantId)?.data?.cost ?? 0;
  const money = (amount: number) => formatMoney(String(amount), 'en');
  const qty = (row: Row) => Math.max(1, Math.round(Number(row.quantity)) || 1);
  const sellTotal = filled(pack.rows).reduce((sum, r) => sum + priceOf(r.variantId) * qty(r), 0);
  const costTotal = filled(pack.rows).reduce((sum, r) => sum + costOf(r.variantId) * qty(r), 0);
  const chosen = TIERS.filter((name) => packs[name].on && filled(packs[name].rows).length > 0);
  const ready = nameNe.trim() !== '' && nameEn.trim() !== '' && chosen.length > 0;
  const missing = [
    !nameNe.trim() && t('nameNe'),
    !nameEn.trim() && t('nameEn'),
    chosen.length === 0 && t('needItem'),
  ].filter((label): label is string => Boolean(label));

  // Anything changed since the page opened asks before the page is left.
  const snapshot = JSON.stringify({ nameNe, nameEn, description, kitId, packs });
  const [opened] = useState(snapshot);
  const changed = snapshot !== opened;
  // Unsent work, on a new list or a saved one, is kept as a draft in this browser: a power cut or a lost
  // connection costs nothing.
  const draft = useDraft<{
    nameNe: string;
    nameEn: string;
    description: string;
    kitId: string;
    packs: Record<Tier, Pack>;
  }>(
    existing ? `reminder-list:${existing.id}` : 'reminder-list-new',
    { nameNe, nameEn, description, kitId, packs },
    changed,
  );
  const save = useMutation({
    mutationFn: () => {
      const body = {
        nameNe: nameNe.trim(),
        nameEn: nameEn.trim(),
        description: description.trim() || null,
        kitId: kitId || null,
        packages: chosen.map((name) => ({
          tier: name,
          items: filled(packs[name].rows).map((row) => ({
            variantId: row.variantId,
            quantity: Math.max(1, Math.round(Number(row.quantity)) || 1),
          })),
        })),
      };
      return existing
        ? request('PATCH', `/admin/reminder-lists/${existing.id}`, { body })
        : createWithFreeCode(`RL_${codeOf(nameEn)}`, (code) =>
            request('POST', '/admin/reminder-lists', { body: { ...body, code } }),
          );
    },
    onSuccess: async () => {
      toast.success(t('saved'));
      draft.clear();
      await queryClient.invalidateQueries({ queryKey: ['reminderLists'] });
      await queryClient.invalidateQueries({ queryKey: ['kits'] });
      router.push(routes.reminderLists());
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  const guard = useUnsavedGuard(!save.isSuccess && changed, {
    onSaveDraft: draft.saveNow,
    onDiscard: draft.clear,
  });

  const copyFrom = (from: Tier) =>
    change({ rows: [...filled(packs[from].rows), ...blank(3)], on: true });
  const [elsewhere, setElsewhere] = useState('');
  const takeFromList = async (id: string) => {
    setElsewhere(id);
    if (!id) return;
    try {
      const lists = await queryClient.fetchQuery({
        queryKey: ['reminderLists', 'all'],
        queryFn: () => request<ReminderList[]>('GET', '/admin/reminder-lists'),
        staleTime: 60_000,
      });
      const other = lists.find((list) => list.id === id);
      const from =
        other?.packages.find((p) => p.tier === tier && p.items.length > 0) ??
        other?.packages.find((p) => p.items.length > 0);
      if (!from) {
        toast.error(t('takeNone'));
        return;
      }
      const taken = from.items.map((item) => ({
        variantId: item.variantId,
        productId: item.productId,
        quantity: String(item.quantity),
      }));
      const have = new Set(filled(pack.rows).map((r) => r.variantId));
      change({
        rows: [...filled(pack.rows), ...taken.filter((r) => !have.has(r.variantId)), ...blank(3)],
        on: true,
      });
    } catch (error) {
      toast.error(isApiError(error) ? error.message : tf('failed'));
    } finally {
      setElsewhere('');
    }
  };

  return (
    <div className="grid gap-6">
      {guard}
      <DraftFound
        draft={draft}
        holding={changed}
        onContinue={() => {
          const kept = draft.found!.value;
          setNameNe(kept.nameNe);
          setNameEn(kept.nameEn);
          setDescription(kept.description);
          setKitId(kept.kitId);
          setPacks(kept.packs);
        }}
      />
      <div>
        <Link
          href={routes.reminderLists()}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← {t('back')}
        </Link>
        <h1 className="mt-1 font-heading text-2xl font-semibold">
          {existing ? existing.nameNe : t('newTitle')}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('note')}</p>
      </div>

      <section className="grid gap-4 rounded-xl border border-border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`${t('nameNe')} *`} htmlFor="rl-ne">
            <Input
              id="rl-ne"
              value={nameNe}
              maxLength={160}
              onChange={(e) => setNameNe(e.target.value)}
            />
          </Field>
          <Field label={`${t('nameEn')} *`} htmlFor="rl-en">
            <Input
              id="rl-en"
              value={nameEn}
              maxLength={160}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </Field>
        </div>
        <Field label={t('kit')} htmlFor="rl-kit" hint={t('kitHint')}>
          <SearchSelect
            id="rl-kit"
            source={choices.kitPackages}
            value={kitId}
            onChange={(value) => setKitId(String(value))}
            placeholder={t('kitNone')}
          />
        </Field>
        <Field label={t('description')} htmlFor="rl-desc" hint={t('descriptionHint')}>
          <textarea
            id="rl-desc"
            value={description}
            maxLength={2000}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </Field>
      </section>

      <section className="rounded-xl border border-border bg-card">
        <div className="border-b border-border p-5">
          <h2 className="text-base font-semibold">{t('packagesTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('packagesNote')}</p>
        </div>
        <div role="tablist" className="flex flex-wrap gap-2 border-b border-border px-5 py-3">
          {TIERS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tier === name}
              onClick={() => setTier(name)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium',
                tier === name
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:text-foreground',
              )}
            >
              <span
                className={cn(
                  'grid size-5 place-items-center rounded-full text-[0.7rem]',
                  packs[name].on && filled(packs[name].rows).length > 0
                    ? 'bg-success text-white'
                    : 'bg-muted',
                )}
              >
                {packs[name].on && filled(packs[name].rows).length > 0 ? '✓' : '–'}
              </span>
              {t(`tier.${name}`)}
            </button>
          ))}
        </div>

        <div className="grid gap-4 p-5">
          <label className="inline-flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={pack.on}
              onChange={(e) => change({ on: e.target.checked })}
              className="size-4"
            />
            {t('offer', { tier: t(`tier.${tier}`) })}
          </label>

          {pack.on ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {TIERS.filter((from) => from !== tier && filled(packs[from].rows).length > 0).map(
                  (from) => (
                    <Button key={from} variant="secondary" size="sm" onClick={() => copyFrom(from)}>
                      {t('copyFrom', { tier: t(`tier.${from}`) })}
                    </Button>
                  ),
                )}
                <div className="w-64">
                  <SearchSelect
                    aria-label={t('takeFromList')}
                    source={choices.reminderLists}
                    exclude={existing ? [existing.id] : []}
                    value={elsewhere}
                    onChange={(value) => void takeFromList(String(value))}
                    placeholder={t('takeFromList')}
                  />
                </div>
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground uppercase">
                    <tr>
                      <th className="w-8 px-2 py-2 text-left font-semibold">#</th>
                      <th className="px-2 py-2 text-left font-semibold">{t('item')}</th>
                      <th className="w-44 px-2 py-2 text-left font-semibold">{t('sizeCol')}</th>
                      <th className="w-32 px-2 py-2 text-right font-semibold">{t('quantity')}</th>
                      <th className="w-24 px-2 py-2 text-right font-semibold">{t('buyPrice')}</th>
                      <th className="w-24 px-2 py-2 text-right font-semibold">{t('sellPrice')}</th>
                      <th className="w-28 px-2 py-2 text-right font-semibold">{t('lineTotal')}</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {pack.rows.map((row, index) => (
                      <tr key={index} className="border-t border-border">
                        <td className="px-2 text-muted-foreground tabular-nums">{index + 1}</td>
                        <td className="p-1.5">
                          <SearchSelect
                            aria-label={t('item')}
                            source={choices.packs}
                            known={known}
                            exclude={pack.rows
                              .filter((_, i) => i !== index)
                              .map((r) => r.variantId)}
                            excludeProducts={pack.rows
                              .filter((_, i) => i !== index)
                              .flatMap((r) => (r.productId ? [r.productId] : []))}
                            value={row.variantId}
                            onChange={(value, picked) =>
                              changeRow(index, {
                                variantId: String(value),
                                productId: picked[0]?.productId,
                              })
                            }
                          />
                        </td>
                        <td className="p-1.5">
                          {row.variantId ? (
                            <VariantSizeSelect
                              label={t('sizeCol')}
                              noStock={t('sizesNoStock')}
                              fallback={known.find((c) => c.value === row.variantId)?.label}
                              variantId={row.variantId}
                              onPick={(id) => changeRow(index, { variantId: id })}
                            />
                          ) : null}
                        </td>
                        <td className="p-1.5 text-right">
                          <QuantityStepper
                            label={t('quantity')}
                            value={row.quantity}
                            onChange={(quantity) => changeRow(index, { quantity })}
                          />
                        </td>
                        <td className="px-2 text-right text-muted-foreground tabular-nums">
                          {row.variantId && costOf(row.variantId) > 0
                            ? money(costOf(row.variantId))
                            : '—'}
                        </td>
                        <td className="px-2 text-right tabular-nums">
                          {row.variantId ? money(priceOf(row.variantId)) : '—'}
                        </td>
                        <td className="px-2 text-right font-medium tabular-nums">
                          {row.variantId ? money(priceOf(row.variantId) * qty(row)) : '—'}
                        </td>
                        <td className="px-1 text-center">
                          <IconButton
                            icon="trash"
                            variant="danger"
                            label={t('removeRow')}
                            onClick={() =>
                              change({ rows: pack.rows.filter((_, i) => i !== index) })
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {filled(pack.rows).length > 0 ? (
                    <tfoot className="border-t border-border bg-muted/30 text-sm font-semibold">
                      <tr>
                        <td colSpan={4} className="px-2 py-2 text-right">
                          {t('sectionTotal')}
                        </td>
                        <td className="px-2 text-right text-muted-foreground tabular-nums">
                          {costTotal > 0 ? money(costTotal) : '—'}
                        </td>
                        <td />
                        <td className="px-2 text-right tabular-nums">{money(sellTotal)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 5].map((count) => (
                  <Button
                    key={count}
                    variant="secondary"
                    size="sm"
                    onClick={() => change({ rows: [...pack.rows, ...blank(count)] })}
                  >
                    <Icon name="plus" size={14} />
                    {t('addRows', { count })}
                  </Button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {!ready ? (
          <span className="text-sm text-muted-foreground">
            {t('missing', { list: missing.join(', ') })}
          </span>
        ) : null}
        <DraftSave draft={draft} holding={changed} />
        <Link href={routes.reminderLists()} className={buttonVariants({ variant: 'secondary' })}>
          {tf('cancel')}
        </Link>
        {allowed('POST', '/admin/reminder-lists') ? (
          <Button disabled={!ready || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? tf('saving') : tf('save')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
