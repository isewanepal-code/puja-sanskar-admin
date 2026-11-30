'use client';

import { useEffect, type ReactNode } from 'react';

import { DraftFound, DraftSave } from '@/components/forms';

import { useDraft } from './use-draft';
import { useUnsavedGuard } from './use-unsaved-guard';

// A page form's work kept like a modal's: saved as a draft in this browser while it is typed, offered
// back on the next visit, and — when the page is left by a link or the Back button — asked about with
// "save draft and leave" as one of the answers. Render `guard` and `banner` once, `button` beside Save.
// `key` is null for a record being changed (it has no draft: the saved record is its start); `saved`
// goes true after a save, which throws the draft away.
export function usePageDraft<T>({
  key,
  value,
  dirty,
  saved,
  onRestore,
}: {
  key: string | null;
  value: T;
  dirty: boolean;
  saved: boolean;
  onRestore: (kept: T) => void;
}): { guard: ReactNode; banner: ReactNode; button: ReactNode; clear: () => void } {
  const draft = useDraft<T>(key, value, dirty);
  const { clear } = draft;
  useEffect(() => {
    if (saved) clear();
  }, [saved, clear]);
  const guard = useUnsavedGuard(!saved && dirty, {
    onSaveDraft: key ? draft.saveNow : undefined,
    onDiscard: key ? draft.clear : undefined,
  });
  return {
    guard,
    banner: key ? (
      <DraftFound draft={draft} holding={dirty} onContinue={() => onRestore(draft.found!.value)} />
    ) : null,
    button: key ? <DraftSave draft={draft} holding={dirty} /> : null,
    clear,
  };
}
