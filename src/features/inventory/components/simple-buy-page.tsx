'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from '@/components/ui/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useRef, useState } from 'react';

import { SearchSelect } from '@/components/controls';
import { Field } from '@/components/forms';
import { CreateModal, WorkbookUploadButton } from '@/components/resource';
import { Icon } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { BsDatePicker } from '@/components/ui/bs-date-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { brandsResource } from '@/features/catalogue';
import { suppliersResource } from '@/features/purchases';
import { optionValueResource, type OptionType } from '@/features/products';
import { isApiError, request, type Schema } from '@/lib/api';
import { choices } from '@/lib/choices';
import { formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';
import { usePageDraft } from '@/lib/use-page-draft';
import { cn } from '@/lib/utils';

import { emptyLine, MAX_MONEY, MAX_QUANTITY, num, th, today, vatOf, type Line } from './buy-line';
import { LineRow } from './buy-line-row';

type Bill = Schema<'PurchaseBillResponse'>;

// Step 2 of the inventory: what came from the market. Each line is an item in a colour or size, how
// much of it, and what it cost. It is kept as "one unit" of that item and colour (1 m of red cloth,
// 1 kg of rice, 1 diya), so whatever is cut or weighed out of it later is the same red cloth: no
// packs to think about. Buying the same item and colour again adds to the same stock.
export function SimpleBuyPage({ itemId, back }: { itemId?: string; back?: string }) {
  const t = useTranslations('inventory.buy');
  const tf = useTranslations('forms');
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [supplierId, setSupplierId] = useState('');
  const [billNo, setBillNo] = useState('');
  const [day, setDay] = useState(today());
  const [note, setNote] = useState('');
  // Taken off the whole bill by the supplier; optional.
  const [discount, setDiscount] = useState('');
  const [lines, setLines] = useState<Line[]>([emptyLine(itemId)]);
  // Save pressed with something missing: the missing places turn red and are named.
  const [showErrors, setShowErrors] = useState(false);
  // The real supplier and brand forms, opened right here for something new.
  const supplierForm = useMemo(() => suppliersResource(), []);
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [brandFor, setBrandFor] = useState<number | null>(null);
  const [colourFor, setColourFor] = useState<number | null>(null);
  // The colour kind new colours are added to, found among the option kinds.
  const optionTypes = useQuery({
    queryKey: ['option-types', 'buy'],
    queryFn: () =>
      request<OptionType[]>('GET', '/admin/option-types', { query: { isActive: true } }),
    staleTime: 5 * 60 * 1000,
  });
  const colourType = optionTypes.data?.find((type) => type.kind === 'COLOR');
  // A shop that has never set up colours gets the colour kind made here, then the value form.
  const openColour = async (index: number) => {
    if (!colourType) {
      try {
        await request('POST', '/admin/option-types', {
          body: { code: 'COLOUR', nameEn: 'Colour', nameNe: 'रङ', kind: 'COLOR', isActive: true },
        });
        await optionTypes.refetch();
      } catch (error) {
        toast.error(isApiError(error) ? error.message : tf('failed'));
        return;
      }
    }
    setColourFor(index);
  };
  const colourForm = useMemo(
    () => (colourType ? optionValueResource(colourType) : null),
    [colourType],
  );
  // The bill once made, so a retry after a failed step posts it instead of making a second one.
  const made = useRef<Bill | null>(null);
  const change = (index: number, patch: Partial<Line>) => {
    // A change after a failed save makes a fresh bill; the half-made one stays as a draft.
    made.current = null;
    setLines((all) => all.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  };

  const problem = (l: Line, i: number): string | null => {
    const n = i + 1;
    if (!l.productId) return t('needItem', { n });
    if (!(num(l.quantity) > 0) || !l.unitId) return t('needQuantity', { n });
    if (!/^\d+(\.\d{1,3})?$/.test(l.quantity.trim().replace(/,/g, '')))
      return t('quantityDecimals', { n });
    if (num(l.quantity) > MAX_QUANTITY) return t('quantityTooBig', { n });
    if (l.sellBy === 'PIECE' && !Number.isInteger(num(l.quantity)))
      return t('quantityWhole', { n });
    if (l.needsHolds && !(num(l.holds) > 0)) return t('needHolds', { n });
    if (!(num(l.rate) > 0)) return t('needRate', { n });
    if (!/^\d+(\.\d{1,2})?$/.test(l.rate.trim().replace(/,/g, ''))) return t('rateDecimals', { n });
    if (num(l.rate) > MAX_MONEY) return t('rateTooBig', { n });
    if (l.holds.trim() !== '' && !/^\d+(\.\d{1,3})?$/.test(l.holds.trim()))
      return t('quantityDecimals', { n });
    if (l.expiresOn && l.expiresOn < day) return t('expiryBeforeBill', { n });
    return null;
  };
  const firstProblem = lines.map(problem).find(Boolean) ?? null;

  // The heading says what "in one" means when every pack on the sheet is the same kind (one sack
  // holds how many grams); when the kinds differ it stays general.
  const packs = new Set(
    lines
      .filter((l) => l.unitLabel && l.holdsLabel && l.needsHolds)
      .map((l) => `${l.unitLabel}|${l.holdsLabel}`),
  );
  const [onePack] = packs.size === 1 ? [...packs] : [];
  const [packUnit, packMeasure] = onePack ? onePack.split('|') : [];
  const holdsHead = onePack
    ? t('holdsOne', { unit: packUnit!, measure: packMeasure! })
    : t('holdsCol');
  const grand = lines.reduce((sum, l) => sum + (num(l.quantity) || 0) * (num(l.rate) || 0), 0);
  const vatTotal = lines.reduce(
    (sum, l) => sum + (num(l.quantity) || 0) * (num(l.rate) || 0) * (vatOf(l) / 100),
    0,
  );
  const billTotal = grand + vatTotal;
  const discountAmount = num(discount) || 0;
  // A discount is a number of rupees, no more than the bill itself.
  const discountProblem =
    discount.trim() === ''
      ? null
      : !/^\d+(\.\d{1,2})?$/.test(discount.trim().replace(/,/g, ''))
        ? t('discountFormat')
        : discountAmount > billTotal
          ? t('discountTooBig', { total: formatMoney(billTotal.toFixed(2), 'en') })
          : null;
  const discountBad = discountProblem !== null;
  const billProblem =
    billTotal > MAX_MONEY ? t('billTooBig') : day > today() ? t('billDateFuture') : null;
  // The supplier's own bill number is always needed: it ties this purchase to their paper bill.
  const billNoProblem = billNo.trim() === '' ? t('needBillNo') : null;
  const ready =
    Boolean(supplierId) && !billNoProblem && !firstProblem && !discountBad && !billProblem;
  const tryToSave = () => {
    if (ready) {
      save.mutate();
      return;
    }
    setShowErrors(true);
    toast.error(
      !supplierId
        ? t('needSupplier')
        : (billNoProblem ?? firstProblem ?? discountProblem ?? billProblem ?? t('needSupplier')),
    );
    if (!supplierId) document.getElementById('buy-supplier')?.focus();
    else if (billNoProblem) document.getElementById('buy-bill')?.focus();
  };

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        supplierId,
        supplierBillNumber: billNo.trim(),
        billDay: day,
        note: note.trim() || null,
        ...(discountAmount > 0 && { discount: discountAmount.toFixed(2) }),
        lines: lines.map((l) => ({
          newPack: l.container
            ? {
                // A sack of 25 kg: the pack is the sack, named by what it holds.
                productId: l.productId,
                packQuantity: num(l.holds),
                packUnitId: l.holdsUnitId,
                label: `${num(l.holds)} ${l.holdsSymbol} ${l.unitLabel}`.slice(0, 80),
                ...(l.optionValueIds.length ? { optionValueIds: l.optionValueIds } : {}),
              }
            : {
                productId: l.productId,
                packQuantity: 1,
                packUnitId: l.unitId,
                ...(l.optionValueIds.length ? { optionValueIds: l.optionValueIds } : {}),
              },
          quantity: num(l.quantity),
          unitCost: String(num(l.rate)),
          ...(l.vat !== 'AUTO' && { vatRate: l.vat }),
          ...(l.expiresOn && { expiresOn: l.expiresOn }),
        })),
      };
      const bill = made.current ?? (await request<Bill>('POST', '/admin/purchase-bills', { body }));
      made.current = bill;
      // Into stock now: what was bought is on the shelf.
      if (bill.status === 'DRAFT') {
        await request('POST', `/admin/purchase-bills/${bill.id}/post`, {
          headers: { 'Idempotency-Key': `post-${bill.id}` },
        });
        made.current = { ...bill, status: 'POSTED' };
      }
      // A brand changed here is kept on the item, so the next purchase starts from it.
      const rebranded = new Map<string, string>();
      for (const l of lines) {
        if (l.productId && l.brand !== l.itemBrand) rebranded.set(l.productId, l.brand);
      }
      for (const [productId, brand] of rebranded) {
        await request('PATCH', `/admin/products/${productId}`, { body: { brand: brand || null } });
      }
      return { unpriced: lines.length, items: [...new Set(lines.map((l) => l.productId))] };
    },
    onSuccess: async ({ unpriced, items }) => {
      toast.success(unpriced > 0 ? t('savedNeedPrice', { n: unpriced }) : t('saved'));
      await Promise.all(
        ['purchaseBills', 'products', 'stock', 'suppliers'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
      // The bill is in the Purchase bills history, which says what to do next.
      router.push(routes.purchaseBills({ saved: items, back }));
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  // Anything typed or chosen counts; the item brought in from "Buy it now" alone does not.
  const start = emptyLine(itemId);
  const lineTouched = (l: Line, i: number) =>
    (i > 0 && l.productId !== '') ||
    (i === 0 && l.productId !== start.productId) ||
    l.optionValueIds.length > 0 ||
    l.vat !== '0' ||
    l.brand !== l.itemBrand ||
    [l.quantity, l.rate, l.holds, l.expiresOn].some((v) => v.trim() !== '');
  const holding =
    supplierId !== '' ||
    billNo.trim() !== '' ||
    note.trim() !== '' ||
    discount.trim() !== '' ||
    lines.length > 1 ||
    lines.some(lineTouched);
  // A bill half made is kept as a draft in this browser, and asked about when the page is left.
  const page = usePageDraft({
    key: 'buy-bill',
    value: { supplierId, billNo, day, note, discount, lines },
    dirty: holding,
    saved: save.isSuccess,
    onRestore: (kept) => {
      setSupplierId(kept.supplierId);
      setBillNo(kept.billNo);
      setDay(kept.day);
      setNote(kept.note);
      setDiscount(kept.discount);
      setLines(kept.lines);
    },
  });

  return (
    <div className="grid max-w-[1700px] gap-6">
      {page.guard}
      {page.banner}

      {/* Many things from many bills at once: the same columns as this page, in Excel. */}
      <div className="flex flex-wrap items-center justify-end gap-2 text-sm text-muted-foreground">
        <span>{t('manyHint')}</span>
        <WorkbookUploadButton
          path="/admin/purchase-bills/sheet"
          templatePath="/admin/purchase-bills/sheet"
          title={t('manyTitle')}
          description={t('manyNote')}
          refresh={['purchaseBills', 'stock', 'products', 'suppliers']}
        />
      </div>

      <section className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-3">
        <Field
          label={`${t('supplier')} *`}
          htmlFor="buy-supplier"
          error={showErrors && !supplierId ? t('needSupplier') : undefined}
        >
          <SearchSelect
            id="buy-supplier"
            source={choices.suppliers}
            value={supplierId}
            invalid={showErrors && !supplierId}
            onChange={(value) => setSupplierId(String(value))}
          />
          <button
            type="button"
            className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
            onClick={() => setAddingSupplier(true)}
          >
            <Icon name="plus" size={12} />
            {t('newSupplier')}
          </button>
        </Field>
        <Field
          label={`${t('billNo')} *`}
          htmlFor="buy-bill"
          hint={t('billNoHint')}
          error={showErrors && billNoProblem ? billNoProblem : undefined}
        >
          <Input
            id="buy-bill"
            aria-invalid={showErrors && billNoProblem ? true : undefined}
            value={billNo}
            maxLength={60}
            placeholder={t('billNoPlaceholder')}
            onChange={(e) => setBillNo(e.target.value)}
          />
        </Field>
        <Field label={t('day')} htmlFor="buy-day">
          <BsDatePicker
            id="buy-day"
            value={day}
            max={new Date().toISOString().slice(0, 10)}
            onChange={setDay}
          />
        </Field>
      </section>

      <section className="grid gap-3">
        <h2 className="font-heading text-base font-semibold">{t('what')}</h2>
        <p className="text-xs text-muted-foreground">{t('sheetNote')}</p>
        {/* The sheet scrolls inside its own box so the heading row stays in view while rows are added. */}
        <div className="max-h-[70vh] overflow-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[1280px] table-fixed border-separate border-spacing-0 text-sm">
            <colgroup>
              <col style={{ width: 32 }} />
              <col style={{ width: '24%' }} />
              <col style={{ width: 120 }} />
              <col style={{ width: 130 }} />
              <col style={{ width: 66 }} />
              <col style={{ width: 84 }} />
              <col style={{ width: 110 }} />
              <col style={{ width: 90 }} />
              <col style={{ width: 80 }} />
              <col style={{ width: 92 }} />
              <col style={{ width: 120 }} />
              <col style={{ width: 90 }} />
              <col style={{ width: 40 }} />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-muted text-xs whitespace-nowrap text-muted-foreground">
              <tr>
                <th className={`${th} text-center`}>#</th>
                <th className={`${th} text-left`}>{t('item')} *</th>
                <th className={`${th} text-left`}>{t('brand')}</th>
                <th className={`${th} text-left`}>{t('colour')}</th>
                <th className={`${th} text-right`}>{t('quantity')} *</th>
                <th className={`${th} text-left`}>{t('boughtUnit')} *</th>
                <th className={`${th} text-left`}>{t('sellUnit')}</th>
                <th className={`${th} text-right`}>{holdsHead}</th>
                <th className={`${th} text-right`}>{t('rateCol')} *</th>
                <th className={`${th} text-left`}>{t('vat')}</th>
                <th className={`${th} text-left`}>{t('expires')}</th>
                <th className={`${th} text-right`}>{t('total')}</th>
                <th className="border-b border-border" />
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <LineRow
                  key={index}
                  line={line}
                  index={index}
                  onChange={(patch) => change(index, patch)}
                  onRemove={() => setLines((all) => all.filter((_, i) => i !== index))}
                  onNewBrand={() => setBrandFor(index)}
                  onNewColour={() => void openColour(index)}
                  removable={lines.length > 1}
                  showErrors={showErrors}
                />
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="secondary"
            onClick={() =>
              setLines((all) => [
                ...all.map((l) => (l.fresh ? { ...l, fresh: false } : l)),
                { ...emptyLine(), fresh: true },
              ])
            }
          >
            <Icon name="plus" size={16} />
            {t('addLine')}
          </Button>
          <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-sm tabular-nums">
            <dt className="text-muted-foreground">{t('grandTotal')}</dt>
            <dd className="text-right">{formatMoney(grand.toFixed(2), 'en')}</dd>
            <dt className="text-muted-foreground">{t('vatTotal')}</dt>
            <dd className="text-right">{formatMoney(vatTotal.toFixed(2), 'en')}</dd>
            <dt className="self-center text-muted-foreground">
              <label htmlFor="buy-discount">{t('discount')}</label>
            </dt>
            <dd className="text-right">
              <input
                id="buy-discount"
                inputMode="decimal"
                value={discount}
                placeholder="0"
                aria-invalid={discountBad || undefined}
                onChange={(e) => {
                  made.current = null;
                  setDiscount(e.target.value);
                }}
                className={cn(
                  'h-8 w-28 rounded-md border border-border bg-card px-2 text-right text-sm outline-none focus:border-primary',
                  discountBad && 'border-destructive',
                )}
              />
            </dd>
            {discountProblem ? (
              <dd role="alert" className="col-span-2 text-right text-xs text-destructive">
                {discountProblem}
              </dd>
            ) : null}
            <dt className="font-semibold">{t('payTotal')}</dt>
            <dd className="text-right font-semibold">
              {formatMoney(Math.max(0, billTotal - discountAmount).toFixed(2), 'en')}
            </dd>
          </dl>
        </div>
      </section>

      <Field label={t('note')} htmlFor="buy-note">
        <Input
          id="buy-note"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className={cn('text-sm', ready ? 'text-muted-foreground' : 'text-destructive')}>
          {!supplierId
            ? t('needSupplier')
            : (billNoProblem ?? firstProblem ?? discountProblem ?? billProblem ?? t('ready'))}
        </p>
        {/* Never greyed out: pressing it with something missing shows what, in red. */}
        <div className="flex items-center gap-2">
          {page.button}
          <Button disabled={save.isPending} onClick={tryToSave}>
            {save.isPending ? tf('saving') : t('save')}
          </Button>
        </div>
      </div>

      <CreateModal
        resource={supplierForm}
        open={addingSupplier}
        onOpenChange={setAddingSupplier}
        onCreated={(supplier) => {
          void queryClient.invalidateQueries({ queryKey: ['suppliers'] });
          setSupplierId(supplier.id);
          toast.success(t('supplierAdded', { name: supplier.name }));
        }}
      />
      <CreateModal
        resource={brandsResource}
        open={brandFor !== null}
        onOpenChange={(open) => (open ? undefined : setBrandFor(null))}
        onCreated={(brand) => {
          if (brandFor !== null) change(brandFor, { brand: brand.name });
          toast.success(t('brandAdded', { name: brand.name }));
        }}
      />

      {colourForm ? (
        <CreateModal
          resource={colourForm}
          open={colourFor !== null}
          onOpenChange={(open) => (open ? undefined : setColourFor(null))}
          onCreated={(row) => {
            const created = row as unknown as { id: string; valueEn?: string };
            if (colourFor !== null) {
              const line = lines[colourFor];
              change(colourFor, { optionValueIds: [...(line?.optionValueIds ?? []), created.id] });
            }
            toast.success(t('colourAdded', { name: created.valueEn ?? '' }));
          }}
        />
      ) : null}

      <p className="text-xs text-muted-foreground">
        {t('packetsNote')}{' '}
        <Link href={routes.stock()} className="text-primary underline">
          {t('packetsLink')}
        </Link>
      </p>
    </div>
  );
}
