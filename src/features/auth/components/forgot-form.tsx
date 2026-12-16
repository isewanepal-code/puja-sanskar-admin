'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Captcha, Field } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import { clientEnv } from '@/lib/env';
import { routes } from '@/lib/routes';

type Values = { email: string };

// Asks for a reset link by email. The link opens the website's "new password" page, which works
// for staff accounts too; then sign in here with the new password.
export function ForgotForm() {
  const t = useTranslations('login.forgotPage');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string>();
  const onCaptcha = useCallback((value: string | undefined) => setToken(value), []);
  const needsCaptcha = Boolean(clientEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  const form = useForm<Values>({
    resolver: zodResolver(z.object({ email: z.email(t('emailInvalid')) })),
    defaultValues: { email: '' },
  });

  async function send({ email }: Values) {
    setError(null);
    try {
      const response = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, captchaToken: token }),
      });
      if (response.ok) setSent(true);
      else setError(t(response.status === 429 ? 'tooMany' : 'failed'));
    } catch {
      setError(t('failed'));
    }
  }

  return (
    <form onSubmit={form.handleSubmit(send)} noValidate className="grid w-full max-w-sm gap-5">
      <div className="grid gap-1.5">
        <h1 className="font-heading text-3xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('note')}</p>
      </div>
      {sent ? (
        <p role="status" className="rounded-md bg-muted p-3 text-sm">
          {t('sent')}
        </p>
      ) : (
        <>
          <Field label={t('email')} htmlFor="email" error={form.formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="username" {...form.register('email')} />
          </Field>
          {needsCaptcha ? <Captcha onToken={onCaptcha} /> : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            size="lg"
            disabled={form.formState.isSubmitting || (needsCaptcha && !token)}
          >
            {t('send')}
          </Button>
        </>
      )}
      <Link href={routes.login()} className="text-sm text-primary underline underline-offset-2">
        {t('back')}
      </Link>
    </form>
  );
}
