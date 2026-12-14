'use client';

import { Popover } from '@base-ui/react/popover';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Icon } from '@/components/icons';
import { LoadingState } from '@/components/feedback';
import { useToast } from '@/components/overlays';
import { useRouter } from '@/i18n/navigation';
import { isApiError, request, type Schema } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

import { noticeLink, type Notice, type NoticeType } from '../lib/links';

type NoticeList = Schema<'AdminNoticeListResponse'>;
type Pref = Schema<'AdminNoticePrefResponse'>;

const KEY = ['notifications'] as const;

// The facts a notice's sentence is made from, as text.
const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));

function Switch({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors',
        on ? 'bg-primary' : 'bg-muted-foreground/30',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform',
          on && 'translate-x-5',
        )}
      />
    </button>
  );
}

// The bell in the header: what happened that staff should hear about (an order, a sign-up, a
// message), newest first. A notice opens the thing it is about; each kind can be switched off.
export function NotificationBell() {
  const t = useTranslations('notifications');
  const tf = useTranslations('forms');
  const locale = useLocale() as 'en' | 'ne';
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);

  const list = useQuery({
    queryKey: KEY,
    queryFn: () => request<NoticeList>('GET', '/admin/notifications'),
    // New ones show on the bell without opening it; a light call, repeated every half minute.
    refetchInterval: 30_000,
  });
  const prefs = useQuery({
    queryKey: [...KEY, 'preferences'],
    queryFn: () => request<Pref[]>('GET', '/admin/notifications/preferences'),
    enabled: open && settings,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const fail = (error: unknown) => toast.error(isApiError(error) ? error.message : tf('failed'));
  const read = useMutation({
    mutationFn: (id: string) => request('POST', `/admin/notifications/${id}/read`),
    onSuccess: refresh,
    onError: fail,
  });
  const readAll = useMutation({
    mutationFn: () => request('POST', '/admin/notifications/read-all'),
    onSuccess: refresh,
    onError: fail,
  });
  const save = useMutation({
    mutationFn: (muted: NoticeType[]) =>
      request<Pref[]>('PUT', '/admin/notifications/preferences', { body: { mutedTypes: muted } }),
    onSuccess: refresh,
    onError: fail,
  });

  const unread = list.data?.unread ?? 0;
  const items = list.data?.items ?? [];

  const go = (notice: Notice) => {
    if (!notice.read) read.mutate(notice.id);
    setOpen(false);
    router.push(noticeLink(notice));
  };
  const toggle = (type: NoticeType) => {
    const now = prefs.data ?? [];
    const muted = now
      .filter((pref) => (pref.type === type ? pref.enabled : !pref.enabled))
      .map((pref) => pref.type);
    save.mutate(muted, { onSuccess: () => void prefs.refetch() });
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSettings(false);
      }}
    >
      <Popover.Trigger
        aria-label={unread > 0 ? t('buttonUnread', { count: unread }) : t('button')}
        title={t('button')}
        className="relative grid size-9 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <Icon name="bell" size={18} aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[0.65rem] leading-4.5 font-semibold text-primary-foreground">
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="end" className="z-[60]">
          <Popover.Popup className="w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-lg bg-card shadow-lg ring-1 ring-border outline-none">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">{settings ? t('settings') : t('title')}</h2>
              <div className="flex items-center gap-1">
                {!settings && unread > 0 ? (
                  <button
                    type="button"
                    onClick={() => readAll.mutate()}
                    className="rounded px-2 py-1 text-xs font-medium text-primary hover:bg-muted"
                  >
                    {t('readAll')}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSettings((now) => !now)}
                  className="rounded px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {settings ? t('back') : t('settings')}
                </button>
              </div>
            </div>

            {settings ? (
              <div className="max-h-[60vh] overflow-y-auto">
                <p className="px-4 pt-3 text-xs text-muted-foreground">{t('settingsNote')}</p>
                {prefs.isPending ? (
                  <LoadingState compact />
                ) : (
                  <ul className="grid divide-y divide-border">
                    {(prefs.data ?? []).map((pref) => (
                      <li
                        key={pref.type}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <span className="text-sm">{t(`kinds.${pref.type}`)}</span>
                        <Switch
                          on={pref.enabled}
                          label={t(`kinds.${pref.type}`)}
                          onToggle={() => toggle(pref.type)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : list.isPending ? (
              <LoadingState compact />
            ) : items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t('empty')}</p>
            ) : (
              <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
                {items.map((notice) => (
                  <li key={notice.id}>
                    <button
                      type="button"
                      onClick={() => go(notice)}
                      className={cn(
                        'flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted',
                        !notice.read && 'bg-primary/5',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-1.5 size-2 shrink-0 rounded-full',
                          notice.read ? 'bg-transparent' : 'bg-primary',
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm leading-snug font-medium">
                          {t(`sentence.${notice.type}`, {
                            number: text(notice.params.number),
                            name: text(notice.params.name ?? notice.params.author),
                            total: text(notice.params.total),
                            phone: text(notice.params.phone),
                            rating: text(notice.params.rating),
                            question: text(notice.params.question),
                          })}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {formatDateTime(notice.createdAt, locale)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
