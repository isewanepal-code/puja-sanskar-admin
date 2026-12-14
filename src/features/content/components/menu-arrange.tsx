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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';

import { Icon } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { useResourceText } from '@/components/resource';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { isApiError, request, type Schema } from '@/lib/api';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/feedback';

type MenuItem = Schema<'AdminMenuItemResponse'>;

const PLACES = ['HEADER', 'HEADER_SIDE', 'FOOTER', 'MOBILE_BAR'] as const;

function Row({
  item,
  active,
  onToggle,
  children,
  nested = false,
}: {
  item: MenuItem;
  active: boolean;
  onToggle: () => void;
  children?: ReactNode;
  nested?: boolean;
}) {
  const t = useTranslations('homeLayout');
  const tf = useTranslations('forms');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'rounded-lg border border-border bg-card',
        nested ? 'px-2 py-1.5' : 'px-3 py-2',
        !active && 'opacity-60',
        isDragging && 'relative z-10 shadow-lg ring-2 ring-primary/40',
      )}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="inline-flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing"
          aria-label={tf('arrangeHandle', { name: item.labelNe })}
          {...attributes}
          {...listeners}
        >
          <Icon name="grip" size={18} aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <p className={cn('truncate text-sm', nested ? '' : 'font-semibold')}>{item.labelNe}</p>
          <p className="truncate text-xs text-muted-foreground">
            {item.labelEn}
            {item.href ? ` · ${item.href}` : ''}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={active}
          aria-label={t('show', { name: item.labelNe })}
          onClick={onToggle}
          className={cn(
            'relative h-6 w-11 shrink-0 rounded-full transition-colors',
            active ? 'bg-primary' : 'bg-muted-foreground/30',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform',
              active && 'translate-x-5',
            )}
          />
        </button>
      </div>
      {children}
    </li>
  );
}

// The site's menus the way the home page's blocks are set: pick the place, drag a heading (or a top
// link) up and down, drag the links under a heading inside it, and switch one off to hide it. The
// website follows once saved.
export function MenuArrange({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const tf = useTranslations('forms');
  const name = useResourceText('menuItems');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [place, setPlace] = useState<(typeof PLACES)[number]>('HEADER');
  // What was dragged or switched, by menu place or heading, until it is saved.
  const [tops, setTops] = useState<Record<string, string[]>>({});
  const [kids, setKids] = useState<Record<string, string[]>>({});
  const [shown, setShown] = useState<Record<string, boolean>>({});

  const list = useQuery({
    queryKey: ['menuItems', '/admin/menu-items', 'arrange'],
    queryFn: () => request<MenuItem[]>('GET', '/admin/menu-items'),
    enabled: open,
    gcTime: 0,
  });

  const items = useMemo(
    () => [...(list.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [list.data],
  );
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const topIds = (at: string) => {
    const base = items.filter((item) => item.place === at && !item.parentId).map((i) => i.id);
    return tops[at] ?? base;
  };
  const kidIds = (parent: string) => {
    const base = items.filter((item) => item.parentId === parent).map((i) => i.id);
    return kids[parent] ?? base;
  };
  const isOn = (item: MenuItem) => shown[item.id] ?? item.isActive;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const drag = (ids: string[], set: (next: string[]) => void) => (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    set(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  const close = () => {
    setTops({});
    setKids({});
    setShown({});
    onOpenChange(false);
  };

  const save = useMutation({
    mutationFn: async () => {
      const patches = new Map<string, { sortOrder?: number; isActive?: boolean }>();
      const order = (ids: string[]) =>
        ids.forEach((id, index) => {
          if (byId.get(id)?.sortOrder !== index)
            patches.set(id, { ...patches.get(id), sortOrder: index });
        });
      for (const at of Object.keys(tops)) order(tops[at]!);
      for (const parent of Object.keys(kids)) order(kids[parent]!);
      for (const [id, on] of Object.entries(shown)) {
        if (byId.get(id)?.isActive !== on) patches.set(id, { ...patches.get(id), isActive: on });
      }
      for (const [id, body] of patches) await request('PATCH', `/admin/menu-items/${id}`, { body });
    },
    onSuccess: async () => {
      toast.success(tf('orderSaved'));
      await queryClient.invalidateQueries({ queryKey: ['menuItems'] });
      close();
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  const ids = topIds(place);

  return (
    <Modal
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      size="md"
      title={tf('arrange')}
      description={tf('arrangeNote')}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {tf('cancel')}
          </Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? tf('saving') : tf('saveOrder')}
          </Button>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2" role="tablist">
        {PLACES.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={place === value}
            onClick={() => setPlace(value)}
            className={cn(
              'rounded-full border px-3 py-1 text-sm',
              place === value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border hover:bg-muted',
            )}
          >
            {name(`places.${value}`)}
          </button>
        ))}
      </div>
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {isApiError(list.error) ? list.error.message : tf('failed')}
        </p>
      ) : ids.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tf('nothingToArrange')}</p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={drag(ids, (next) => setTops((now) => ({ ...now, [place]: next })))}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="grid gap-2">
              {ids.map((id) => {
                const item = byId.get(id);
                if (!item) return null;
                const children = kidIds(id);
                return (
                  <Row
                    key={id}
                    item={item}
                    active={isOn(item)}
                    onToggle={() => setShown((now) => ({ ...now, [id]: !isOn(item) }))}
                  >
                    {children.length > 0 ? (
                      <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={drag(children, (next) =>
                          setKids((now) => ({ ...now, [id]: next })),
                        )}
                      >
                        <SortableContext items={children} strategy={verticalListSortingStrategy}>
                          <ol className="mt-2 grid gap-1.5 border-l-2 border-border pl-4">
                            {children.map((childId) => {
                              const child = byId.get(childId);
                              return child ? (
                                <Row
                                  key={childId}
                                  nested
                                  item={child}
                                  active={isOn(child)}
                                  onToggle={() =>
                                    setShown((now) => ({ ...now, [childId]: !isOn(child) }))
                                  }
                                />
                              ) : null;
                            })}
                          </ol>
                        </SortableContext>
                      </DndContext>
                    ) : null}
                  </Row>
                );
              })}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </Modal>
  );
}
