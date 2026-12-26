'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';

import { request, type Schema } from '@/lib/api';

export type PaymentMethod = Schema<'PaymentMethodResponse'>;

// The shop's ways of paying, with those turned off too, so an old payment can still be named.
export function usePaymentMethods() {
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => request<PaymentMethod[]>('GET', '/payment-methods'),
    staleTime: 5 * 60_000,
  });
  const methods = query.data ?? [];
  // The name in the person's language; the key itself until the list has loaded.
  const label = (key: string) => {
    const method = methods.find((candidate) => candidate.key === key);
    return method ? (locale === 'ne' ? method.nameNe : method.nameEn) : key;
  };
  return { methods, active: methods.filter((method) => method.isActive), label };
}
