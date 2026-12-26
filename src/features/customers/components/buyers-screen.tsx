'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import { request, type Schema } from '@/lib/api';
import { formatDateTime, formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';

type Buyer = Schema<'BuyerResponse'>;

// Everyone who ever ordered, one row per phone: the site, the counter and chat together.
export function BuyersScreen() {
  const t = useTranslations('customerProfile');
  const tc = useTranslations('orders.channel');
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const buyers = useQuery({
    queryKey: ['buyers', term],
    queryFn: () => request<Buyer[]>('GET', `/admin/buyers?q=${encodeURIComponent(term)}`),
  });
  return (
    <div className="grid gap-4">
      <form
        className="flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setTerm(text.trim());
        }}
      >
        <Input
          type="search"
          value={text}
          placeholder={t('searchBuyers')}
          onChange={(e) => setText(e.target.value)}
        />
      </form>
      <DataTable
        rows={buyers.data ?? []}
        rowKey={(b) => b.phone}
        loading={buyers.isPending}
        empty={t('noBuyers')}
        columns={[
          {
            key: 'name',
            header: t('name'),
            cell: (b) => (
              <Link
                href={routes.customerProfile(b.phone)}
                className="font-medium text-primary hover:underline"
              >
                {b.name}
              </Link>
            ),
            sortValue: (b) => b.name,
          },
          { key: 'phone', header: t('phone'), cell: (b) => b.phone },
          {
            key: 'orders',
            header: t('orders'),
            cell: (b) => b.orders,
            sortValue: (b) => b.orders,
            align: 'right',
          },
          {
            key: 'spent',
            header: t('spent'),
            cell: (b) => formatMoney(b.spent, 'en'),
            sortValue: (b) => Number(b.spent),
            align: 'right',
          },
          {
            key: 'channels',
            header: t('channels'),
            cell: (b) => (
              <span className="flex flex-wrap gap-1">
                {b.channels.map((c) => (
                  <Badge key={c}>{tc(c as 'ONLINE')}</Badge>
                ))}
              </span>
            ),
          },
          {
            key: 'lastOrderAt',
            header: t('lastOrder'),
            cell: (b) => formatDateTime(b.lastOrderAt, 'en'),
            sortValue: (b) => b.lastOrderAt,
          },
        ]}
        initialSort={{ key: 'lastOrderAt', direction: 'desc' }}
      />
    </div>
  );
}
