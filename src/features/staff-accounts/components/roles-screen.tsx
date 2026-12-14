'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/icons';
import { isApiError, request, type Schema } from '@/lib/api';
import { cn } from '@/lib/utils';
import { LoadingState } from '@/components/feedback';

type Matrix = Schema<'RoleMatrixResponse'>;

// What each staff role may see and do, read from the access policy the API enforces.
export function RolesScreen() {
  const t = useTranslations('rolesScreen');
  const tf = useTranslations('forms');
  const matrix = useQuery({
    queryKey: ['role-matrix'],
    queryFn: () => request<Matrix>('GET', '/admin/roles'),
  });

  if (matrix.isPending) return <LoadingState />;
  if (matrix.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isApiError(matrix.error) ? matrix.error.message : tf('failed')}
      </p>
    );
  }

  const { permissions, roles } = matrix.data;
  const groups = [...new Set(permissions.map((p) => p.split(':')[0]!))];
  // Policy keys come from the API, so they are looked up by name; an unknown one shows as it is.
  const dynamic = t as unknown as ((key: string) => string) & { has: (key: string) => boolean };
  const label = (scope: string, key: string) =>
    dynamic.has(`${scope}.${key}`) ? dynamic(`${scope}.${key}`) : key;

  return (
    <div className="grid gap-4">
      <p className="max-w-3xl text-sm text-muted-foreground">{t('note')}</p>
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <p className="font-medium">
          {t('easy')}: {label('roles', 'CONTENT_MANAGER')}
        </p>
        <p className="text-sm text-muted-foreground">{t('easyNote')}</p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-left">
              <th className="px-3 py-2 font-medium">{t('group')}</th>
              {roles.map(({ role }) => (
                <th
                  key={role}
                  className={cn(
                    'px-3 py-2 text-center font-medium',
                    role === 'CONTENT_MANAGER' && 'bg-primary/10',
                  )}
                >
                  {label('roles', role)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <GroupRows
                key={group}
                title={label('groups', group)}
                rows={permissions.filter((p) => p.startsWith(`${group}:`))}
                roles={roles}
                action={(permission) => label('actions', permission.split(':')[1]!)}
                allowed={t('yes')}
                denied={t('no')}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GroupRows({
  title,
  rows,
  roles,
  action,
  allowed,
  denied,
}: {
  title: string;
  rows: string[];
  roles: Matrix['roles'];
  action: (permission: string) => string;
  allowed: string;
  denied: string;
}) {
  return (
    <>
      <tr className="border-b border-border bg-muted/30">
        <th colSpan={roles.length + 1} className="px-3 py-1.5 text-left text-xs font-semibold">
          {title}
        </th>
      </tr>
      {rows.map((permission) => (
        <tr key={permission} className="border-b border-border last:border-0">
          <td className="px-3 py-1.5 pl-6">{action(permission)}</td>
          {roles.map(({ role, permissions }) => {
            const yes = permissions.includes(permission);
            return (
              <td
                key={role}
                className={cn(
                  'px-3 py-1.5 text-center',
                  role === 'CONTENT_MANAGER' && 'bg-primary/5',
                )}
              >
                <span className="sr-only">{yes ? allowed : denied}</span>
                {yes ? (
                  <Icon name="check" size={16} className="inline text-primary" aria-hidden="true" />
                ) : (
                  <span className="text-muted-foreground/50" aria-hidden="true">
                    —
                  </span>
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
