'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';

import { SearchSelect } from '@/components/controls';
import { Field } from '@/components/forms';
import { Icon, type IconName } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from '@/components/ui/link';
import { categoryChoices } from '@/features/catalogue';
import { codeFrom, unitsFor, type OptionType } from '@/features/products';
import { fieldErrors, isApiError, request } from '@/lib/api';
import { choices } from '@/lib/choices';
import { formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

import { USUAL } from './buy-line';

type SellBy = 'PIECE' | 'WEIGHT' | 'LENGTH' | 'VOLUME' | 'SIZE';
const WAYS: Array<{ value: SellBy; icon: IconName }> = [
  { value: 'PIECE', icon: 'diya' },
  { value: 'WEIGHT', icon: 'grain' },
  { value: 'LENGTH', icon: 'cloth' },
  { value: 'VOLUME', icon: 'drop' },
  { value: 'SIZE', icon: 'grid' },
];
// The API allows four differences on one pack, and a sheet of more than this is not a sheet.
const MAX_KINDS = 4;
const MAX_ROWS = 200;

type Mapped = {
  optionTypeId: string;
  nameEn: string;
  nameNe: string;
  isRequired: boolean;
  isVariant: boolean;
  inherited: boolean;
  values: Array<{ id: string; valueEn: string; valueNe: string }>;
};
// A kind of difference as the entry page offers it.
type Shown = {
  id: string;
  nameEn: string;
  nameNe: string;
  required: boolean;
  values: Array<{ id: string; valueEn: string; valueNe: string }>;
};

type Pack = { key: string; amount: number; unitId: string; symbol: string };
type Combo = {
  key: string;
  label: string;
  skuPart: string;
  valueIds: string[];
  pack: Pack | null;
};
type Row = { on: boolean; price: string; qty: string; cost: string };

const num = (text: string) => Number(text.replace(/,/g, ''));
const money = (text: string) => text.trim() !== '' && Number.isFinite(num(text)) && num(text) >= 0;
const plain = (text: string) =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6);

// Every way the chosen differences can be put together: colour × material × size …
function product<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>(
    (all, list) => all.flatMap((head) => list.map((x) => [...head, x])),
    [[]],
  );
}

