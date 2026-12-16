'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import full from '@/assets/brand/logo-full.png';
import { Captcha, Field } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import { safeNextPath } from '@/lib/security/request-guard';
import { routes } from '@/lib/routes';

// API codes a sign-in can fail with, and the message each one shows.
const MESSAGE_KEY = {
  AUTH_ACCOUNT_LOCKED: 'locked',
  AUTH_CAPTCHA_REQUIRED: 'captcha',
  AUTH_ACCOUNT_DISABLED: 'disabled',
  AUTH_MFA_INVALID: 'otpWrong',
} as const;

const isKnown = (code: string | undefined): code is keyof typeof MESSAGE_KEY =>
  !!code && code in MESSAGE_KEY;

type Values = { email: string; password: string; otp?: string; captchaToken?: string };

export function LoginForm() {
  const t = useTranslations('login');
  const router = useRouter();
  const next = useSearchParams().get('next');
  const [error, setError] = useState<string | null>(null);
  // The password was right and the account asks for the code from its authenticator app.
  const [needsCode, setNeedsCode] = useState(false);
  // After repeated wrong passwords the API asks for the captcha before it will check again.
  const [captcha, setCaptcha] = useState<{ needed: boolean; token?: string }>({ needed: false });
  const onCaptcha = useCallback(
    (token: string | undefined) => setCaptcha({ needed: true, token }),
    [],
  );

  const form = useForm<Values>({
    resolver: zodResolver(
      z.object({
        email: z.email(t('emailInvalid')),
        password: z.string().min(1, t('passwordRequired')),
        // Kept, or the schema would drop it before it is sent.
        otp: z.string().optional(),
        captchaToken: z.string().optional(),
      }),
    ),
    defaultValues: { email: '', password: '', otp: '' },
  });

  async function signIn(values: Values) {
    setError(null);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, captchaToken: captcha.token }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        const code = body?.error?.code;
        const details = (body?.error as { details?: { captchaRequired?: boolean }[] } | undefined)
          ?.details;
        if (code === 'AUTH_CAPTCHA_REQUIRED' || details?.some((d) => d.captchaRequired)) {
          setCaptcha({ needed: true });
        }
        if (code === 'AUTH_MFA_REQUIRED') {
          setNeedsCode(true);
          return;
        }
        setError(t(isKnown(code) ? MESSAGE_KEY[code] : 'failed'));
        return;
      }
      router.replace(safeNextPath(next, routes.dashboard()));
      router.refresh();
    } catch {
      setError(t('network'));
    }
  }

  const errors = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit(signIn)} noValidate className="grid w-full max-w-sm gap-5">
      <div className="grid gap-1.5">
        <Image
          src={full}
          alt={t('subtitle')}
          priority
          className="mb-2 h-auto w-60 rounded-lg lg:hidden dark:bg-[#fffaf3] dark:p-2"
        />
        <h1 className="font-heading text-3xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('welcome')}</p>
      </div>
      <Field label={t('email')} htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="username" {...form.register('email')} />
      </Field>
      <Field label={t('password')} htmlFor="password" error={errors.password?.message}>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          {...form.register('password')}
        />
      </Field>
      {needsCode ? (
        <Field label={t('otp')} htmlFor="otp" hint={t('otpNote')}>
          <Input
            id="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            {...form.register('otp')}
          />
        </Field>
      ) : null}
      {captcha.needed ? <Captcha onToken={onCaptcha} /> : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? t('submitting') : t('submit')}
      </Button>
      <Link
        href={routes.forgotPassword()}
        className="text-sm text-primary underline underline-offset-2"
      >
        {t('forgot')}
      </Link>
    </form>
  );
}
