'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { Field } from '@/components/forms';
import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { isApiError, request } from '@/lib/api';
import { LoadingState } from '@/components/feedback';

type Setup = { secret: string; otpauthUri: string };

const STATUS_KEY = ['two-step-status'] as const;

// Turn the authenticator-app sign-in on or off for the signed-in staff member.
export function TwoStepModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('twoStep');
  const tf = useTranslations('forms');
  const toast = useToast();
  const client = useQueryClient();
  const formId = useId();
  const [setup, setSetup] = useState<(Setup & { qr: string }) | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  const status = useQuery({
    queryKey: STATUS_KEY,
    queryFn: () => request<{ enabled: boolean }>('GET', '/auth/mfa'),
    enabled: open,
  });

  const close = (next: boolean) => {
    if (!next) {
      setSetup(null);
      setRecovery(null);
      setCode('');
      setPassword('');
    }
    onOpenChange(next);
  };

  const fail = (error: unknown) =>
    toast.error(
      isApiError(error, 'AUTH_MFA_INVALID')
        ? t('wrong')
        : isApiError(error)
          ? error.message
          : tf('failed'),
    );

  const begin = useMutation({
    mutationFn: async () => {
      const made = await request<Setup>('POST', '/auth/mfa/setup');
      const { toDataURL } = await import('qrcode');
      return { ...made, qr: await toDataURL(made.otpauthUri, { margin: 1, width: 192 }) };
    },
    onSuccess: setSetup,
    onError: fail,
  });

  const confirm = useMutation({
    mutationFn: () =>
      request<{ recoveryCodes: string[] }>('POST', '/auth/mfa/confirm', { body: { code } }),
    onSuccess: async (result) => {
      setRecovery(result.recoveryCodes);
      setSetup(null);
      setCode('');
      await client.invalidateQueries({ queryKey: STATUS_KEY });
    },
    onError: fail,
  });

  const disable = useMutation({
    mutationFn: () => request('POST', '/auth/mfa/disable', { body: { password, code } }),
    onSuccess: async () => {
      toast.success(t('turnedOff'));
      setCode('');
      setPassword('');
      await client.invalidateQueries({ queryKey: STATUS_KEY });
    },
    onError: fail,
  });

  const enabled = status.data?.enabled ?? false;

  return (
    <Modal open={open} onOpenChange={close} size="sm" title={t('title')} description={t('note')}>
      {status.isPending ? (
        <LoadingState />
      ) : recovery ? (
        <div className="grid gap-3">
          <p className="text-sm">{t('recoveryNote')}</p>
          <ul className="grid grid-cols-2 gap-1 rounded-md bg-muted p-3 font-mono text-sm">
            {recovery.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Button
            variant="secondary"
            onClick={() => void navigator.clipboard.writeText(recovery.join('\n'))}
          >
            {t('copy')}
          </Button>
          <Button onClick={() => close(false)}>{t('done')}</Button>
        </div>
      ) : enabled ? (
        <form
          id={formId}
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            disable.mutate();
          }}
        >
          <p className="text-sm text-muted-foreground">{t('isOn')}</p>
          <Field label={t('password')} htmlFor={`${formId}-password`}>
            <Input
              id={`${formId}-password`}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <Field label={t('code')} htmlFor={`${formId}-code`}>
            <Input
              id={`${formId}-code`}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </Field>
          <Button
            type="submit"
            variant="secondary"
            disabled={disable.isPending || !password || !code}
          >
            {t('turnOff')}
          </Button>
        </form>
      ) : setup ? (
        <form
          id={formId}
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            confirm.mutate();
          }}
        >
          <p className="text-sm">{t('scan')}</p>
          {/* A data: URL made in the browser; it is not a file the optimizer could serve. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt={t('qrAlt')} width={192} height={192} className="mx-auto" />
          <p className="text-center text-xs break-all text-muted-foreground">
            {t('orType')} <span className="font-mono">{setup.secret}</span>
          </p>
          <Field label={t('code')} htmlFor={`${formId}-code`}>
            <Input
              id={`${formId}-code`}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </Field>
          <Button type="submit" disabled={confirm.isPending || code.trim().length < 6}>
            {t('turnOn')}
          </Button>
        </form>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">{t('isOff')}</p>
          <Button onClick={() => begin.mutate()} disabled={begin.isPending}>
            {t('start')}
          </Button>
        </div>
      )}
    </Modal>
  );
}
