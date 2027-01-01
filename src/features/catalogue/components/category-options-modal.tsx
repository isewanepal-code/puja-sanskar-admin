'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { isApiError, request, type Schema } from '@/lib/api';

type OptionType = Schema<'OptionTypeResponse'>;
type Mapped = {
  optionTypeId: string;
  nameEn: string;
  nameNe: string;
  isRequired: boolean;
  isVariant: boolean;
  inherited: boolean;
};
type Setting = { isRequired: boolean; isVariant: boolean };

// Which kinds of difference (material, weight, colour …) an item of this category is entered with.
// Smart add offers these first; a subcategory has its parent's too, shown here and changed there.
export function CategoryOptionsModal({
  category,
  onClose,
}: {
  category: { id: string; name: string } | null;
  onClose: () => void;
}) {
  const t = useTranslations('catalogue.categoryOptions');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();
  // Only what the person changed; the rest is read from the server.
  const [edits, setEdits] = useState<Record<string, Setting | null>>({});

  const kinds = useQuery({
    queryKey: ['option-types', 'all'],
    queryFn: () =>
      request<OptionType[]>('GET', '/admin/option-types', { query: { isActive: true } }),
    enabled: category !== null,
    staleTime: 60_000,
  });
  const mapped = useQuery({
    queryKey: ['category-options', category?.id],
    queryFn: () => request<Mapped[]>('GET', `/admin/categories/${category!.id}/options`),
    enabled: category !== null,
  });

  const own = new Map(
    (mapped.data ?? []).filter((m) => !m.inherited).map((m) => [m.optionTypeId, m] as const),
  );
  const inherited = (mapped.data ?? []).filter((m) => m.inherited);
  const settingOf = (id: string): Setting | null => {
    if (id in edits) return edits[id] ?? null;
    const row = own.get(id);
    return row ? { isRequired: row.isRequired, isVariant: row.isVariant } : null;
  };
  const inheritedIds = new Set(inherited.map((m) => m.optionTypeId));
  const chosen = (kinds.data ?? []).filter((k) => settingOf(k.id) !== null);

  const save = useMutation({
    mutationFn: () =>
      request('PUT', `/admin/categories/${category!.id}/options`, {
        body: {
          options: chosen.map((k) => ({ optionTypeId: k.id, ...settingOf(k.id)! })),
        },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['category-options'] });
      toast.success(t('saved'));
      setEdits({});
      onClose();
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  const close = () => {
    setEdits({});
    onClose();
  };

  return (
    <Modal
      open={category !== null}
      onOpenChange={(next) => (next ? undefined : close())}
      size="md"
      title={t('title', { name: category?.name ?? '' })}
      description={t('intro')}
    >
      <div className="grid gap-4">
        {inherited.length > 0 ? (
          <p className="rounded-lg bg-muted p-2 text-xs text-muted-foreground">
            {t('inherited', { kinds: inherited.map((m) => m.nameEn).join(', ') })}
          </p>
        ) : null}
        {kinds.isPending || mapped.isPending ? <p className="text-sm">…</p> : null}
        {mapped.isError ? <p className="text-sm text-destructive">{tf('failed')}</p> : null}
        <ul className="grid gap-2">
          {(kinds.data ?? []).map((kind) => {
            const setting = settingOf(kind.id);
            const on = setting !== null;
            return (
              <li
                key={kind.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border p-3"
              >
                <label className="flex min-w-40 flex-1 cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--primary)]"
                    checked={on}
                    onChange={(e) =>
                      setEdits((all) => ({
                        ...all,
                        [kind.id]: e.target.checked ? { isRequired: false, isVariant: true } : null,
                      }))
                    }
                  />
                  <span>
                    {kind.nameEn} <span className="text-muted-foreground">· {kind.nameNe}</span>
                    {inheritedIds.has(kind.id) ? (
                      <span className="ml-1 text-xs text-primary">({t('alsoAbove')})</span>
                    ) : null}
                  </span>
                </label>
                {on ? (
                  <>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        className="size-3.5 accent-[var(--primary)]"
                        checked={setting.isRequired}
                        onChange={(e) =>
                          setEdits((all) => ({
                            ...all,
                            [kind.id]: { ...setting, isRequired: e.target.checked },
                          }))
                        }
                      />
                      {t('required')}
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        className="size-3.5 accent-[var(--primary)]"
                        checked={setting.isVariant}
                        onChange={(e) =>
                          setEdits((all) => ({
                            ...all,
                            [kind.id]: { ...setting, isVariant: e.target.checked },
                          }))
                        }
                      />
                      {t('variant')}
                    </label>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={close}>
            {tf('cancel')}
          </Button>
          <Button
            type="button"
            disabled={save.isPending || mapped.isPending || chosen.length > 8}
            onClick={() => save.mutate()}
          >
            {save.isPending ? tf('saving') : tf('save')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
