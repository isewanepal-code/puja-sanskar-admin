'use client';

import Link from '@/components/ui/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { useAllowed } from '@/lib/access';
import { ResourceScreen, useResourceText } from '@/components/resource';
import { useToast } from '@/components/overlays';
import { buttonVariants, IconButton } from '@/components/ui/button';
import { groupChoices } from '@/features/puja-groups';
import { isApiError } from '@/lib/api';
import { routes } from '@/lib/routes';

import { clonePuja } from '../lib/clone-puja';
import { pujasResource } from '../resource';

// The pujas as a list; adding one and opening one are pages of their own, as for items.
export function PujasScreen() {
  const allowed = useAllowed();
  const t = useResourceText('pujas');
  const tt = useTranslations('pujas.tabs');
  const ta = useTranslations('actions');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();
  const clone = useMutation({
    mutationFn: (id: string) => clonePuja(id, { ne: ta('cloneSuffixNe'), en: ta('cloneSuffixEn') }),
    onSuccess: async (copy) => {
      toast.success(ta('cloned', { name: copy.nameNe }));
      await queryClient.invalidateQueries({ queryKey: ['pujas'] });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });
  const groups = useQuery({
    queryKey: ['options', groupChoices.key],
    queryFn: groupChoices.load,
    staleTime: 5 * 60 * 1000,
  });

  const resource = useMemo(() => {
    const names = new Map((groups.data ?? []).map((option) => [option.value, option.label.trim()]));
    return pujasResource(
      (id) => names.get(id),
      (kind) => t(`kinds.${kind}`),
    );
  }, [groups.data, t]);

  return (
    <ResourceScreen
      resource={resource}
      deepLink
      pages={{ create: routes.newPujaPage(), edit: (row) => routes.puja(row.id) }}
      rowActions={(row) => (
        <>
          {allowed('POST', '/admin/pujas') ? (
            <IconButton
              icon="copy"
              label={ta('clone')}
              disabled={clone.isPending}
              onClick={() => clone.mutate(row.id)}
            />
          ) : null}
        </>
      )}
      toolbar={
        <Link href={routes.pujaGroups()} className={buttonVariants({ variant: 'secondary' })}>
          {tt('groups')}
        </Link>
      }
    />
  );
}
