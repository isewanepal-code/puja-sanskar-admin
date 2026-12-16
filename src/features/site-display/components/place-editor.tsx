'use client';

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useAllowed } from '@/lib/access';
import { SearchSelect } from '@/components/controls';
import { Icon } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { Button, IconButton } from '@/components/ui/button';
import { isApiError, request, type Schema } from '@/lib/api';
import type { Choice } from '@/lib/choices';
import { cn } from '@/lib/utils';

export type DisplayList = Schema<'DisplayListResponse'>;
export type Entry = { id: string; shown: boolean };

// What one place on the site shows: the items in order, each of which can be switched off.
const entriesOf = (list: DisplayList): Entry[] => [
  ...list.itemIds.map((id) => ({ id, shown: true })),
  ...list.hiddenIds.map((id) => ({ id, shown: false })),
];

function Row({
  entry,
  label,
  sub,
  onToggle,
  onRemove,
}: {
  entry: Entry;
  label: string;
  sub?: string;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations('siteDisplay');
  const tf = useTranslations('forms');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2',
        !entry.shown && 'opacity-60',
        isDragging && 'relative z-10 shadow-lg ring-2 ring-primary/40',
      )}
    >
      <button
        type="button"
        className="inline-flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing"
        aria-label={tf('arrangeHandle', { name: label })}
        {...attributes}
        {...listeners}
      >
        <Icon name="grip" size={18} aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{label}</p>
        {sub ? <p className="truncate text-xs text-muted-foreground">{sub}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={entry.shown}
        aria-label={t('show', { name: label })}
        onClick={onToggle}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          entry.shown ? 'bg-primary' : 'bg-muted-foreground/30',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform',
            entry.shown && 'translate-x-5',
          )}
        />
      </button>
      <IconButton icon="x" label={t('remove', { name: label })} onClick={onRemove} />
    </li>
  );
}

