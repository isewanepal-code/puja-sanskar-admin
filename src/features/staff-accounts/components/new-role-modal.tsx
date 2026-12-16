'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { SearchSelect } from '@/components/controls';
import { Field } from '@/components/forms';
import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { isApiError, request } from '@/lib/api';

import { ROLES_KEY, useRoleLabel, type StaffRole } from '../api/roles';

// A new role: its name, and an existing role to start from so it is not ticked from nothing.
export function NewRoleModal({
  open,
  roles,
  onClose,
  onCreated,
}: {
  open: boolean;
  roles: StaffRole[];
  onClose: () => void;
  onCreated: (key: string) => void;
}) {
  const t = useTranslations('rolesScreen');
  const tf = useTranslations('forms');
  const label = useRoleLabel();
  const toast = useToast();
  const queryClient = useQueryClient();
  const id = useId();
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');

  const close = () => {
    setName('');
    setFrom('');
    onClose();
  };
  const create = useMutation({
    mutationFn: () => {
      const source = roles.find((role) => role.key === from);
      return request<StaffRole>('POST', '/admin/roles', {
        body: {
          name: name.trim(),
          // A copy of the super admin keeps only what may be handed out; the API drops the rest.
          permissions: source?.editable ? source.permissions : [],
        },
      });
    },
    onSuccess: async (role) => {
      toast.success(tf('created'));
      await queryClient.invalidateQueries({ queryKey: ROLES_KEY });
      onCreated(role.key);
      close();
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  return (
    <Modal
      open={open}
      onOpenChange={(next) => (next ? undefined : close())}
      size="sm"
      title={t('newRole')}
      description={t('newRoleNote')}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {tf('cancel')}
          </Button>
          <Button type="submit" form={id} disabled={!name.trim() || create.isPending}>
            {t('create')}
          </Button>
        </>
      }
    >
      <form
        id={id}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) create.mutate();
        }}
      >
        <Field label={t('roleName')} htmlFor={`${id}-name`}>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={60}
            autoComplete="off"
            placeholder={t('roleNameExample')}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label={t('startFrom')} htmlFor={`${id}-from`}>
          <SearchSelect
            id={`${id}-from`}
            value={from}
            placeholder={t('startEmpty')}
            options={roles
              .filter((role) => role.editable)
              .map((role) => ({ value: role.key, label: label(role) }))}
            onChange={(value) => setFrom(String(value))}
          />
        </Field>
      </form>
    </Modal>
  );
}
