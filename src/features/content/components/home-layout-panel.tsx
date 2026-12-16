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

import { useAllowed } from '@/lib/access';
import { Icon } from '@/components/icons';
import { useToast } from '@/components/overlays';
import { isApiError, request, type Schema } from '@/lib/api';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/feedback';

type Block = Schema<'HomeBlockResponse'>;

const QUERY_KEY = ['home-layout'];

function BlockRow({
  block,
  position,
  onToggle,
}: {
  block: Block;
  position: number;
  onToggle: () => void;
}) {
  const t = useTranslations('homeLayout');
  const tf = useTranslations('forms');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.key,
  });
  const label = t(`blocks.${block.key}.name`);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2',
        !block.isVisible && 'opacity-60',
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
      <span className="w-6 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
        {position}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{label}</p>
        <p className="truncate text-xs text-muted-foreground">{t(`blocks.${block.key}.note`)}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={block.isVisible}
        aria-label={t('show', { name: label })}
        onClick={onToggle}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          block.isVisible ? 'bg-primary' : 'bg-muted-foreground/30',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform',
            block.isVisible && 'translate-x-5',
          )}
        />
      </button>
    </li>
  );
}

// Which blocks the home page shows and in what order; the website follows it at once.
export function HomeLayoutPanel() {
  const allowed = useAllowed();
  const t = useTranslations('homeLayout');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();

  const layout = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => request<Block[]>('GET', '/admin/home-layout'),
  });

  const save = useMutation({
    mutationFn: (blocks: Block[]) =>
      request<Block[]>('PUT', '/admin/home-layout', { body: { blocks } }),
    onMutate: async (blocks) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEY });
      const before = queryClient.getQueryData<Block[]>(QUERY_KEY);
      queryClient.setQueryData(QUERY_KEY, blocks);
      return { before };
    },
    onSuccess: () => toast.success(t('saved')),
    onError: (error, _blocks, context) => {
      queryClient.setQueryData(QUERY_KEY, context?.before);
      toast.error(isApiError(error) ? error.message : tf('failed'));
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const blocks = layout.data ?? [];
  const keys = blocks.map((block) => block.key);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!allowed('PUT', '/admin/home-layout')) return;
    if (!over || active.id === over.id) return;
    save.mutate(
      arrayMove(
        blocks,
        keys.indexOf(active.id as Block['key']),
        keys.indexOf(over.id as Block['key']),
      ),
    );
  };
  const toggle = (key: Block['key']) =>
    save.mutate(
      blocks.map((block) =>
        block.key === key ? { ...block, isVisible: !block.isVisible } : block,
      ),
    );

  return (
    <section className="mb-6 min-w-0 rounded-xl border border-border bg-card p-4">
      <h2 className="text-base font-semibold">{t('title')}</h2>
      <p className="mb-3 text-sm text-muted-foreground">{t('note')}</p>
      {layout.isPending ? (
        <LoadingState />
      ) : layout.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {isApiError(layout.error) ? layout.error.message : tf('failed')}
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={keys} strategy={verticalListSortingStrategy}>
            <ol className="grid grid-cols-1 gap-2">
              {blocks.map((block, index) => (
                <BlockRow
                  key={block.key}
                  block={block}
                  position={index + 1}
                  onToggle={() => toggle(block.key)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </section>
  );
}