// One place on the site. Until something is chosen the site keeps its own order there; after that it
// shows what is listed here, in this order.
export function PlaceEditor({
  list,
  choices,
  names,
  wholePage = false,
}: {
  list: DisplayList;
  // What can be added: kits or pujas, by what this place holds.
  choices: Choice[];
  // The names of everything that can be listed, to read a saved id.
  names: Map<string, string>;
  // A whole page lists the chosen first and then the rest, so a count would only cut it short.
  wholePage?: boolean;
}) {
  const allowed = useAllowed();
  const t = useTranslations('siteDisplay');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState<Entry[]>(() => entriesOf(list));
  const [max, setMax] = useState(list.maxItems ? String(list.maxItems) : '');
  const [picked, setPicked] = useState('');
  // Only a hero reel moves, so only it has a pace to set.
  const isReel = list.place.startsWith('HERO_REEL');
  const [speed, setSpeed] = useState(list.secondsPerKit ? String(list.secondsPerKit) : '');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = entries.map((entry) => entry.id);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setEntries((now) =>
      arrayMove(now, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))),
    );
  };

  const body = () => ({
    itemIds: entries.filter((entry) => entry.shown).map((entry) => entry.id),
    hiddenIds: entries.filter((entry) => !entry.shown).map((entry) => entry.id),
    maxItems:
      wholePage || max.trim() === '' ? null : Math.max(1, Math.min(200, Math.round(Number(max)))),
    secondsPerKit:
      !isReel || speed.trim() === '' ? null : Math.max(2, Math.min(120, Math.round(Number(speed)))),
  });

  const save = useMutation({
    mutationFn: (payload: ReturnType<typeof body>) =>
      request<DisplayList>('PUT', `/admin/display/${list.place}`, { body: payload }),
    onSuccess: async () => {
      toast.success(t('saved'));
      await queryClient.invalidateQueries({ queryKey: ['site-display'] });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  const saved = JSON.stringify({
    itemIds: list.itemIds,
    hiddenIds: list.hiddenIds,
    maxItems: list.maxItems,
    secondsPerKit: list.secondsPerKit ?? null,
  });
  const dirty = JSON.stringify(body()) !== saved;
  const automatic = entries.length === 0;

  return (
    <section className="grid gap-3 rounded-xl border border-border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">{t(`places.${list.place}.name`)}</h3>
          <p className="text-sm text-muted-foreground">{t(`places.${list.place}.note`)}</p>
        </div>
        <span
          className={cn(
            'rounded-full px-2.5 py-0.5 text-xs font-medium',
            automatic ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary',
          )}
        >
          {automatic ? t('automatic') : t('chosen', { count: entries.length })}
        </span>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-64 flex-1 gap-1">
          <span className="text-xs font-medium text-muted-foreground">
            {t(list.kind === 'KITS' ? 'addKit' : 'addPuja')}
          </span>
          <SearchSelect
            options={choices}
            value={picked}
            exclude={ids}
            placeholder={t(list.kind === 'KITS' ? 'pickKit' : 'pickPuja')}
            aria-label={t(list.kind === 'KITS' ? 'addKit' : 'addPuja')}
            onChange={(value) => {
              const id = String(value);
              if (id) setEntries((now) => [...now, { id, shown: true }]);
              setPicked('');
            }}
          />
        </div>
        {isReel ? (
          <label className="grid gap-1">
            <span className="text-xs font-medium text-muted-foreground">{t('speed')}</span>
            <input
              type="number"
              min={2}
              max={120}
              inputMode="numeric"
              value={speed}
              placeholder={t('speedDefault')}
              onChange={(event) => setSpeed(event.target.value)}
              aria-describedby={`${list.place}-speed-hint`}
              className="h-9 w-28 rounded-md border border-border bg-background px-3 text-sm"
            />
          </label>
        ) : null}
        {wholePage ? null : (
          <label className="grid gap-1">
            <span className="text-xs font-medium text-muted-foreground">{t('max')}</span>
            <input
              type="number"
              min={1}
              max={200}
              inputMode="numeric"
              value={max}
              placeholder={t('all')}
              onChange={(event) => setMax(event.target.value)}
              className="h-9 w-28 rounded-md border border-border bg-background px-3 text-sm"
            />
          </label>
        )}
      </div>
      {isReel ? (
        <p id={`${list.place}-speed-hint`} className="-mt-1 text-xs text-muted-foreground">
          {t('speedHint')}
        </p>
      ) : null}

      {automatic ? (
        <div className="grid justify-items-start gap-3 rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          <p>{t('automaticNote')}</p>
          {choices.length > 0 ? (
            <Button
              variant="secondary"
              onClick={() =>
                setEntries(choices.map((choice) => ({ id: String(choice.value), shown: true })))
              }
            >
              {t(list.kind === 'KITS' ? 'fillKits' : 'fillPujas', { count: choices.length })}
            </Button>
          ) : null}
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="grid gap-2">
              {entries.map((entry, index) => (
                <Row
                  key={entry.id}
                  entry={entry}
                  label={names.get(entry.id) ?? t('gone')}
                  sub={t('position', { n: index + 1 })}
                  onToggle={() =>
                    setEntries((now) =>
                      now.map((one) => (one.id === entry.id ? { ...one, shown: !one.shown } : one)),
                    )
                  }
                  onRemove={() => setEntries((now) => now.filter((one) => one.id !== entry.id))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      <footer className="flex flex-wrap items-center justify-end gap-2">
        {dirty ? (
          <span className="mr-auto text-xs text-muted-foreground">{t('unsaved')}</span>
        ) : null}
        <Button
          variant="secondary"
          disabled={!dirty || save.isPending}
          onClick={() => {
            setEntries(entriesOf(list));
            setMax(list.maxItems ? String(list.maxItems) : '');
            setSpeed(list.secondsPerKit ? String(list.secondsPerKit) : '');
          }}
        >
          {tf('cancel')}
        </Button>
        {allowed('PUT', '/admin/display/_') ? (
          <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(body())}>
            {save.isPending ? tf('saving') : t('save')}
          </Button>
        ) : null}
      </footer>
    </section>
  );
}
