'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useToast } from '@/components/overlays';
import { ActionModal, ResourceScreen, useResourceText } from '@/components/resource';
import { IconButton } from '@/components/ui/button';
import { isApiError, request, type Schema } from '@/lib/api';

import { staffBranchesResource, type Branch } from '@/features/branches';

import { useRoleLabel, useRoleMatrix } from '../api/roles';
import { resetPasswordResource, usersResource } from '../resources';

type User = Schema<'UserResponse'>;

// `canManage`: only the super admin makes or changes accounts; others get the list to read.
export function UsersScreen({
  canManage,
  isSuperAdmin,
  permissions,
}: {
  canManage: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
}) {
  const t = useResourceText('users');
  const ta = useTranslations('actions');
  const tf = useTranslations('forms');
  const toast = useToast();
  const roles = useRoleMatrix().data?.roles;
  const roleLabel = useRoleLabel();
  const choices = (roles ?? []).map((role) => ({
    key: role.key,
    label: roleLabel(role),
    grantable:
      isSuperAdmin ||
      (role.key !== 'SUPER_ADMIN' && role.permissions.every((p) => permissions.includes(p))),
  }));
  const resource = {
    ...usersResource(t, choices),
    canCreate: canManage && !!roles,
    canEdit: canManage && !!roles,
  };
  const [resetting, setResetting] = useState<User | null>(null);
  const [placing, setPlacing] = useState<User | null>(null);
  const placed = useQuery({
    queryKey: ['users', 'branches', placing?.id],
    queryFn: () => request<Branch[]>('GET', `/admin/users/${placing!.id}/branches`),
    enabled: !!placing,
  });

  const unlock = useMutation({
    mutationFn: (user: User) => request('POST', `/admin/users/${user.id}/unlock`),
    onSuccess: () => toast.success(ta('unlocked')),
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  return (
    <>
      <ResourceScreen
        resource={resource}
        rowActions={(row) => (
          <>
            {canManage ? (
              <>
                <IconButton icon="store" label={ta('branches')} onClick={() => setPlacing(row)} />
                <IconButton icon="lock" label={ta('unlock')} onClick={() => unlock.mutate(row)} />
                <IconButton
                  icon="refresh"
                  label={ta('resetPassword')}
                  onClick={() => setResetting(row)}
                />
              </>
            ) : null}
          </>
        )}
      />
      <ActionModal
        resource={resetting ? resetPasswordResource(resetting, t) : null}
        title={ta('resetPasswordFor', { name: resetting?.fullName ?? '' })}
        description={ta('resetPasswordNote')}
        submitLabel={ta('resetPassword')}
        doneMessage={ta('passwordReset')}
        onClose={() => setResetting(null)}
      />
      <ActionModal
        resource={placing && placed.data ? staffBranchesResource(placing.id) : null}
        title={ta('branchesOf', { name: placing?.fullName ?? '' })}
        description={ta('branchesNote')}
        submitLabel={tf('save')}
        doneMessage={tf('saved')}
        defaults={{ branchIds: (placed.data ?? []).map((b) => b.id) }}
        onClose={() => setPlacing(null)}
      />
    </>
  );
}
