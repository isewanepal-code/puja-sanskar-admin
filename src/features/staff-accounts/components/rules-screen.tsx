'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { LoadingState } from '@/components/feedback';
import { Field } from '@/components/forms';
import { ConfirmDialog, useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isApiError, request, type Schema } from '@/lib/api';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';

import { useRoleLabel, useRoleMatrix } from '../api/roles';

type Rules = Schema<'SystemRulesDto'>;
type NumberRule = Exclude<keyof Rules, 'staffMayChangePassword' | 'twoStepRoles'>;

const KEY = ['system-rules'];

// The same bounds the API holds them to.
const GROUPS: { key: 'signIn' | 'shop' | 'history'; fields: [NumberRule, number, number][] }[] = [
  {
    key: 'signIn',
    fields: [
      ['passwordMinLength', 8, 64],
      ['loginCaptchaAfter', 1, 20],
      ['loginLockAfter', 3, 50],
      ['loginLockMinutes', 1, 1440],
    ],
  },
  {
    key: 'shop',
    fields: [
      ['returnWindowDays', 0, 90],
      ['listReplyMinutes', 5, 240],
      ['courierDaysMin', 1, 30],
      ['courierDaysMax', 1, 60],
      ['expressHours', 1, 24],
      ['guestCartDays', 1, 365],
      ['shareLinkDays', 1, 90],
    ],
  },
  {
    key: 'history',
    fields: [
      ['notificationKeepDays', 7, 365],
      ['activityKeepDays', 90, 3650],
    ],
  },
];

// Sign-in safety and the shop's time limits, set by the super admin and applied at once.
export function RulesScreen() {
  const t = useTranslations('rulesScreen');
  const tf = useTranslations('forms');
  const roleLabel = useRoleLabel();
  const toast = useToast();
  const queryClient = useQueryClient();
  const saved = useQuery({
    queryKey: KEY,
    queryFn: () => request<Rules>('GET', '/admin/system-rules'),
  });
  const roles = useRoleMatrix().data?.roles ?? [];
  const [edited, setEdited] = useState<Rules | null>(null);
  const [asking, setAsking] = useState(false);
  const guard = useUnsavedGuard(edited !== null);

  const save = useMutation({
    mutationFn: (body: Rules) => request('PUT', '/admin/system-rules', { body }),
    onSuccess: async () => {
      toast.success(tf('saved'));
      setEdited(null);
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  if (saved.isPending) return <LoadingState />;
  if (saved.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isApiError(saved.error) ? saved.error.message : tf('failed')}
      </p>
    );
  }
  const rules = edited ?? saved.data;
  const set = (change: Partial<Rules>) => setEdited({ ...rules, ...change });
  const invalid = GROUPS.some((group) =>
    group.fields.some(
      ([name, min, max]) =>
        !Number.isInteger(rules[name]) || rules[name] < min || rules[name] > max,
    ),
  );

  return (
    <form
      className="grid max-w-3xl gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setAsking(true);
      }}
      noValidate
    >
      {guard}
      <header>
        <h1 className="font-heading text-2xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('note')}</p>
      </header>

      {GROUPS.map((group) => (
        <section key={group.key} className="rounded-xl border border-border bg-card p-4">
          <h2 className="mb-3 font-medium">{t(`groups.${group.key}`)}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {group.fields.map(([name, min, max]) => (
              <Field
                key={name}
                label={t(`fields.${name}`)}
                htmlFor={name}
                hint={t('between', { min, max })}
              >
                <Input
                  id={name}
                  type="number"
                  min={min}
                  max={max}
                  value={Number.isNaN(rules[name]) ? '' : rules[name]}
                  onChange={(event) => set({ [name]: event.target.valueAsNumber })}
                />
              </Field>
            ))}
          </div>
          {group.key === 'signIn' ? (
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={rules.staffMayChangePassword}
                onChange={(event) => set({ staffMayChangePassword: event.target.checked })}
              />
              {t('fields.staffMayChangePassword')}
            </label>
          ) : null}
        </section>
      ))}

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="font-medium">{t('twoStep')}</h2>
        <p className="mb-3 text-sm text-muted-foreground">{t('twoStepNote')}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {roles.map((role) => (
            <label key={role.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={rules.twoStepRoles.includes(role.key)}
                onChange={(event) =>
                  set({
                    twoStepRoles: event.target.checked
                      ? [...rules.twoStepRoles, role.key]
                      : rules.twoStepRoles.filter((key) => key !== role.key),
                  })
                }
              />
              {roleLabel(role)}
            </label>
          ))}
        </div>
      </section>

      <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-background py-3">
        {edited ? (
          <Button type="button" variant="secondary" onClick={() => setEdited(null)}>
            {tf('cancel')}
          </Button>
        ) : null}
        <Button type="submit" disabled={!edited || invalid || save.isPending}>
          {tf('save')}
        </Button>
      </div>

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t('saveTitle')}
        description={t('saveNote')}
        confirmLabel={tf('confirmYes')}
        keepLabel={tf('confirmBack')}
        danger={false}
        onConfirm={() => save.mutate(rules)}
      />
    </form>
  );
}