// The guided way to enter an item: what it is, what makes its packs differ, which of the packs
// that follow are really sold, then price and stock for each, all created in one go.
export function SmartAddPage() {
  const t = useTranslations('inventory.smartAdd');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(0);
  const [nameNe, setNameNe] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [sellBy, setSellBy] = useState<SellBy>('PIECE');
  const [variants, setVariants] = useState(false);
  // Kind id → the value ids chosen of it.
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [packs, setPacks] = useState<Pack[]>([]);
  const [packAmount, setPackAmount] = useState('');
  const [packUnit, setPackUnit] = useState('');
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [bulkPrice, setBulkPrice] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ id: string; name: string; made: number; failed: string[] }>();

  const counted = sellBy === 'PIECE';
  const kinds = useQuery({
    queryKey: ['option-types', 'smart'],
    queryFn: () =>
      request<OptionType[]>('GET', '/admin/option-types', { query: { isActive: true } }),
    enabled: variants,
    staleTime: 60_000,
  });
  // What the category asks for (kalash: material, weight). When it asks for nothing, or the list
  // cannot be read, every kind is offered, as before.
  const mapped = useQuery({
    queryKey: ['category-options', categoryId],
    queryFn: () => request<Mapped[]>('GET', `/admin/categories/${categoryId}/options`),
    enabled: variants && Boolean(categoryId),
    retry: false,
    staleTime: 60_000,
  });
  const mappedKinds = (mapped.data ?? []).filter((m) => m.isVariant && m.values.length > 0);
  const useMapping = mappedKinds.length > 0;
  const shown: Shown[] = useMemo(
    () =>
      mappedKinds.length > 0
        ? mappedKinds.map((m) => ({
            id: m.optionTypeId,
            nameEn: m.nameEn,
            nameNe: m.nameNe,
            required: m.isRequired,
            values: m.values,
          }))
        : (kinds.data ?? []).map((k) => ({
            id: k.id,
            nameEn: k.nameEn,
            nameNe: k.nameNe,
            required: false,
            values: k.values,
          })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mapped.data, kinds.data],
  );
  const units = useQuery({
    queryKey: ['units-for', sellBy],
    queryFn: () => unitsFor(sellBy).load(),
    enabled: !counted,
    staleTime: 5 * 60 * 1000,
  });
  const usualUnit =
    (units.data?.find((u) => USUAL.includes((u.detail ?? '').toLowerCase())) ?? units.data?.[0])
      ?.value ?? '';
  const unitId = units.data?.some((u) => u.value === packUnit) ? packUnit : usualUnit;
  const symbolOf = (id: string) => units.data?.find((u) => u.value === id)?.detail ?? '';

  // The sheet: one line for every combination of what was chosen.
  const combos: Combo[] = useMemo(() => {
    const chosenKinds = shown.filter((k) => (picked[k.id] ?? []).length > 0);
    const valueLists = chosenKinds.map((k) =>
      k.values
        .filter((v) => picked[k.id]!.includes(v.id))
        .map((v) => ({ id: v.id, label: v.valueEn, part: plain(v.valueEn) })),
    );
    const packLists: Array<Pack | null> = variants && packs.length > 0 ? packs : [null];
    return product(valueLists)
      .flatMap((values) =>
        packLists.map((pack) => ({
          key: [...values.map((v) => v.id), pack?.key ?? ''].join('|'),
          label:
            [...values.map((v) => v.label), pack ? `${pack.amount} ${pack.symbol}` : '']
              .filter(Boolean)
              .join(' · ') || t('single'),
          skuPart: [...values.map((v) => v.part), pack ? `${pack.amount}${pack.symbol}` : '']
            .filter(Boolean)
            .join('-'),
          valueIds: values.map((v) => v.id),
          pack,
        })),
      )
      .slice(0, MAX_ROWS);
  }, [shown, picked, packs, variants, t]);
  const rowOf = (key: string): Row => rows[key] ?? { on: true, price: '', qty: '', cost: '' };
  const patchRow = (key: string, patch: Partial<Row>) =>
    setRows((all) => ({ ...all, [key]: { ...rowOf(key), ...patch } }));
  const live = combos.filter((c) => rowOf(c.key).on);

  // A simple item is one pack, so its single pack comes from the amount and unit chosen here.
  const simplePack: Pack | null =
    !variants && !counted && num(packAmount) > 0 && unitId
      ? {
          key: 'one',
          amount: num(packAmount),
          unitId,
          symbol: symbolOf(unitId),
        }
      : null;
  const lines = variants ? live : [{ ...(combos[0] ?? ({} as Combo)), pack: simplePack }];
  const lineKey = variants ? undefined : (combos[0]?.key ?? '');

  const basicsMissing = [
    !nameNe.trim() && t('nameNe'),
    !nameEn.trim() && t('nameEn'),
    !categoryId && t('category'),
  ].filter(Boolean) as string[];
  const kindsChosen = Object.values(picked).filter((v) => v.length > 0).length;
  const shapeMissing = [
    variants && kindsChosen === 0 && packs.length === 0 && t('needDifference'),
    ...shown.filter((k) => k.required && (picked[k.id] ?? []).length === 0).map((k) => k.nameEn),
  ].filter(Boolean) as string[];
  const sheetMissing = [
    live.length === 0 && variants && t('needOne'),
    ...(variants ? live : [combos[0]!]).flatMap((c) =>
      c && !money(rowOf(c.key).price) ? [`${c.label}: ${t('price')}`] : [],
    ),
    !variants && !counted && !simplePack && t('pack'),
  ].filter(Boolean) as string[];

  const steps: Array<'step1' | 'step2' | 'step3' | 'step4'> = variants
    ? ['step1', 'step2', 'step3', 'step4']
    : ['step1', 'step3', 'step4'];
  const current = steps[step]!;
  const missing =
    current === 'step1' ? basicsMissing : current === 'step2' ? shapeMissing : sheetMissing;

  const code = codeFrom(nameEn.trim());
  const skus = useMemo(() => {
    const used = new Set<string>();
    return new Map(
      combos.map((c) => {
        const base = [code.replace(/_/g, '-'), c.skuPart]
          .filter(Boolean)
          .join('-')
          .replace(/[^A-Z0-9-]/g, '');
        let sku = base.slice(0, 40);
        for (let n = 2; used.has(sku); n += 1) {
          sku = `${base.slice(0, 40 - String(n).length - 1)}-${n}`;
        }
        used.add(sku);
        return [c.key, sku];
      }),
    );
  }, [combos, code]);

  // Keeps the kinds chosen here as the ones this category is entered with from now on.
  const remember = useMutation({
    mutationFn: () => {
      const own = new Map(
        (mapped.data ?? []).filter((m) => !m.inherited).map((m) => [m.optionTypeId, m]),
      );
      const ids = shown.filter((k) => (picked[k.id] ?? []).length > 0).map((k) => k.id);
      return request('PUT', `/admin/categories/${categoryId}/options`, {
        body: {
          options: ids.map((id) => ({
            optionTypeId: id,
            isRequired: own.get(id)?.isRequired ?? false,
            isVariant: true,
          })),
        },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['category-options', categoryId] });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  const save = useMutation({
    mutationFn: async () => {
      const item = await request<{ id: string; nameEn: string }>('POST', '/admin/items', {
        body: {
          code,
          nameNe: nameNe.trim(),
          nameEn: nameEn.trim(),
          categoryId,
          sellBy,
          ...(brand && { brand }),
        },
      });
      const failed: string[] = [];
      let made = 0;
      for (const [index, line] of lines.entries()) {
        const key = lineKey ?? line.key;
        const row = rowOf(key);
        try {
          const pack = line.pack;
          const variant = await request<{ id: string }>(
            'POST',
            `/admin/products/${item.id}/variants`,
            {
              body: {
                sku: skus.get(key) ?? `${code}-${index + 1}`.slice(0, 40),
                label:
                  pack && !(line.valueIds ?? []).length
                    ? `${pack.amount} ${pack.symbol}`
                    : (line.valueIds ?? []).length
                      ? undefined
                      : '1 pc',
                price: String(num(row.price)),
                pricesIncludeTax: true,
                ...(line.valueIds?.length && { optionValueIds: line.valueIds }),
                ...(pack && { packQuantity: pack.amount, packUnitId: pack.unitId }),
              },
            },
          );
          made += 1;
          if (num(row.qty) > 0) {
            await request('POST', `/admin/stock-levels/${variant.id}/movements`, {
              body: {
                type: 'PURCHASE',
                quantity: num(row.qty),
                ...(money(row.cost) && { unitCost: String(num(row.cost)) }),
                note: 'Opening stock, smart add',
              },
            });
          }
        } catch (error) {
          failed.push(`${line.label ?? ''}: ${isApiError(error) ? error.message : tf('failed')}`);
        }
      }
      return { id: item.id, name: item.nameEn, made, failed };
    },
    onSuccess: async (result) => {
      setDone(result);
      await Promise.all(
        ['products', 'stock'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      setStep(0);
      toast.error(isApiError(error) ? error.message : tf('failed'));
    },
  });

  const reset = () => {
    setDone(undefined);
    setStep(0);
    setNameNe('');
    setNameEn('');
    setPicked({});
    setPacks([]);
    setRows({});
  };

  if (done) {
    return (
      <section
        className={cn(
          'grid max-w-2xl gap-4 rounded-xl border p-6',
          done.failed.length ? 'border-warning/50 bg-warning/5' : 'border-success/40 bg-success/5',
        )}
      >
        <p className="flex items-center gap-2 text-lg font-semibold">
          <Icon name="check" size={20} className="text-success" />
          {t('doneTitle', { name: done.name, n: done.made })}
        </p>
        {done.failed.length ? (
          <ul className="list-disc pl-5 text-sm text-destructive">
            {done.failed.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button onClick={reset}>
            <Icon name="plus" size={16} />
            {t('addAnother')}
          </Button>
          <Link href={routes.item(done.id)} className={buttonVariants({ variant: 'secondary' })}>
            {t('openItem')}
          </Link>
        </div>
      </section>
    );
  }

  const last = step === steps.length - 1;
  const stockTotal = lines.reduce((n, l) => n + (num(rowOf(lineKey ?? l.key).qty) || 0), 0);

  return (
    <div className="grid gap-5">
      <ol className="flex flex-wrap gap-2" aria-label={t('title')}>
        {steps.map((name, index) => (
          <li
            key={name}
            className={cn(
              'flex items-center gap-2 rounded-full border px-3 py-1 text-sm',
              index === step
                ? 'border-primary bg-primary text-primary-foreground'
                : index < step
                  ? 'border-primary/40 text-primary'
                  : 'border-border text-muted-foreground',
            )}
          >
            <span className="font-semibold">{index < step ? '✓' : index + 1}</span>
            {t(name)}
          </li>
        ))}
      </ol>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="grid gap-5 rounded-xl border border-border bg-card p-5">
          {current === 'step1' ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={`${t('nameNe')} *`} htmlFor="sa-ne" error={errors.nameNe}>
                  <Input
                    id="sa-ne"
                    autoFocus
                    value={nameNe}
                    maxLength={160}
                    placeholder="कलश"
                    onChange={(e) => setNameNe(e.target.value)}
                  />
                </Field>
                <Field label={`${t('nameEn')} *`} htmlFor="sa-en" error={errors.nameEn}>
                  <Input
                    id="sa-en"
                    value={nameEn}
                    maxLength={160}
                    placeholder="Kalash"
                    onChange={(e) => setNameEn(e.target.value)}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={`${t('category')} *`} htmlFor="sa-cat" error={errors.categoryId}>
                  <SearchSelect
                    id="sa-cat"
                    source={categoryChoices}
                    value={categoryId}
                    onChange={(value) => setCategoryId(String(value))}
                  />
                </Field>
                <Field label={t('brand')} htmlFor="sa-brand">
                  <SearchSelect
                    id="sa-brand"
                    source={choices.brands}
                    value={brand}
                    onChange={(value) => setBrand(String(value))}
                  />
                </Field>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">{t('howSold')}</p>
                <div role="radiogroup" className="grid grid-cols-5 gap-2">
                  {WAYS.map((way) => (
                    <button
                      key={way.value}
                      type="button"
                      role="radio"
                      aria-checked={sellBy === way.value}
                      onClick={() => {
                        setSellBy(way.value);
                        setPacks([]);
                      }}
                      className={cn(
                        'grid justify-items-center gap-1 rounded-lg border p-3 text-center transition-colors',
                        sellBy === way.value
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:bg-muted',
                      )}
                    >
                      <Icon name={way.icon} size={20} />
                      <span className="text-xs font-semibold">{t(`way.${way.value}`)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">{t('kindTitle')}</p>
                <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
                  {[false, true].map((on) => (
                    <button
                      key={String(on)}
                      type="button"
                      role="radio"
                      aria-checked={variants === on}
                      onClick={() => {
                        setVariants(on);
                        setStep(0);
                      }}
                      className={cn(
                        'grid gap-0.5 rounded-lg border p-3 text-left transition-colors',
                        variants === on
                          ? 'border-primary bg-primary/10'
                          : 'border-border hover:bg-muted',
                      )}
                    >
                      <span className="text-sm font-semibold">
                        {on ? t('kindVariants') : t('kindSimple')}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {on ? t('kindVariantsNote') : t('kindSimpleNote')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {current === 'step2' ? (
            <>
              <p className="text-sm text-muted-foreground">{t('differenceNote')}</p>
              {kinds.isPending ? <p className="text-sm">…</p> : null}
              {useMapping ? (
                <p className="rounded-lg bg-primary/5 p-2 text-xs text-primary">
                  {t('mappedNote')}
                </p>
              ) : null}
              {shown
                .filter((k) => k.values.length > 0)
                .map((kind) => {
                  const chosen = picked[kind.id] ?? [];
                  return (
                    <div key={kind.id} className="grid gap-2">
                      <p className="text-sm font-medium">
                        {kind.nameEn}
                        {kind.required ? ' *' : ''}{' '}
                        <span className="text-muted-foreground">· {kind.nameNe}</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {kind.values.map((value) => {
                          const on = chosen.includes(value.id);
                          const blocked = !on && chosen.length === 0 && kindsChosen >= MAX_KINDS;
                          return (
                            <button
                              key={value.id}
                              type="button"
                              disabled={blocked}
                              aria-pressed={on}
                              onClick={() =>
                                setPicked((all) => ({
                                  ...all,
                                  [kind.id]: on
                                    ? chosen.filter((id) => id !== value.id)
                                    : [...chosen, value.id],
                                }))
                              }
                              className={cn(
                                'rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-40',
                                on
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border hover:bg-muted',
                              )}
                            >
                              {value.valueEn}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              {kindsChosen > 0 && categoryId ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={remember.isPending}
                  onClick={() => remember.mutate()}
                >
                  {remember.isSuccess ? t('remembered') : t('remember')}
                </Button>
              ) : null}
              {counted ? null : (
                <div className="grid gap-2">
                  <p className="text-sm font-medium">{t('packSizes')}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {packs.map((pack) => (
                      <span
                        key={pack.key}
                        className="flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-3 py-1 text-sm text-primary"
                      >
                        {pack.amount} {pack.symbol}
                        <button
                          type="button"
                          aria-label={tf('delete')}
                          onClick={() => setPacks((all) => all.filter((p) => p.key !== pack.key))}
                        >
                          <Icon name="x" size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex max-w-sm gap-2">
                    <Input
                      inputMode="decimal"
                      className="w-24"
                      aria-label={t('packSizes')}
                      value={packAmount}
                      placeholder="500"
                      onChange={(e) => setPackAmount(e.target.value)}
                    />
                    <div className="min-w-0 flex-1">
                      <SearchSelect
                        source={unitsFor(sellBy)}
                        value={unitId}
                        onChange={(value) => setPackUnit(String(value))}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!(num(packAmount) > 0) || !unitId}
                      onClick={() => {
                        const symbol = symbolOf(unitId);
                        const key = `${num(packAmount)}-${unitId}`;
                        setPacks((all) =>
                          all.some((p) => p.key === key)
                            ? all
                            : [...all, { key, amount: num(packAmount), unitId, symbol }],
                        );
                        setPackAmount('');
                      }}
                    >
                      <Icon name="plus" size={16} />
                    </Button>
                  </div>
                </div>
              )}
              <p className="text-sm font-medium text-primary">
                {t('willMake', { n: Math.max(combos.length, 0) })}
                {combos.length >= MAX_ROWS ? ` (${t('capped', { n: MAX_ROWS })})` : ''}
              </p>
            </>
          ) : null}

          {current === 'step3' ? (
            <>
              <p className="text-sm text-muted-foreground">
                {variants ? t('sheetNote') : t('simpleNote')}
              </p>
              {variants ? (
                <div className="flex flex-wrap items-end gap-2">
                  <Field label={t('setAllPrices')} htmlFor="sa-bulk">
                    <Input
                      id="sa-bulk"
                      inputMode="decimal"
                      className="w-32"
                      value={bulkPrice}
                      onChange={(e) => setBulkPrice(e.target.value)}
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!money(bulkPrice)}
                    onClick={() =>
                      setRows((all) => {
                        const next = { ...all };
                        for (const c of combos) next[c.key] = { ...rowOf(c.key), price: bulkPrice };
                        return next;
                      })
                    }
                  >
                    {t('apply')}
                  </Button>
                </div>
              ) : !counted ? (
                <div className="flex max-w-sm items-end gap-2">
                  <Field label={`${t('packOf')} *`} htmlFor="sa-pack">
                    <Input
                      id="sa-pack"
                      inputMode="decimal"
                      className="w-24"
                      value={packAmount}
                      placeholder="1"
                      onChange={(e) => setPackAmount(e.target.value)}
                    />
                  </Field>
                  <div className="min-w-0 flex-1">
                    <SearchSelect
                      source={unitsFor(sellBy)}
                      value={unitId}
                      onChange={(value) => setPackUnit(String(value))}
                    />
                  </div>
                </div>
              ) : null}
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[34rem] text-sm">
                  <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                    <tr>
                      {variants ? <th className="w-10 px-2 py-2" /> : null}
                      <th className="px-2 py-2">{t('variant')}</th>
                      {variants ? <th className="px-2 py-2">SKU</th> : null}
                      <th className="px-2 py-2">{t('price')} *</th>
                      <th className="px-2 py-2">{t('stockNow')}</th>
                      <th className="px-2 py-2">{t('cost')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(variants ? combos : combos.slice(0, 1)).map((c) => {
                      const row = rowOf(c.key);
                      return (
                        <tr
                          key={c.key}
                          className={cn('border-t border-border', !row.on && 'opacity-40')}
                        >
                          {variants ? (
                            <td className="px-2">
                              <input
                                type="checkbox"
                                className="size-4 accent-[var(--primary)]"
                                aria-label={c.label}
                                checked={row.on}
                                onChange={(e) => patchRow(c.key, { on: e.target.checked })}
                              />
                            </td>
                          ) : null}
                          <td className="px-2 py-1.5 font-medium">{c.label}</td>
                          {variants ? (
                            <td className="px-2 text-xs text-muted-foreground">
                              {skus.get(c.key)}
                            </td>
                          ) : null}
                          {(['price', 'qty', 'cost'] as const).map((field) => (
                            <td key={field} className="p-1">
                              <Input
                                inputMode="decimal"
                                className="h-8 w-24"
                                disabled={!row.on}
                                value={row[field]}
                                aria-label={`${c.label} ${t(field === 'qty' ? 'stockNow' : field)}`}
                                onChange={(e) => patchRow(c.key, { [field]: e.target.value })}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}

          {current === 'step4' ? (
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">{t('reviewNote')}</p>
              <div>
                <p className="font-heading text-xl font-semibold">{nameNe}</p>
                <p className="text-sm text-muted-foreground">
                  {nameEn} · {t(`way.${sellBy}`)}
                  {brand ? ` · ${brand}` : ''}
                </p>
              </div>
              <ul className="divide-y divide-border rounded-lg border border-border text-sm">
                {(variants ? live : combos.slice(0, 1)).map((c) => (
                  <li key={c.key} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <span className="font-medium">
                      {c.label}
                      {!variants && simplePack
                        ? ` · ${simplePack.amount} ${simplePack.symbol}`
                        : ''}
                    </span>
                    <span className="text-muted-foreground">
                      {formatMoney(String(num(rowOf(c.key).price) || 0), 'en')}
                      {num(rowOf(c.key).qty) > 0
                        ? ` · ${t('inStock', { n: num(rowOf(c.key).qty) })}`
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={step === 0 || save.isPending}
              onClick={() => setStep(step - 1)}
            >
              {t('back')}
            </Button>
            <div className="flex items-center gap-3">
              {missing.length ? (
                <span className="text-xs text-muted-foreground">
                  {t('stillNeeded', { fields: missing.slice(0, 3).join(', ') })}
                </span>
              ) : null}
              {last ? (
                <Button
                  disabled={missing.length > 0 || save.isPending}
                  onClick={() => save.mutate()}
                >
                  {save.isPending ? tf('saving') : t('save')}
                </Button>
              ) : (
                <Button disabled={missing.length > 0} onClick={() => setStep(step + 1)}>
                  {t('next')}
                </Button>
              )}
            </div>
          </div>
        </section>

        <Aside>
          <p className="font-heading text-lg font-semibold">{nameNe || 'कलश'}</p>
          <p className="text-sm text-muted-foreground">{nameEn || 'Kalash'}</p>
          <dl className="grid gap-1 text-sm">
            <Stat label={t('variant')} value={String(variants ? live.length : 1)} />
            <Stat label={t('stockNow')} value={String(stockTotal)} />
          </dl>
          <Link href={routes.addItem()} className="text-xs text-primary underline">
            {t('fullForm')}
          </Link>
        </Aside>
      </div>
    </div>
  );
}

function Aside({ children }: { children: ReactNode }) {
  return (
    <aside className="grid gap-3 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-4">
      {children}
    </aside>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
