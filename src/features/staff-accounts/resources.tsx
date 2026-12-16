import { branchChoices } from '@/features/branches';
import type { Resource } from '@/components/resource';
import { Badge } from '@/components/ui/badge';
import type { Schema } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

type User = Schema<'UserResponse'>;
type Name = (key: string) => string;

export type RoleChoice = { key: string; label: string; grantable: boolean };

// The lowest the shop may set; the length in force is a system rule the API enforces.
const PASSWORD = { regex: /^.{8,128}$/, message: 'At least 8 characters' };

// Staff accounts; they are switched off, never deleted, so their history keeps a name.
export function usersResource(name: Name, roles: RoleChoice[]): Resource<User> {
  const labelOf = (key: string) => roles.find((role) => role.key === key)?.label ?? key;
  // Only what the signed-in person may hand out; the API refuses the rest.
  const roleChoices = roles
    .filter((role) => role.grantable)
    .map((role) => ({ value: role.key, label: role.label }));
  return {
    key: 'users',
    path: '/admin/users',
    list: 'paged',
    rowId: (row) => row.id,
    rowLabel: (row) => row.fullName,
    initialSort: { key: 'fullName', direction: 'asc' },
    canDelete: false,
    // Who can get into the shop's books changes here, so it is read back before it is saved.
    confirm: (values, row) => {
      const chosen = (values.roles as string[]).map(labelOf).join(', ');
      const lines = [
        `${name('fields.fullName')}: ${String(values.fullName)}`,
        `${name('fields.email')}: ${String(values.email)}`,
        `${name('fields.roles')}: ${chosen}`,
        row ? `${name('fields.status')}: ${name(`statuses.${String(values.status)}`)}` : '',
        row ? name('confirm.editNote') : name('confirm.addNote'),
      ];
      return {
        title: name(row ? 'confirm.editTitle' : 'confirm.addTitle'),
        description: lines.filter(Boolean).join('\n'),
      };
    },
    columns: [
      {
        key: 'fullName',
        cell: (row) => (
          <>
            <div className="font-medium">{row.fullName}</div>
            <div className="text-xs text-muted-foreground">{row.email}</div>
          </>
        ),
        sortValue: (row) => row.fullName,
      },
      {
        key: 'roles',
        cell: (row) => (
          <div className="flex flex-wrap gap-1">
            {row.roles.map((role) => (
              <Badge key={role} tone="info">
                {labelOf(role)}
              </Badge>
            ))}
          </div>
        ),
        sortValue: (row) => row.roles.join(','),
      },
      {
        key: 'lastLoginAt',
        cell: (row) => (row.lastLoginAt ? formatDateTime(row.lastLoginAt, 'en') : '—'),
        sortValue: (row) => row.lastLoginAt,
      },
      {
        key: 'status',
        cell: (row) => (
          <Badge tone={row.status === 'ACTIVE' ? 'success' : 'neutral'}>
            {name(`statuses.${row.status}`)}
          </Badge>
        ),
        sortValue: (row) => row.status,
      },
    ],
    fields: [
      { name: 'fullName', kind: 'text', required: true, max: 120 },
      { name: 'email', kind: 'text', required: true, max: 254 },
      { name: 'password', kind: 'password', required: true, createOnly: true, pattern: PASSWORD },
      {
        name: 'status',
        kind: 'select',
        required: true,
        editOnly: true,
        options: (['ACTIVE', 'DISABLED'] as const).map((status) => ({
          value: status,
          label: name(`statuses.${status}`),
        })),
      },
      { name: 'roles', kind: 'multiselect', required: true, options: roleChoices },
      { name: 'branchIds', kind: 'multiselect', createOnly: true, optionsFrom: branchChoices },
    ],
  };
}

// A new password set by an administrator; it ends the person's sessions.
export const resetPasswordResource = (user: User, name: Name): Resource<never> => ({
  key: 'users',
  path: `/admin/users/${user.id}/password`,
  list: 'all',
  rowId: () => '',
  rowLabel: () => user.fullName,
  columns: [],
  confirm: () => ({
    title: name('confirm.passwordTitle'),
    description: `${user.fullName} (${user.email})\n${name('confirm.passwordNote')}`,
  }),
  fields: [{ name: 'password', kind: 'password', required: true, pattern: PASSWORD }],
});
