'use client';

import { useEffect, type ReactNode } from 'react';

import { DraftFound, DraftSave } from '@/components/forms';
import { useModalDraft } from '@/components/ui/modal';

import { useDraft } from './use-draft';

// Renders nothing: tells the modal around it that this form holds a draft, so closing the modal asks
// "save draft and close". It has to sit inside the Modal's children.
function DraftBinding({
  dirty,
  save,
  discard,
}: {
  dirty: boolean;
  save: () => void;
  discard: () => void;
}) {
  useModalDraft(dirty ? { save, discard } : null);
  return null;
}

// A form's work, kept as a draft in this browser the way the resource forms do it: saved as it is typed,
// kept when the tab goes or the connection drops, offered back on the next visit — for a new record and
// for one being changed. Render `binding` inside the Modal, `banner` above the fields and `button` beside
// Save; call `clear` after a save. `key` is null to switch it off.
export function useModalFormDraft<T>({
  key,
  value,
  dirty,
  onRestore,
}: {
  key: string | null;
  value: T;
  dirty: boolean;
  onRestore: (kept: T) => void;
}): { binding: ReactNode; banner: ReactNode; button: ReactNode; clear: () => void } {
  const draft = useDraft<T>(key, value, dirty);
  const { clear, saveNow } = draft;
  // A form that is saved starts clean again; nothing is left behind.
  useEffect(() => {
    if (!dirty && draft.lastSaved) clear();
  }, [dirty, draft.lastSaved, clear]);
  return {
    binding: key ? <DraftBinding dirty={dirty} save={saveNow} discard={clear} /> : null,
    banner: key ? (
      <DraftFound draft={draft} holding={dirty} onContinue={() => onRestore(draft.found!.value)} />
    ) : null,
    button: key ? <DraftSave draft={draft} holding={dirty} /> : null,
    clear,
  };
}
