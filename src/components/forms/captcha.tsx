'use client';

import Script from 'next/script';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef } from 'react';

import { clientEnv } from '@/lib/env';

type Turnstile = {
  render: (
    element: HTMLElement,
    options: { sitekey: string; callback: (token: string) => void },
  ) => string;
  remove: (id: string) => void;
};

// Shown only after the API asks for it (repeated wrong passwords). With a Turnstile key it is
// Cloudflare's widget; without one (development) a plain tick stands in.
export function Captcha({ onToken }: { onToken: (token: string | undefined) => void }) {
  const t = useTranslations('login.captchaBox');
  const siteKey = clientEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!siteKey) return;
    let widget: string | undefined;
    const mount = () => {
      const turnstile = (window as unknown as { turnstile?: Turnstile }).turnstile;
      if (!turnstile || !box.current || widget) return;
      widget = turnstile.render(box.current, { sitekey: siteKey, callback: onToken });
    };
    mount();
    window.addEventListener('turnstile-ready', mount);
    return () => {
      window.removeEventListener('turnstile-ready', mount);
      if (widget) (window as unknown as { turnstile?: Turnstile }).turnstile?.remove(widget);
    };
  }, [siteKey, onToken]);

  if (!siteKey) {
    return (
      <label className="flex items-center gap-2 text-sm" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          onChange={(event) => onToken(event.target.checked ? 'development' : undefined)}
        />
        {t('notRobot')}
      </label>
    );
  }
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => {
          window.dispatchEvent(new Event('turnstile-ready'));
        }}
      />
      <div ref={box} aria-label={t('label')} />
    </>
  );
}
