'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/navigation';
import { routes } from '@/lib/routes';

import { TwoStepModal } from './two-step-modal';

// Shown in place of every page while the shop demands two-step sign-in and it is not set up.
export function TwoStepRequired() {
  const t = useTranslations('panel.twoStepRequired');
  const router = useRouter();
  const [open, setOpen] = useState(true);

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace(routes.login());
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-6">
      <h1 className="font-heading text-xl font-semibold">{t('title')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('note')}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => setOpen(true)}>{t('setUp')}</Button>
        <Button variant="secondary" onClick={signOut}>
          {t('signOut')}
        </Button>
      </div>
      <TwoStepModal
        open={open}
        // Closing after set-up asks the server again, which then lets the pages through.
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) router.refresh();
        }}
      />
    </div>
  );
}
