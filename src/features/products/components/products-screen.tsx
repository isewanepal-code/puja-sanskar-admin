'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from '@/components/ui/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { useAllowed } from '@/lib/access';
import { SearchSelect } from '@/components/controls';
import { categoryChoices } from '@/features/catalogue';
import { priceGroups } from '@/features/marketing';
import { ResourceScreen, WorkbookUploadButton } from '@/components/resource';
import { Icon } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { IconButton, buttonVariants } from '@/components/ui/button';
import { ArchiveModal, type ArchiveTarget } from '@/features/archive';
import { fieldErrors, isApiError, request } from '@/lib/api';
import { routes } from '@/lib/routes';

import { productsResource } from '../resources';
import { ItemEditModal } from './item-edit-modal';
import { ItemSizes } from './item-sizes';
import type { Product } from './use-product';

export function ProductsScreen() {
  const allowed = useAllowed();
  const t = useTranslations('actions');
  const router = useRouter();
  const [archiving, setArchiving] = useState<ArchiveTarget | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  // Only the items in this group, and in the groups inside it.
  const [groupId, setGroupId] = useState('');
  // Only the items in these categories (any of the main five), and in the ones inside them.
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const tg = useTranslations('itemGroups');
  const toast = useToast();
  const queryClient = useQueryClient();

  // A copy of the item, hidden, with its packs and prices; its edit form opens to make it different.
  const replicate = useMutation({
    mutationFn: (id: string) => request<Product>('POST', `/admin/items/${id}/replica`),
    onSuccess: async (copy) => {
      toast.success(t('replicaMade'));
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      setEditing(copy.id);
    },
    onError: (error) =>
      toast.error(
        isApiError(error) ? (fieldErrors(error)._form ?? error.message) : t('replicaFailed'),
      ),
  });

  // A link from the global search (?open=<id>) opens that item's edit form.
  const openId = useSearchParams().get('open');
  const editingId = editing ?? openId;

  const resource = useMemo(
    () => ({
      ...productsResource,
      // Download Excel gives the item list as the shop keeps it: a sheet per category.
      exportPath: '/admin/items/sheet',
      listQuery: {
        ...productsResource.listQuery,
        ...(groupId && { groupId }),
        ...(categoryIds.length > 0 && { categoryId: categoryIds.join(',') }),
      },
      // The pen opens the same form as adding an item, filled.
      canEdit: false,
      // The quantities and their prices, side by side; pressing either opens all of them.
      columns: productsResource.columns.map((column) =>
        column.key === 'variants'
          ? { ...column, cell: (row: Product) => <ItemSizes product={row} show="quantity" /> }
          : column.key === 'fromPrice'
            ? { ...column, cell: (row: Product) => <ItemSizes product={row} show="price" /> }
            : column,
      ),
    }),
    [groupId, categoryIds],
  );

  return (
    <>
      <ResourceScreen
        resource={resource}
        // A link with ?q= (from the manual) opens the list already searched.
        deepLink
        toolbar={
          <>
            <SearchSelect
              multiple
              source={categoryChoices}
              value={categoryIds}
              onChange={(value) => setCategoryIds(value as string[])}
              placeholder={tg('everyCategory')}
              aria-label={tg('filterCategory')}
              className="min-w-52"
            />
            <SearchSelect
              source={priceGroups}
              value={groupId}
              onChange={(value) => setGroupId(String(value))}
              placeholder={tg('everyGroup')}
              aria-label={tg('filter')}
              className="w-44"
            />
            <WorkbookUploadButton
              path="/admin/items/sheet"
              templatePath="/admin/items/sheet"
              title={t('uploadItemList')}
              description={t('uploadItemListNote')}
              refresh={['products', 'stock', 'categories', 'materials']}
            />
            <Link href={routes.addItem()} className={buttonVariants({ variant: 'primary' })}>
              {t('addItem')}
            </Link>
          </>
        }
        // The pen changes the item's details; the tag opens its quantities and prices.
        rowActions={(row) => (
          <>
            <Link
              href={routes.quantityPrice(row.id)}
              aria-label={t('changeSizes')}
              title={t('changeSizes')}
              className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            >
              <Icon name="tag" size={16} aria-hidden="true" />
            </Link>
            {allowed('PATCH', '/admin/products/_') ? (
              <IconButton icon="edit" label={t('editItem')} onClick={() => setEditing(row.id)} />
            ) : null}
            {allowed('POST', '/admin/items/_/replica') ? (
              <IconButton
                icon="copy"
                label={t('replicateItem')}
                disabled={replicate.isPending}
                onClick={() => replicate.mutate(row.id)}
              />
            ) : null}
            {allowed('POST', '/admin/archive/items/_/archive') ? (
              <IconButton
                icon="archive"
                label={t('archive')}
                onClick={() => setArchiving({ kind: 'item', id: row.id, name: row.nameNe })}
              />
            ) : null}
          </>
        )}
      />

      <ItemEditModal
        id={editingId}
        onClose={() => {
          setEditing(null);
          if (openId) router.replace(routes.products());
        }}
      />
      <ArchiveModal target={archiving} onClose={() => setArchiving(null)} />
    </>
  );
}
