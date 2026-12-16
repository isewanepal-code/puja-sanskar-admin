'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchSelect } from '@/components/controls';
import { LoadingState } from '@/components/feedback';
import { Field } from '@/components/forms';
import { ConfirmDialog, useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isApiError, request } from '@/lib/api';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';

import { ROLES_KEY, useRoleLabel, useRoleMatrix, type StaffRole } from '../api/roles';
import { toggle } from '../lib/toggle';

import { NewRoleModal } from './new-role-modal';

// Every member of staff has these, so there is nothing to tick.
const ALWAYS = ['notes', 'notifications'];

// What each role may see and do. The super admin picks a role, ticks and saves; it applies at once.
export function RolesScreen({ canManage }: { canManage: boolean }) {
  const t = useTranslations('rolesScreen');
  const tf = useTranslations('forms');
  const label = useRoleLabel();
  const toast = useToast();
  const queryClient = useQueryClient();
  const matrix = useRoleMatrix();
  const [selected, setSelected] = useState('ADMIN');
  const [edited, setEdited] = useState<{ permissions: string[]; name: string } | null>(null);
  const [asking, setAsking] = useState<'save' | 'remove' | null>(null);
  const [adding, setAdding] = useState(false);
  const guard = useUnsavedGuard(edited !== null);

  const done = async (message: string) => {
    toast.success(message);
    setEdited(null);
    await queryClient.invalidateQueries({ queryKey: ROLES_KEY });
  };
  const failed = (error: unknown) => toast.error(isApiError(error) ? error.message : tf('failed'));
  const save = useMutation({
    mutationFn: (role: StaffRole) =>
      request('PUT', `/admin/roles/${role.key}`, {
        body: {
          permissions: edited!.permissions,
          ...(role.custom && { name: edited!.name.trim() || role.name }),
        },
      }),
    onSuccess: () => done(tf('saved')),
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: (role: StaffRole) => request('DELETE', `/admin/roles/${role.key}`),
    onSuccess: async (_result, role) => {
      if (role.custom) setSelected('ADMIN');
      await done(role.custom ? t('removed') : t('restored'));
    },
    onError: failed,
  });

  if (matrix.isPending) return <LoadingState />;
  if (matrix.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isApiError(matrix.error) ? matrix.error.message : tf('failed')}
      </p>
    );
  }

  const { grantable, roles } = matrix.data;
  const role = roles.find((item) => item.key === selected) ?? roles[0]!;
  const editable = canManage && role.editable;
  const chosen = edited?.permissions ?? role.permissions;
  const name = edited?.name ?? role.name ?? '';
  const shown = (role.key === 'SUPER_ADMIN' ? matrix.data.permissions : grantable).filter(
    (permission) => !ALWAYS.includes(permission.split(':')[0]!),
  );
  const areas = [...new Set(shown.map((permission) => permission.split(':')[0]!))];
  // Policy keys come from the API, so they are looked up by name; an unknown one shows as it is.
  const dynamic = t as unknown as ((key: string) => string) & { has: (key: string) => boolean };
  const word = (scope: string, key: string) =>
    dynamic.has(`${scope}.${key}`) ? dynamic(`${scope}.${key}`) : key;
  const pick = (key: string) => {
    setEdited(null);
    setSelected(key);
  };

  return (
    <div className="grid gap-4">
      {guard}
      <p className="max-w-3xl text-sm text-muted-foreground">
        {canManage ? t('manageNote') : t('note')}
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-80">
          <Field label={t('role')} htmlFor="role-pick">
            <SearchSelect
              id="role-pick"
              required
              value={role.key}
              options={roles.map((item) => ({
                value: item.key,
                label: label(item),
                detail: t('members', { count: item.members }),
              }))}
              onChange={(value) => pick(String(value))}
            />
          </Field>
        </div>
        {role.custom && editable ? (
          <div className="w-full sm:w-64">
            <Field label={t('roleName')} htmlFor="role-name">
              <Input
                id="role-name"
                value={name}
                maxLength={60}
                onChange={(event) => setEdited({ permissions: chosen, name: event.target.value })}
              />
            </Field>
          </div>
        ) : null}
        {canManage ? (
          <div className="ml-auto flex flex-wrap gap-2">
            {editable && (role.custom || role.changed) ? (
              <Button variant="secondary" onClick={() => setAsking('remove')}>
                {role.custom ? t('remove') : t('restore')}
              </Button>
            ) : null}
            <Button icon="plus" onClick={() => setAdding(true)}>
              {t('newRole')}
            </Button>
          </div>
        ) : null}
      </div>

      {role.editable ? null : (
        <p className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">{t('fixed')}</p>
      )}

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {areas.map((area) => (
          <fieldset key={area} className="grid gap-2 px-4 py-3 md:grid-cols-[16rem_1fr]">
            <legend className="sr-only">{word('groups', area)}</legend>
            <span className="text-sm font-medium" aria-hidden="true">
              {word('groups', area)}
            </span>
            <span className="flex flex-wrap gap-x-6 gap-y-2">
              {shown
                .filter((permission) => permission.startsWith(`${area}:`))
                .map((permission) => (
                  <label key={permission} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={chosen.includes(permission)}
                      disabled={!editable}
                      onChange={(event) =>
                        setEdited({
                          name,
                          permissions: toggle(chosen, permission, event.target.checked, grantable),
                        })
                      }
                    />
                    {word('actions', permission.split(':')[1]!)}
                  </label>
                ))}
            </span>
          </fieldset>
        ))}
      </div>

      {editable ? (
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-background py-3">
          {edited ? (
            <Button variant="secondary" onClick={() => setEdited(null)}>
              {tf('cancel')}
            </Button>
          ) : null}
          <Button disabled={!edited || save.isPending} onClick={() => setAsking('save')}>
            {tf('save')}
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(open) => (open ? undefined : setAsking(null))}
        title={t(asking === 'save' ? 'saveTitle' : role.custom ? 'removeTitle' : 'restoreTitle', {
          name: label(role),
        })}
        description={t(
          asking === 'save' ? 'saveNote' : role.custom ? 'removeNote' : 'restoreNote',
          {
            count: role.members,
          },
        )}
        confirmLabel={tf('confirmYes')}
        keepLabel={tf('confirmBack')}
        danger={asking === 'remove'}
        onConfirm={() => (asking === 'save' ? save.mutate(role) : remove.mutate(role))}
      />
      <NewRoleModal open={adding} roles={roles} onClose={() => setAdding(false)} onCreated={pick} />
    </div>
  );
}
