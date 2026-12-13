import { z } from 'zod';

// The captcha is optional: without a key (development) a plain tick stands in for it.
const clientEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3002'),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z
    .string()
    .trim()
    .transform((value) => value || undefined)
    .optional(),
});

export const clientEnv = clientEnvSchema.parse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
});
