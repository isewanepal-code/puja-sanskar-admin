'use client';

import { useQuery } from '@tanstack/react-query';
import Link from '@/components/ui/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState } from 'react';

import { useAllowed } from '@/lib/access';
import { ResourceForm, useResourceText } from '@/components/resource';
import { StepTabs } from '@/components/navigation/step-tabs';
import { ConfirmDialog } from '@/components/overlays';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { groupChoices } from '@/features/puja-groups';
import { request } from '@/lib/api';
import { routes } from '@/lib/routes';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';

import { PujaKits } from './puja-kits';
import { pujasResource } from '../resource';
import type { Puja } from '../types';
import { LoadingState } from '@/components/feedback';

const STEPS = ['details', 'kits'] as const;
type Step = (typeof STEPS)[number];

function usePujaResource() {
  const t = useResourceText('pujas');
  const groups = useQuery({
    queryKey: ['options', groupChoices.key],
    queryFn: groupChoices.load,
    staleTime: 5 * 60 * 1000,
  });
  return useMemo(() => {
    const names = new Map((groups.data ?? []).map((option) => [option.value, option.label.trim()]));
    return pujasResource(
      (id) => names.get(id),
      (kind) => t(`kinds.${kind}`),
    );
  }, [groups.data, t]);
}

// Add a puja on a page of its own; once saved, its page opens on its kits.
export function NewPujaPage() {
  const t = useTranslations('pujaPage');
  const tf = useTranslations('forms');
  const router = useRouter();
  const resource = usePujaResource();
  const formId = useId();
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  // The form keeps a new puja's work as a draft; the guard offers to save it when the page is left.
  const formDraft = useRef<{ saveNow: () => void; clear: () => void } | null>(null);
  const guard = useUnsavedGuard(dirty && !saving, {
    onSaveDraft: () => formDraft.current?.saveNow(),
    onDiscard: () => formDraft.current?.clear(),
  });
  return (
    <div className="grid gap-6">
      {guard}
      <div>
        <Link href={routes.pujas()} className="text-sm text-muted-foreground hover:text-foreground">
          ← {t('back')}
        </Link>
        <h1 className="mt-1 font-heading text-2xl font-semibold">{t('newTitle')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('newNote')}</p>
      </div>
      <section className="rounded-xl border border-border bg-card p-5">
        <ResourceForm
          resource={resource}
          formId={formId}
          onPendingChange={setSaving}
          onDirtyChange={setDirty}
          onDraft={(api) => {
            formDraft.current = api;
          }}
          onDone={(saved) => {
            const id = (saved as { id?: string } | undefined)?.id;
            router.push(id ? `${routes.puja(id)}?step=kits` : routes.pujas());
          }}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Link href={routes.pujas()} className={buttonVariants({ variant: 'secondary' })}>
            {tf('cancel')}
          </Link>
          <Button type="submit" form={formId} disabled={saving}>
            {saving ? tf('saving') : tf('create')}
          </Button>
        </div>
      </section>
    </div>
  );
}

// One puja as a page: its details, and its kits with the extra items.
export function PujaPage({ id }: { id: string }) {
  const allowed = useAllowed();
  const t = useTranslations('pujaPage');
  const tf = useTranslations('forms');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const formId = useId();
  const resource = usePujaResource();
  const [saving, setSaving] = useState(false);
  // Unsaved work on either tab: leaving the page, or the tab, asks first.
  const [detailsDirty, setDetailsDirty] = useState(false);
  const [kitsDirty, setKitsDirty] = useState(false);
  const [switching, setSwitching] = useState<Step | null>(null);
  const kitsDraft = useRef<{ saveNow: () => void; clear: () => void } | null>(null);
  const detailsDraft = useRef<{ saveNow: () => void; clear: () => void } | null>(null);
  const saveDrafts = () => {
    if (detailsDirty) detailsDraft.current?.saveNow();
    if (kitsDirty) kitsDraft.current?.saveNow();
  };
  const guard = useUnsavedGuard(detailsDirty || kitsDirty, {
    onSaveDraft: saveDrafts,
    onDiscard: () => {
      detailsDraft.current?.clear();
      kitsDraft.current?.clear();
    },
  });
  const tg = useTranslations('common');
  const puja = useQuery({
    queryKey: ['pujas', 'page', id],
    queryFn: () => request<Puja>('GET', `/admin/pujas/${id}`),
  });
  const asked = params.get('step') as Step | null;
  const step: Step = asked && STEPS.includes(asked) ? asked : 'details';
  const open = (next: Step) => router.replace(`${pathname}?step=${next}`, { scroll: false });
  const go = (next: Step) => {
    if (next !== step && (step === 'details' ? detailsDirty : kitsDirty)) setSwitching(next);
    else open(next);
  };

  if (puja.isPending) return <LoadingState />;
  if (puja.isError || !puja.data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('notFound')}
      </p>
    );
  }
  const data = puja.data;
  return (
    <div className="grid gap-6">
      <div>
        <Link href={routes.pujas()} className="text-sm text-muted-foreground hover:text-foreground">
          ← {t('back')}
        </Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-2 font-heading text-2xl font-semibold">
          {data.nameNe}
          <span className="text-base font-normal text-muted-foreground">{data.nameEn}</span>
          <Badge>{data.code}</Badge>
        </h1>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <StepTabs
          steps={STEPS}
          current={step}
          onSelect={go}
          label={(name) => t(`step.${name}`)}
          ariaLabel={t('sections')}
        />
      </div>

      <section className="rounded-xl border border-border bg-card p-5">
        {step === 'details' ? (
          <>
            <ResourceForm
              key={data.id}
              resource={resource}
              row={data}
              formId={formId}
              onPendingChange={setSaving}
              onDirtyChange={setDetailsDirty}
              onDraft={(api) => {
                detailsDraft.current = api;
              }}
              onDone={() => void puja.refetch()}
            />
            <div className="mt-4 flex justify-end">
              {allowed('PATCH', '/admin/pujas/_') ? (
                <Button type="submit" form={formId} disabled={saving}>
                  {saving ? tf('saving') : tf('save')}
                </Button>
              ) : null}
            </div>
          </>
        ) : (
          <PujaKits
            pujaId={data.id}
            onDirtyChange={setKitsDirty}
            onDraft={(api) => {
              kitsDraft.current = api;
            }}
          />
        )}
      </section>
      {guard}
      <ConfirmDialog
        open={switching !== null}
        onOpenChange={(next) => (next ? undefined : setSwitching(null))}
        title={tg('leaveTitle')}
        description={tg('leaveDraftBody')}
        confirmLabel={tg('leaveDiscard')}
        keepLabel={tg('stay')}
        danger={false}
        extraLabel={tg('leaveSaveDraft')}
        onExtra={() => {
          // Kept as a draft: it is offered back when this tab is opened again.
          saveDrafts();
          if (switching) open(switching);
          setSwitching(null);
        }}
        onConfirm={() => {
          detailsDraft.current?.clear();
          kitsDraft.current?.clear();
          if (switching) open(switching);
          setSwitching(null);
        }}
      />
    </div>
  );
}
