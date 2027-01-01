'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { SearchSelect } from '@/components/controls';
import { Field } from '@/components/forms';
import { Icon, type IconName } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from '@/components/ui/link';
import { categoryChoices } from '@/features/catalogue';
import { codeFrom, unitsFor } from '@/features/products';
import { fieldErrors, isApiError, request } from '@/lib/api';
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

const num = (text: string) => Number(text.replace(/,/g, ''));
const valid = (text: string) => text.trim() !== '' && Number.isFinite(num(text)) && num(text) >= 0;

// One page, one save: the item, what it sells for, and (if it is on the shelf already) how many.
// The long flow (add → buy → price) is still there for bills with a supplier; this is for the
// everyday "a new thing came in, put it in" case.
export function QuickAddPage() {
  const t = useTranslations('inventory.quickAdd');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();

  const [nameNe, setNameNe] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sellBy, setSellBy] = useState<SellBy>('PIECE');
  const [packAmount, setPackAmount] = useState('1');
  const [pickedUnit, setPickedUnit] = useState('');
  const [price, setPrice] = useState('');
  const [hasStock, setHasStock] = useState(false);
  const [quantity, setQuantity] = useState('');
  const [cost, setCost] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(null);

  const counted = sellBy === 'PIECE';
  const units = useQuery({
    queryKey: ['units-for', sellBy],
    queryFn: () => unitsFor(sellBy).load(),
    enabled: !counted,
    staleTime: 5 * 60 * 1000,
  });
  const unitList = units.data;
  // The usual unit (kg, metre, litre) is used until staff pick another one.
  const chosenUnit = unitList?.find((u) => u.value === pickedUnit);
  const unitId = counted
    ? ''
    : ((
        chosenUnit ??
        unitList?.find((u) => USUAL.includes((u.detail ?? '').toLowerCase())) ??
        unitList?.[0]
      )?.value ?? '');
  const unitSymbol = unitList?.find((u) => u.value === unitId)?.detail ?? '';
  const per = counted ? t('perPiece') : `${num(packAmount) || 1} ${unitSymbol}`.trim();

  const missing = [
    !nameNe.trim() && t('nameNe'),
    !nameEn.trim() && t('nameEn'),
    !categoryId && t('category'),
    !valid(price) && t('price'),
    !counted && !(num(packAmount) > 0 && unitId) && t('pack'),
    hasStock && !(num(quantity) > 0) && t('quantity'),
  ].filter(Boolean) as string[];

  const save = useMutation({
    mutationFn: () =>
      request<{ id: string; nameEn: string }>('POST', '/admin/items', {
        body: {
          code: codeFrom(nameEn.trim()),
          nameNe: nameNe.trim(),
          nameEn: nameEn.trim(),
          categoryId,
          sellBy,
          price: String(num(price)),
          ...(!counted && { packQuantity: num(packAmount), packUnitId: unitId }),
          ...(hasStock && {
            openingStock: {
              quantity: num(quantity),
              ...(valid(cost) && { unitCost: String(num(cost)) }),
            },
          }),
        },
      }),
    onSuccess: async (item) => {
      setSaved({ id: item.id, name: item.nameEn });
      setErrors({});
      await Promise.all(
        ['products', 'stock'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
    },
    onError: (error) => {
      setErrors(fieldErrors(error));
      toast.error(isApiError(error) ? error.message : tf('failed'));
    },
  });

  // The next item is most often the same kind: keep how it is sold and its category.
  const another = () => {
    setSaved(null);
    setNameNe('');
    setNameEn('');
    setPrice('');
    setQuantity('');
    setCost('');
  };

  if (saved) {
    return (
      <section className="grid max-w-2xl gap-4 rounded-xl border border-success/40 bg-success/5 p-6">
        <p className="flex items-center gap-2 text-lg font-semibold">
          <Icon name="check" size={20} className="text-success" />
          {t('savedTitle', { name: saved.name })}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={another}>
            <Icon name="plus" size={16} />
            {t('addAnother')}
          </Button>
          <Link href={routes.item(saved.id)} className={buttonVariants({ variant: 'secondary' })}>
            {t('openItem')}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
      onSubmit={(e) => {
        e.preventDefault();
        if (missing.length === 0) save.mutate();
      }}
    >
      <div className="grid gap-4">
        <Step n={1} title={t('step1')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`${t('nameNe')} *`} htmlFor="qa-ne" error={errors.nameNe}>
              <Input
                id="qa-ne"
                autoFocus
                value={nameNe}
                maxLength={160}
                placeholder={t('nameNePlaceholder')}
                onChange={(e) => setNameNe(e.target.value)}
              />
            </Field>
            <Field label={`${t('nameEn')} *`} htmlFor="qa-en" error={errors.nameEn}>
              <Input
                id="qa-en"
                value={nameEn}
                maxLength={160}
                placeholder={t('nameEnPlaceholder')}
                onChange={(e) => setNameEn(e.target.value)}
              />
            </Field>
          </div>
          <Field label={`${t('category')} *`} htmlFor="qa-cat" error={errors.categoryId}>
            <SearchSelect
              id="qa-cat"
              source={categoryChoices}
              value={categoryId}
              onChange={(value) => setCategoryId(String(value))}
            />
          </Field>
        </Step>

        <Step n={2} title={t('step2')}>
          <div role="radiogroup" aria-label={t('step2')} className="grid grid-cols-5 gap-2">
            {WAYS.map((way) => (
              <button
                key={way.value}
                type="button"
                role="radio"
                aria-checked={sellBy === way.value}
                onClick={() => setSellBy(way.value)}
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
          <div className="grid gap-4 sm:grid-cols-2">
            {counted ? null : (
              <Field label={`${t('pack')} *`} htmlFor="qa-pack" hint={t('packHint')}>
                <div className="flex gap-2">
                  <Input
                    id="qa-pack"
                    inputMode="decimal"
                    className="w-24"
                    value={packAmount}
                    onChange={(e) => setPackAmount(e.target.value)}
                  />
                  <div className="min-w-0 flex-1">
                    <SearchSelect
                      source={unitsFor(sellBy)}
                      value={unitId}
                      onChange={(value) => setPickedUnit(String(value))}
                    />
                  </div>
                </div>
              </Field>
            )}
            <Field
              label={`${t('price')} (${t('perPack', { per })}) *`}
              htmlFor="qa-price"
              hint={t('priceHint')}
              error={errors.price}
            >
              <Input
                id="qa-price"
                inputMode="decimal"
                value={price}
                placeholder="0"
                onChange={(e) => setPrice(e.target.value)}
              />
            </Field>
          </div>
        </Step>

        <Step n={3} title={t('step3')}>
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={hasStock}
              onChange={(e) => setHasStock(e.target.checked)}
            />
            {t('hasStock')}
          </label>
          {hasStock ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`${t('quantity')} *`} htmlFor="qa-qty">
                <Input
                  id="qa-qty"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </Field>
              <Field label={t('cost')} htmlFor="qa-cost" hint={t('costHint')}>
                <Input
                  id="qa-cost"
                  inputMode="decimal"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                />
              </Field>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {t('noStockNote')}{' '}
              <Link href={routes.buy()} className="text-primary underline">
                {t('buyLink')}
              </Link>
            </p>
          )}
        </Step>
      </div>

      <aside className="grid gap-3 rounded-xl border border-border bg-card p-5 lg:sticky lg:top-4">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t('preview')}
        </p>
        <div>
          <p className="font-heading text-lg font-semibold">{nameNe || t('nameNePlaceholder')}</p>
          <p className="text-sm text-muted-foreground">{nameEn || t('nameEnPlaceholder')}</p>
        </div>
        <p className="text-2xl font-semibold">
          {valid(price) ? formatMoney(String(num(price)), 'en') : '—'}
          <span className="ml-1 text-sm font-normal text-muted-foreground">/ {per}</span>
        </p>
        {hasStock && num(quantity) > 0 ? (
          <p className="text-sm">{t('stockLine', { n: num(quantity), per })}</p>
        ) : null}
        <p
          className={cn(
            'text-xs',
            missing.length ? 'text-muted-foreground' : 'font-medium text-success',
          )}
        >
          {missing.length ? t('stillNeeded', { fields: missing.join(', ') }) : t('ready')}
        </p>
        <Button type="submit" disabled={missing.length > 0 || save.isPending}>
          {save.isPending ? tf('saving') : t('save')}
        </Button>
        <Link href={routes.smartAdd()} className="text-center text-xs text-primary underline">
          {t('smartLink')}
        </Link>
        <Link href={routes.addItem()} className="text-center text-xs text-primary underline">
          {t('fullForm')}
        </Link>
      </aside>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 font-heading text-base font-semibold">
        <span className="grid size-6 place-items-center rounded-full bg-primary text-xs text-primary-foreground">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
