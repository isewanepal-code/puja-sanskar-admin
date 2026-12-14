'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { groupKitSets, type KitCard } from '@/features/kits';
import { request } from '@/lib/api';
import type { Choice } from '@/lib/choices';

import { PlaceEditor, type DisplayList } from './place-editor';
import { LoadingState } from '@/components/feedback';

const GROUPS = [
  { key: 'hero', places: ['HERO_REEL_UP', 'HERO_REEL_DOWN'] },
  { key: 'home', places: ['HOME_KITS', 'HOME_PUJAS'] },
  { key: 'pages', places: ['KITS_PAGE', 'PUJAS_PAGE'] },
] as const;

type Page<T> = { items: T[]; meta: { page: number; totalPages: number } };

async function every<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; ; page += 1) {
    const { items, meta } = await request<Page<T>>('GET', path, { query: { page, limit: 100 } });
    all.push(...items);
    if (meta.page >= meta.totalPages) return all;
  }
}

type PujaRow = { id: string; code: string; nameNe: string };

// The one place to choose what the website shows where: the big hero, the home page, and the other
// pages. Kits (a puja's Basic, Standard and Premium together) and pujas, in the order set here.
export function SiteDisplayScreen() {
  const t = useTranslations('siteDisplay');
  const lists = useQuery({
    queryKey: ['site-display'],
    queryFn: () => request<DisplayList[]>('GET', '/admin/display'),
  });
  const kits = useQuery({
    queryKey: ['site-display', 'kits'],
    queryFn: () => every<KitCard>('/admin/kits/cards'),
    staleTime: 60_000,
  });
  const pujas = useQuery({
    queryKey: ['site-display', 'pujas'],
    queryFn: () => every<PujaRow>('/admin/pujas'),
    staleTime: 60_000,
  });

  const { kitChoices, pujaChoices, names } = useMemo(() => {
    const names = new Map<string, string>();
    // A kit is chosen as a whole set: the one id stands for its Basic, Standard and Premium.
    const kitChoices: Choice[] = groupKitSets(kits.data ?? []).map((set) => {
      for (const kit of set.kits) names.set(kit.id, set.lead.nameNe);
      return { value: set.lead.id, label: set.lead.nameNe, detail: set.key };
    });
    const pujaChoices: Choice[] = (pujas.data ?? []).map((puja) => {
      names.set(puja.id, puja.nameNe);
      return { value: puja.id, label: puja.nameNe, detail: puja.code };
    });
    return { kitChoices, pujaChoices, names };
  }, [kits.data, pujas.data]);

  if (lists.isPending || kits.isPending || pujas.isPending) {
    return <LoadingState />;
  }
  if (lists.isError || !lists.data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('failed')}
      </p>
    );
  }
  const byPlace = new Map(lists.data.map((list) => [list.place, list]));

  return (
    <div className="grid gap-8">
      <p className="max-w-3xl text-sm text-muted-foreground">{t('intro')}</p>
      {GROUPS.map((group) => (
        <div key={group.key} className="grid gap-3">
          <div>
            <h2 className="text-lg font-semibold">{t(`groups.${group.key}.name`)}</h2>
            <p className="text-sm text-muted-foreground">{t(`groups.${group.key}.note`)}</p>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            {group.places.map((place) => {
              const list = byPlace.get(place);
              return list ? (
                <PlaceEditor
                  // A saved change gives a fresh editor that starts from what was saved.
                  key={`${place}:${JSON.stringify([list.itemIds, list.hiddenIds, list.maxItems])}`}
                  list={list}
                  choices={list.kind === 'KITS' ? kitChoices : pujaChoices}
                  names={names}
                  wholePage={group.key === 'pages'}
                />
              ) : null;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
