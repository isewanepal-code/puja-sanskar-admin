'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { request, type Schema } from '@/lib/api';

export type RoleMatrix = Schema<'RoleMatrixResponse'>;
export type StaffRole = Schema<'RoleAccessResponse'>;

export const ROLES_KEY = ['role-matrix'];

export const useRoleMatrix = () =>
  useQuery({ queryKey: ROLES_KEY, queryFn: () => request<RoleMatrix>('GET', '/admin/roles') });

// A role's name: the shop's own as typed, the system's translated.
export function useRoleLabel() {
  const t = useTranslations('rolesScreen.roles') as unknown as ((key: string) => string) & {
    has: (key: string) => boolean;
  };
  return (role: Pick<StaffRole, 'key' | 'name'>) =>
    role.name ?? (t.has(role.key) ? t(role.key) : role.key);
}
