'use client';

import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from '@/components/ui/link';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { useAllowed } from '@/lib/access';
import { DraftFound, DraftSave } from '@/components/forms';
import { useDraft } from '@/lib/use-draft';

import { SearchSelect } from '@/components/controls';
import { Icon } from '@/components/icons';
import { ConfirmDialog, useToast } from '@/components/overlays';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants, IconButton } from '@/components/ui/button';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { isApiError, request, type Schema } from '@/lib/api';
import { groupKitSets, kitSetKey, type KitCard } from '@/features/kits';
import { PujaKitTable } from './puja-kit-table';
import { choices, wholeSource } from '@/lib/choices';
import { routes } from '@/lib/routes';

type Kit = Schema<'AdminKitResponse'>;
type Plan = {
  items: {
    requirementId: string;
    materialId: string;
    variantId: string;
    quantity: number;
    optional: boolean;
  }[];
};
type Draft = { productId: string; quantity: string; optional: boolean };
// One choice for a whole kit (its packages together), read as "name (code)".
const setChoice = (set: {
  key: string;
  lead: Pick<Kit, 'nameNe'>;
  kits: Array<Pick<Kit, 'tier'>>;
}) => ({
  value: set.key,
  label: `${set.lead.nameNe} (${set.key})`,
  detail: set.kits
    .map((kit) => tierName(kit.tier ?? ''))
    .filter(Boolean)
    .join(' · '),
});
// Every kit, a page of 100 at a time (the most one call gives). `cards` leaves out the items, which a
// list of choices has no use for.
async function allKits<K extends Pick<Kit, 'code' | 'tier'> = Kit>(cards = false): Promise<K[]> {
  const kits: K[] = [];
  for (let page = 1; page <= 50; page += 1) {
    const { items } = await request<{ items: K[] }>(
      'GET',
      cards ? '/admin/kits/cards' : '/admin/kits',
      { query: { limit: 100, page } },
    );
    kits.push(...items);
    if (items.length < 100) break;
  }
  return kits;
}
const kitSets = wholeSource('puja-kit-sets', async () =>
  groupKitSets(await allKits<KitCard>(true)).map(setChoice),
);
const tierName = (tier: string) => tier.charAt(0) + tier.slice(1).toLowerCase();
const blank = (count: number): Draft[] =>
  Array.from({ length: count }, () => ({ productId: '', quantity: '1', optional: false }));

