import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';

import { Icon } from '@/components/icons';
import { sessionApi } from '@/lib/api/server';
import { BRANCH_COOKIE } from '@/lib/session/cookies';

// For pages that save into one branch: says so before the form is filled, not after.
export async function BranchNotice() {
  if ((await cookies()).get(BRANCH_COOKIE)?.value) return null;
  const api = await sessionApi();
  const { data } = await api.GET('/api/v1/admin/branches/mine');
  const branches = (data as { data?: unknown[] } | undefined)?.data ?? [];
  // Someone who works at one branch has it chosen for them.
  if (branches.length < 2) return null;
  const t = await getTranslations('panel');
  return (
    <p
      role="alert"
      className="bg-warning-soft flex items-center gap-2 rounded-md border border-warning p-3 text-sm"
    >
      <Icon name="store" size={16} />
      {t('chooseBranch')}
    </p>
  );
}
