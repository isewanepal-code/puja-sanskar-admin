'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';

type Draft = {
  found: { savedAt: number } | null;
  lastSaved: number | null;
  saveNow: () => void;
  clear: () => void;
  dismiss: () => void;
};

// "You have a draft from…": continue it, or throw it away. Shown while the form is still empty.
export function DraftFound({
  draft,
  holding,
  onContinue,
}: {
  draft: Draft;
  holding: boolean;
  onContinue: () => void;
}) {
  const t = useTranslations('common');
  if (!draft.found || holding) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <p className="text-sm">
        {t('draftFound', { time: new Date(draft.found.savedAt).toLocaleString() })}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          onClick={() => {
            onContinue();
            draft.dismiss();
          }}
        >
          {t('draftContinue')}
        </Button>
        <Button type="button" variant="secondary" onClick={draft.clear}>
          {t('draftDiscard')}
        </Button>
      </div>
    </div>
  );
}

// "Save as draft" beside Save, with a word that the work is also kept as it is typed.
const subscribeOnline = (notify: () => void) => {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
};

// True while the browser has no connection: the work is still kept here, so nothing is lost.
export function useOffline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false,
  );
}

export function DraftSave({ draft, holding }: { draft: Draft; holding: boolean }) {
  const t = useTranslations('common');
  const toast = useToast();
  const offline = useOffline();
  return (
    <>
      {offline && holding ? (
        <span role="status" className="text-xs font-medium text-destructive">
          {t('offlineKept')}
        </span>
      ) : null}
      {draft.lastSaved ? (
        <span className="text-xs text-muted-foreground">{t('draftAutosaved')}</span>
      ) : null}
      <Button
        type="button"
        variant="secondary"
        disabled={!holding}
        onClick={() => {
          draft.saveNow();
          toast.success(t('draftSaved'));
        }}
      >
        {t('saveDraft')}
      </Button>
    </>
  );
}
