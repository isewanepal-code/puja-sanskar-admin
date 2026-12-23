'use client';

import { Menu } from '@base-ui/react/menu';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Icon } from '@/components/icons';
import { NotesButton } from '@/features/notes';
import { NotificationBell } from '@/features/notifications';
import { routes } from '@/lib/routes';

import { BranchSwitcher } from './branch-switcher';
import { EditWebsiteButton } from './edit-website-button';
import { GlobalSearch } from './global-search';
import { LanguageSwitch } from './language-switch';
import { ChangePasswordModal } from './change-password-modal';
import { TwoStepModal } from './two-step-modal';
import { ConfirmDialog, useToast } from '@/components/overlays';
import { isApiError, request } from '@/lib/api';
import { usePanel } from './panel-shell';
import { TestModeBanner, TestModeSwitch } from './test-mode-switch';

type HeaderBarProps = {
  staff: {
    fullName: string;
    email: string;
    roles: string[];
    roleNames: string[];
    mayChangePassword: boolean;
    permissions: string[];
  };
  // The branch code chosen, or empty for every branch.
  branch: string;
  // May change the website's wording from the website itself.
  canEditWebsite?: boolean;
  // Test mode was switched on (cookie); the API still decides whether this server allows it.
  testMode?: boolean;
  // The server is always in test mode (staging): no switch, only a badge.
  testModeLocked?: boolean;
  // The language for staff who have not picked one (the shop's setting).
  defaultLanguage?: 'en' | 'ne';
  languagePicked?: boolean;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

const item =
  'flex w-full cursor-default items-center gap-2 rounded px-2.5 py-2 text-sm outline-none data-[highlighted]:bg-muted';

// Who is signed in, with their password and sign-out, on every page.
export function HeaderBar({
  staff,
  branch,
  canEditWebsite = false,
  testMode = false,
  testModeLocked = false,
  defaultLanguage = 'en',
  languagePicked = true,
}: HeaderBarProps) {
  const t = useTranslations('panel');
  const router = useRouter();
  const [changing, setChanging] = useState(false);
  const [twoStep, setTwoStep] = useState(false);
  const [leavingAll, setLeavingAll] = useState(false);
  const toast = useToast();
  const panel = usePanel();

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace(routes.login());
    router.refresh();
  }

  async function signOutEverywhere() {
    try {
      await request('POST', '/auth/logout-all');
    } catch (error) {
      toast.error(isApiError(error) ? error.message : t('signOutAllFailed'));
      return;
    }
    await signOut();
  }

  // The shop's own roles come by name; the system's are translated.
  const roleNames = useTranslations('rolesScreen.roles') as unknown as ((key: string) => string) & {
    has: (key: string) => boolean;
  };
  const roleLine = [
    ...staff.roles.filter((role) => roleNames.has(role)).map((role) => roleNames(role)),
    ...staff.roleNames,
  ].join(', ');

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-card px-2 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_4px_12px_-4px_rgb(0_0_0/0.08)] sm:px-4 md:px-6 print:hidden">
        <button
          type="button"
          onClick={panel.toggle}
          aria-label={panel.collapsed ? t('showMenu') : t('hideMenu')}
          title={panel.collapsed ? t('showMenu') : t('hideMenu')}
          className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Icon name="sidebar" size={18} />
        </button>
        <div className="mr-auto ml-1 min-w-9 overflow-hidden sm:ml-3">
          <GlobalSearch permissions={staff.permissions} />
        </div>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2 md:gap-3">
          <LanguageSwitch defaultLanguage={defaultLanguage} picked={languagePicked} />
          <div className="hidden xl:block">
            <TestModeSwitch initialOn={testMode} locked={testModeLocked} />
          </div>
          {canEditWebsite ? <EditWebsiteButton /> : null}
          {staff.permissions.includes('notifications:use') ? <NotificationBell /> : null}
          <NotesButton />
          <button
            type="button"
            onClick={() => window.print()}
            aria-label={t('printPage')}
            title={t('printPage')}
            className="hidden size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground lg:grid"
          >
            <Icon name="printer" size={18} />
          </button>
          <div className="hidden xl:block">
            <BranchSwitcher current={branch} />
          </div>
          <Menu.Root>
            <Menu.Trigger className="flex items-center gap-2.5 rounded-md py-1 pr-2 pl-1 text-sm hover:bg-muted">
              <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {initials(staff.fullName)}
              </span>
              <span className="hidden text-left 2xl:block">
                <span className="block leading-tight font-medium">{staff.fullName}</span>
                <span className="block text-xs leading-tight text-muted-foreground">
                  {roleLine}
                </span>
              </span>
              <Icon name="down" size={14} className="text-muted-foreground" />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner sideOffset={6} align="end" className="z-50">
                <Menu.Popup className="min-w-56 rounded-md bg-card p-1 shadow-lg ring-1 ring-border">
                  <div className="px-2.5 py-2 text-xs text-muted-foreground">{staff.email}</div>
                  {staff.mayChangePassword ? (
                    <Menu.Item className={item} onClick={() => setChanging(true)}>
                      <Icon name="lock" size={16} />
                      {t('changePassword')}
                    </Menu.Item>
                  ) : null}
                  <Menu.Item className={item} onClick={() => setTwoStep(true)}>
                    <Icon name="lock" size={16} />
                    {t('twoStep')}
                  </Menu.Item>
                  <Menu.Item className={item} onClick={signOut}>
                    <Icon name="logout" size={16} />
                    {t('signOut')}
                  </Menu.Item>
                  <Menu.Item className={item} onClick={() => setLeavingAll(true)}>
                    <Icon name="logout" size={16} />
                    {t('signOutAll')}
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
        <ChangePasswordModal open={changing} onOpenChange={setChanging} />
        <TwoStepModal open={twoStep} onOpenChange={setTwoStep} />
        <ConfirmDialog
          open={leavingAll}
          onOpenChange={setLeavingAll}
          title={t('signOutAllTitle')}
          description={t('signOutAllNote')}
          confirmLabel={t('signOutAll')}
          danger={false}
          onConfirm={() => void signOutEverywhere()}
        />
      </header>
      <TestModeBanner initialOn={testMode} locked={testModeLocked} />
    </>
  );
}
