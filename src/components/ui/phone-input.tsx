import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

import { control } from './input';

// Ten digits of a Nepali mobile; +977 is part of the box, so it is never typed.
export const mobileDigits = (value: string) =>
  value
    .replace(/^\s*(\+|00)?977/, '')
    .replace(/\D/g, '')
    .slice(0, 10);

export function PhoneInput({
  className,
  onChange,
  ...props
}: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <span
      className={cn(
        control,
        'flex h-9 items-stretch overflow-hidden p-0 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15',
        props['aria-invalid'] && 'border-destructive',
        className,
      )}
    >
      <span
        className="flex items-center border-r border-border bg-muted px-2.5 font-medium text-muted-foreground select-none"
        aria-hidden="true"
      >
        +977
      </span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="98XXXXXXXX"
        className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
        onChange={(event) => {
          event.target.value = mobileDigits(event.target.value);
          onChange?.(event);
        }}
        {...props}
      />
    </span>
  );
}
