'use client';

import { useQuery } from '@tanstack/react-query';

import { SearchSelect } from '@/components/controls';
import { formatMoney } from '@/lib/format';
import { variantInfoQuery } from '@/lib/variant-info';

export function VariantSizeSelect({
  variantId,
  onPick,
  label,
  noStock,
  fallback,
}: {
  variantId: string;
  onPick: (variantId: string) => void;
  label: string;
  noStock: string;
  fallback?: string;
}) {
  const found = useQuery(variantInfoQuery(variantId));
  const sizes = (found.data?.product?.variants ?? []).filter(
    (v) => v.isActive || v.id === variantId,
  );
  const now = sizes.find((v) => v.id === variantId);
  const at = Number(now?.price ?? 0);
  const larger = sizes
    .filter((v) => v.id !== variantId && Number(v.price) >= at)
    .sort((a, b) => Number(a.price) - Number(b.price));
  const smaller = sizes
    .filter((v) => v.id !== variantId && Number(v.price) < at)
    .sort((a, b) => Number(b.price) - Number(a.price));
  const options = [...(now ? [now] : []), ...larger, ...smaller].map((size) => ({
    value: size.id,
    label: `${size.label} · ${formatMoney(size.price, 'en')}${size.inStock ? '' : ` · ${noStock}`}`,
  }));
  if (options.length === 0) {
    return (
      <SearchSelect
        aria-label={label}
        options={[{ value: variantId, label: found.isPending ? '…' : (fallback ?? '—') }]}
        value={variantId}
        disabled
        required
        onChange={() => undefined}
      />
    );
  }
  return (
    <SearchSelect
      aria-label={label}
      options={options}
      required
      value={variantId}
      disabled={options.length < 2}
      onChange={(next) => onPick(String(next))}
    />
  );
}
