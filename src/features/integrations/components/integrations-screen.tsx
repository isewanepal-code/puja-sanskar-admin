'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { LoadingState } from '@/components/feedback';
import { Field } from '@/components/forms';
import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Input, Select, Switch } from '@/components/ui/input';
import { isApiError, request, type Schema } from '@/lib/api';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';

type Service = Schema<'IntegrationResponse'>;
type FieldView = Schema<'IntegrationFieldResponse'>;
// What was typed: absent = untouched, '' = clear it (the server's own value is used again).
type Draft = Record<string, string | number | boolean>;

const KEY = ['integrations'];

function ServiceCard({ service }: { service: Service }) {
  const t = useTranslations('integrations');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>({});
  const [testTo, setTestTo] = useState('');
  const dirty = Object.keys(draft).length > 0;
  const guard = useUnsavedGuard(dirty);

  const save = useMutation({
    mutationFn: (values: Draft) =>
      request('PUT', `/admin/integrations/${service.key}`, { body: { values } }),
    onSuccess: async () => {
      toast.success(tf('saved'));
      setDraft({});
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  const test = useMutation({
    mutationFn: () =>
      request<Schema<'TestMailResponse'>>('POST', '/admin/integrations/mail/test', {
        body: { to: testTo.trim() },
      }),
    onSuccess: (result) =>
      result.sent ? toast.success(t('test.sent')) : toast.error(result.error ?? t('test.failed')),
    onError: (error) => toast.error(isApiError(error) ? error.message : t('test.failed')),
  });

  // Written out so each key is checked against the messages.
  const labels: Record<string, string> = {
    'mail.transport': t('fields.mail.transport'),
    'mail.from': t('fields.mail.from'),
    'mail.host': t('fields.mail.host'),
    'mail.port': t('fields.mail.port'),
    'mail.secure': t('fields.mail.secure'),
    'mail.user': t('fields.mail.user'),
    'mail.password': t('fields.mail.password'),
    'chat.graphVersion': t('fields.chat.graphVersion'),
    'chat.whatsappPhoneNumberId': t('fields.chat.whatsappPhoneNumberId'),
    'chat.whatsappToken': t('fields.chat.whatsappToken'),
    'chat.messengerPageToken': t('fields.chat.messengerPageToken'),
    'chat.appSecret': t('fields.chat.appSecret'),
    'chat.verifyToken': t('fields.chat.verifyToken'),
    smtp: t('options.transport.smtp'),
    log: t('options.transport.log'),
  };
  const shown = (field: FieldView) => draft[field.key] ?? field.value ?? '';
  const set = (name: string, value: string | number | boolean) =>
    setDraft((current) => ({ ...current, [name]: value }));

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      {guard}
      <h2 className="font-medium">{t(`services.${service.key}.title`)}</h2>
      <p className="mb-3 text-sm text-muted-foreground">{t(`services.${service.key}.note`)}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        {service.fields.map((field) => {
          const label = labels[`${service.key}.${field.key}`] ?? field.key;
          const id = `${service.key}-${field.key}`;
          const source = (
            <span className="text-xs text-muted-foreground">
              {t(`sources.${field.isSet ? field.source : 'none'}`)}
              {field.source === 'panel' && !(field.key in draft) ? (
                <>
                  {' · '}
                  <button type="button" className="underline" onClick={() => set(field.key, '')}>
                    {t('useServer')}
                  </button>
                </>
              ) : null}
            </span>
          );
          if (field.kind === 'boolean') {
            const on = draft[field.key] ?? field.value === 'true';
            return (
              <div key={field.key} className="grid content-start gap-1">
                <Switch
                  label={label}
                  checked={on === true}
                  onChange={(event) => set(field.key, event.target.checked)}
                />
                {source}
              </div>
            );
          }
          return (
            <Field key={field.key} label={label} htmlFor={id} hint={source}>
              {field.kind === 'select' ? (
                <Select
                  id={id}
                  value={String(shown(field))}
                  onChange={(event) => set(field.key, event.target.value)}
                >
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {labels[option] ?? option}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id={id}
                  type={field.secret ? 'password' : field.kind === 'number' ? 'number' : 'text'}
                  autoComplete="off"
                  placeholder={field.secret && field.isSet ? t('secretKept') : undefined}
                  value={field.secret ? String(draft[field.key] ?? '') : String(shown(field))}
                  onChange={(event) =>
                    set(
                      field.key,
                      field.kind === 'number' && event.target.value !== ''
                        ? event.target.valueAsNumber
                        : event.target.value,
                    )
                  }
                />
              )}
            </Field>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        {service.key === 'mail' ? (
          <div className="flex flex-wrap items-end gap-2">
            <Field label={t('test.to')} htmlFor="mail-test-to">
              <Input
                id="mail-test-to"
                type="email"
                value={testTo}
                onChange={(event) => setTestTo(event.target.value)}
              />
            </Field>
            <Button
              type="button"
              variant="secondary"
              disabled={dirty || !testTo.includes('@') || test.isPending}
              onClick={() => test.mutate()}
            >
              {t('test.send')}
            </Button>
          </div>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          {dirty ? (
            <Button type="button" variant="secondary" onClick={() => setDraft({})}>
              {tf('cancel')}
            </Button>
          ) : null}
          <Button
            type="button"
            disabled={!dirty || save.isPending}
            onClick={() => save.mutate(draft)}
          >
            {tf('save')}
          </Button>
        </div>
      </div>
      {service.key === 'mail' && dirty ? (
        <p className="mt-2 text-xs text-muted-foreground">{t('test.saveFirst')}</p>
      ) : null}
    </section>
  );
}

// Mail and chat settings the super admin keeps here instead of in the server's files. Secrets are
// stored encrypted and never shown again; what is not set here uses the server's own value.
export function IntegrationsScreen() {
  const t = useTranslations('integrations');
  const tf = useTranslations('forms');
  const services = useQuery({
    queryKey: KEY,
    queryFn: () => request<Service[]>('GET', '/admin/integrations'),
  });

  if (services.isPending) return <LoadingState />;
  if (services.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isApiError(services.error) ? services.error.message : tf('failed')}
      </p>
    );
  }
  return (
    <div className="grid max-w-3xl gap-4">
      <p className="text-sm text-muted-foreground">{t('note')}</p>
      {services.data.map((service) => (
        <ServiceCard key={service.key} service={service} />
      ))}
    </div>
  );
}
