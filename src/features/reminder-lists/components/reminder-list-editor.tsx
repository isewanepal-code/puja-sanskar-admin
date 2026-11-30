'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchSelect } from '@/components/controls';
import { DraftFound, DraftSave } from '@/components/forms';
import { Field } from '@/components/forms/field';
import { Icon } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { Button, buttonVariants, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { codeOf, createWithFreeCode } from '@/features/kits';
import { isApiError, request } from '@/lib/api';
import { choices } from '@/lib/choices';
import { routes } from '@/lib/routes';
import { useDraft } from '@/lib/use-draft';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';
import { cn } from '@/lib/utils';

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
  // A new list's unsent work is kept as a draft in this browser; a saved one has none (it is the start).
  const draft = useDraft<{
    nameNe: string;
    nameEn: string;
    description: string;
    kitId: string;
    packs: Record<Tier, Pack>;
  }>(existing ? null : 'reminder-list-new', { nameNe, nameEn, description, kitId, packs }, changed);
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
    onSaveDraft: existing ? undefined : draft.saveNow,
    onDiscard: existing ? undefined : draft.clear,
  });

  const copyFrom = (from: Tier) =>
    change({ rows: [...filled(packs[from].rows), ...blank(3)], on: true });

  return (
    <div className="grid max-w-5xl gap-6">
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
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-muted/60 text-xs text-muted-foreground uppercase">
                    <tr>
                      <th className="w-8 px-2 py-2 text-left font-semibold">#</th>
                      <th className="px-2 py-2 text-left font-semibold">{t('item')}</th>
                      <th className="w-32 px-2 py-2 text-right font-semibold">{t('quantity')}</th>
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
                        <td className="p-1.5 text-right">
                          <QuantityStepper
                            label={t('quantity')}
                            value={row.quantity}
                            onChange={(quantity) => changeRow(index, { quantity })}
                          />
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
        {existing ? null : <DraftSave draft={draft} holding={changed} />}
        <Link href={routes.reminderLists()} className={buttonVariants({ variant: 'secondary' })}>
          {tf('cancel')}
        </Link>
        <Button disabled={!ready || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? tf('saving') : tf('save')}
        </Button>
      </div>
    </div>
  );
}