// The kits of one puja (picked from the kits made apart), and below them the samagri of the puja
// that no kit already holds: the extra items. They can be bought without any kit, and more can be
// added here, several rows at once.
export function PujaKits({
  pujaId,
  onDirtyChange,
  onDraft,
}: {
  pujaId: string;
  // Told when kits are picked or items typed that are not saved yet.
  onDirtyChange?: (dirty: boolean) => void;
  // The draft of what is picked and typed here, for the page's "save draft and leave".
  onDraft?: (draft: { saveNow: () => void; clear: () => void } | null) => void;
}) {
  const allowed = useAllowed();
  const t = useTranslations('pujaKits');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Draft[]>(() => blank(5));
  const [removing, setRemoving] = useState<string | null>(null);
  const kits = useQuery({
    queryKey: ['kits', 'of-puja', pujaId],
    queryFn: () =>
      request<{ items: Kit[] }>('GET', '/admin/kits', { query: { pujaId, limit: 100 } }),
  });
  const plan = useQuery({
    queryKey: ['kits', 'puja-plan', pujaId],
    queryFn: () => request<Plan>('GET', '/admin/kits/puja-plan', { query: { pujaId } }),
  });
  const linked = kits.data?.items ?? [];
  // The kits picked but not saved yet; null while the picker shows what is saved.
  const [picked, setPicked] = useState<string[] | null>(null);
  const everyKit = useQuery({
    queryKey: ['kits', 'every'],
    queryFn: () => allKits(),
    enabled: picked !== null,
  });
  // The table below follows the picker, so a pick shows what it holds before it is saved.
  const shownKits =
    picked === null
      ? linked
      : (everyKit.data ?? []).filter((kit) => picked.includes(kitSetKey(kit)));
  const inKits = new Set(linked.flatMap((kit) => kit.items.map((line) => line.sku.variantId)));
  const kitProducts = linked.flatMap((kit) => kit.items.map((line) => line.product.id));
  const extra = (plan.data?.items ?? []).filter((line) => !inKits.has(line.variantId));
  const names = useQueries({
    queries: extra.map((line) => ({
      queryKey: ['options', 'packs', 'find', line.variantId],
      staleTime: 600_000,
      queryFn: () => choices.packs.find(line.variantId),
    })),
  });
  const extraProducts = names.flatMap((q) => (q.data?.productId ? [q.data.productId] : []));
  // What the choices of one row leave out: the kits' items, the extras listed, and the other rows.
  const taken = (index: number) => [
    ...kitProducts,
    ...extraProducts,
    ...drafts
      .filter((_, i) => i !== index)
      .map((d) => d.productId)
      .filter(Boolean),
  ];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['kits'] });
  const linkedKeys = groupKitSets(linked).map((set) => set.key);
  const shown = picked ?? linkedKeys;
  const kitsChanged =
    picked !== null &&
    (picked.length !== linkedKeys.length || picked.some((key) => !linkedKeys.includes(key)));
  // Choosing a kit takes all its packages (Basic, Standard, Premium) with it.
  const link = useMutation({
    mutationFn: async (keys: string[]) => {
      const all = await allKits();
      const wanted = new Set(keys);
      for (const kit of all) {
        const inSet = wanted.has(kitSetKey(kit));
        const was = kit.puja?.id === pujaId;
        if (inSet && !was) await request('PATCH', `/admin/kits/${kit.id}`, { body: { pujaId } });
        if (!inSet && was)
          await request('PATCH', `/admin/kits/${kit.id}`, { body: { pujaId: null } });
      }
    },
    onSuccess: async () => {
      toast.success(t('saved'));
      setPicked(null);
      draft.clear();
      await refresh();
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  // Each chosen item becomes one line of the puja's samagri list, counted in the item's default pack.
  const addExtras = useMutation({
    mutationFn: async () => {
      for (const draft of drafts.filter((d) => d.productId)) {
        const product = await request<Schema<'AdminProductResponse'>>(
          'GET',
          `/admin/products/${draft.productId}`,
        );
        const pack = product.variants.find((v) => v.isDefault) ?? product.variants[0];
        await request('POST', `/admin/pujas/${pujaId}/requirements`, {
          body: {
            materialId: product.material.id,
            quantityType: 'EXACT',
            quantityValue: (Number(draft.quantity) || 1) * (pack?.pack?.quantity || 1),
            ...(pack?.pack && { unitId: pack.pack.unit.id }),
            requiredLevel: draft.optional ? 'OPTIONAL' : 'CORE',
          },
        });
      }
    },
    onSuccess: async () => {
      toast.success(t('extrasAdded'));
      setDrafts(blank(5));
      draft.clear();
      await refresh();
    },
    onError: async (error) => {
      toast.error(isApiError(error) ? error.message : tf('failed'));
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (requirementId: string) =>
      request('DELETE', `/admin/pujas/${pujaId}/requirements/${requirementId}`),
    onSuccess: refresh,
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });
  const change = (index: number, patch: Partial<Draft>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  const filled = drafts.filter((d) => d.productId).length;
  const unsaved = kitsChanged || filled > 0;
  // What is picked and typed here is kept as a draft in this browser, and offered back on the next visit.
  const draft = useDraft<{ picked: string[] | null; drafts: Draft[] }>(
    `puja-kits:${pujaId}`,
    { picked, drafts },
    unsaved,
  );
  const { saveNow: saveDraftNow, clear: clearDraft } = draft;
  useEffect(() => {
    onDraft?.({ saveNow: saveDraftNow, clear: clearDraft });
    return () => onDraft?.(null);
  }, [saveDraftNow, clearDraft, onDraft]);
  useEffect(() => {
    onDirtyChange?.(unsaved);
    return () => onDirtyChange?.(false);
  }, [unsaved, onDirtyChange]);

  return (
    <div className="grid gap-6">
      <DraftFound
        draft={draft}
        holding={unsaved}
        onContinue={() => {
          const kept = draft.found!.value;
          setPicked(kept.picked);
          setDrafts(kept.drafts);
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(next) => (next ? undefined : setRemoving(null))}
        title={t('removeTitle')}
        description={t('removeNote')}
        confirmLabel={t('remove')}
        onConfirm={() => {
          if (removing) remove.mutate(removing);
          setRemoving(null);
        }}
      />
      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">{t('kitsTitle')}</h3>
        <p className="text-xs text-muted-foreground">{t('kitsNote')}</p>
        <SearchSelect
          multiple
          aria-label={t('kitsTitle')}
          source={kitSets}
          value={shown}
          known={groupKitSets(linked).map(setChoice)}
          disabled={link.isPending}
          onChange={(value) => setPicked(value as string[])}
        />
        <div>
          <Link
            href={routes.newKit()}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            {t('newKit')}
          </Link>
        </div>
      </section>

      {shownKits.length > 0 ? (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">{t('unionTitle')}</h3>
          <p className="text-xs text-muted-foreground">{t('unionNote')}</p>
          <PujaKitTable kits={shownKits} />
        </section>
      ) : null}

      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">{t('extraTitle')}</h3>
        <p className="text-xs text-muted-foreground">{t('extraNote')}</p>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground uppercase">
              <tr>
                <th className="w-8 px-2 py-2 text-left font-semibold">#</th>
                <th className="px-2 py-2 text-left font-semibold">{t('item')}</th>
                <th className="w-24 px-2 py-2 text-right font-semibold">{t('quantity')}</th>
                <th className="w-28 px-2 py-2 text-left font-semibold">{t('kind')}</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {extra.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">
                    {plan.isPending ? '…' : t('noExtra')}
                  </td>
                </tr>
              ) : null}
              {extra.map((line, index) => (
                <tr key={line.requirementId} className="border-t border-border">
                  <td className="px-2 text-muted-foreground tabular-nums">{index + 1}</td>
                  <td className="px-2 py-2">{names[index]?.data?.label ?? '…'}</td>
                  <td className="px-2 text-right tabular-nums">{line.quantity}</td>
                  <td className="px-2">
                    {line.optional ? <Badge>{t('optional')}</Badge> : t('needed')}
                  </td>
                  <td className="px-1 text-center">
                    {allowed('DELETE', '/admin/pujas/_/requirements/_') ? (
                      <IconButton
                        icon="trash"
                        variant="danger"
                        label={t('remove')}
                        onClick={() => setRemoving(line.requirementId)}
                      />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">{t('addTitle')}</h3>
        <p className="text-xs text-muted-foreground">{t('addNote')}</p>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground uppercase">
              <tr>
                <th className="w-8 px-2 py-2 text-left font-semibold">#</th>
                <th className="px-2 py-2 text-left font-semibold">{t('item')}</th>
                <th className="w-20 px-2 py-2 text-center font-semibold">{t('optional')}</th>
                <th className="w-24 px-2 py-2 text-right font-semibold">{t('quantity')}</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {drafts.map((draft, index) => (
                <tr key={index} className="border-t border-border">
                  <td className="px-2 text-muted-foreground tabular-nums">{index + 1}</td>
                  <td className="p-1.5">
                    <SearchSelect
                      aria-label={t('item')}
                      source={choices.products}
                      required
                      exclude={taken(index)}
                      value={draft.productId}
                      onChange={(value) => change(index, { productId: String(value) })}
                    />
                  </td>
                  <td className="px-2 text-center">
                    <input
                      type="checkbox"
                      aria-label={t('optional')}
                      checked={draft.optional}
                      onChange={(e) => change(index, { optional: e.target.checked })}
                      className="size-4"
                    />
                  </td>
                  <td className="p-1.5">
                    <QuantityStepper
                      label={t('quantity')}
                      value={draft.quantity}
                      onChange={(quantity) => change(index, { quantity })}
                    />
                  </td>
                  <td className="px-1 text-center">
                    <IconButton
                      icon="trash"
                      variant="danger"
                      label={t('remove')}
                      onClick={() => setDrafts((all) => all.filter((_, i) => i !== index))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 5].map((count) => (
              <Button
                key={count}
                variant="secondary"
                size="sm"
                onClick={() => setDrafts((all) => [...all, ...blank(count)])}
              >
                <Icon name="plus" size={14} />
                {t('addRows', { count })}
              </Button>
            ))}
          </div>
          <DraftSave draft={draft} holding={unsaved} />
          <Button
            disabled={
              addExtras.isPending ||
              link.isPending ||
              !allowed('POST', '/admin/pujas/_/requirements')
            }
            onClick={async () => {
              try {
                if (kitsChanged) await link.mutateAsync(picked!);
                if (filled > 0) await addExtras.mutateAsync();
                // Nothing new to keep (the kits are saved, no extra item typed): still say it is saved.
                if (!kitsChanged && filled === 0) toast.success(t('saved'));
              } catch {
                // each step already reports its own error
              }
            }}
          >
            {addExtras.isPending || link.isPending
              ? tf('saving')
              : t('saveExtras', { count: filled })}
          </Button>
        </div>
      </section>
    </div>
  );
}
