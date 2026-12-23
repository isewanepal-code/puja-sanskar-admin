import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { navigationFor } from '@/config/navigation';
import { can } from '@/config/permissions';
import {
  BranchSwitcher,
  getAccessMap,
  getAdminLanguage,
  getHiddenMenus,
  getMe,
  HeaderBar,
  PageGuard,
  PanelShell,
  Sidebar,
  SIDEBAR_COOKIE,
  TestModeSwitch,
  TwoStepRequired,
} from '@/features/staff';
import { AccessProvider } from '@/lib/access';
import { BRANCH_COOKIE, TEST_MODE_COOKIE } from '@/lib/session';
import { resolveLocale } from '@/i18n/server';
import { isApiError } from '@/lib/api';
import { serverEnv } from '@/lib/env/server';
import { routes } from '@/lib/routes';

export default async function PanelLayout({ children, params }: LayoutProps<'/[locale]'>) {
  await resolveLocale(params);

  // The language is asked for together with who is signed in, not after it.
  const [me, defaultLanguage, hiddenMenus, accessMap] = await Promise.all([
    getMe(),
    getAdminLanguage(),
    getHiddenMenus(),
    getAccessMap(),
  ]).catch((error: unknown) => {
    // A session the API no longer accepts goes back to sign-in.
    if (isApiError(error) && error.status === 401) redirect(routes.login());
    throw error;
  });

  const jar = await cookies();
  const collapsed = jar.get(SIDEBAR_COOKIE)?.value === 'collapsed';
  const branch = jar.get(BRANCH_COOKIE)?.value ?? '';
  const testMode = serverEnv.TEST_MODE_ALWAYS || jar.get(TEST_MODE_COOKIE)?.value === 'on';

  return (
    <PanelShell initialCollapsed={collapsed}>
      <Sidebar
        groups={navigationFor(me.permissions, hiddenMenus)}
        extras={
          <>
            <BranchSwitcher current={branch} />
            <TestModeSwitch initialOn={testMode} locked={serverEnv.TEST_MODE_ALWAYS} />
          </>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <HeaderBar
          staff={me}
          branch={branch}
          canEditWebsite={can(me.permissions, 'site-texts:edit')}
          testMode={testMode}
          testModeLocked={serverEnv.TEST_MODE_ALWAYS}
          defaultLanguage={defaultLanguage}
          languagePicked={jar.has('NEXT_LOCALE')}
        />
        <main className="min-w-0 flex-1 p-4 md:p-8">
          <AccessProvider routes={accessMap} permissions={me.permissions}>
            {me.mustSetUpTwoStep ? (
              <TwoStepRequired />
            ) : (
              <PageGuard permissions={me.permissions}>{children}</PageGuard>
            )}
          </AccessProvider>
        </main>
      </div>
    </PanelShell>
  );
}
