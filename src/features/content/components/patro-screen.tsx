'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useAllowed } from '@/lib/access';
import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { isApiError, request, type Schema } from '@/lib/api';

import { parsePatroMonth, patroMonthName } from '../patro-file';
import { LoadingState } from '@/components/feedback';

type Day = Schema<'CalendarDayResponse'>;
type Match = Schema<'FestivalMatchResponse'>;

const FIELD = 'rounded-md border border-border bg-background px-3 py-2 text-sm';

// The Nepali year about now, to open on: the new year starts in mid April.
const bsYearNow = (now = new Date()) =>
  now.getFullYear() +
  (now.getMonth() > 3 || (now.getMonth() === 3 && now.getDate() >= 14) ? 57 : 56);
// Nepali month about now: each starts around the middle of an English one.
const bsMonthNow = (now = new Date()) =>
  ((now.getMonth() + (now.getDate() >= 16 ? 9 : 8)) % 12) + 1;

export function PatroScreen() {
  const allowed = useAllowed();
  const t = useTranslations('patro');
  const toast = useToast();
  const queries = useQueryClient();
  const [year, setYear] = useState(bsYearNow);
  const [month, setMonth] = useState(bsMonthNow);
  const [editing, setEditing] = useState<Day | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const key = `${year}-${String(month).padStart(2, '0')}`;
  const days = useQuery({
    queryKey: ['patro', key],
    queryFn: () => request<Day[]>('GET', '/admin/calendar', { query: { month: key } }),
  });
  const failed = (error: unknown) => toast.error(isApiError(error) ? error.message : t('failed'));

  const importFiles = useMutation({
    mutationFn: async (files: File[]) => {
      const months = await Promise.all(files.map(async (f) => parsePatroMonth(await f.text())));
      if (months.some((m) => !m)) throw new Error('unreadable');
      for (const body of months) await request('POST', '/admin/calendar/import', { body: body! });
      return months.length;
    },
    onSuccess: (count) => {
      toast.success(t('imported', { count }));
      void queries.invalidateQueries({ queryKey: ['patro'] });
    },
    onError: (error) => (isApiError(error) ? failed(error) : toast.error(t('unreadable'))),
  });
  const matchFestivals = useMutation({
    mutationFn: () => request<Match>('POST', '/admin/calendar/match-festivals', { body: { year } }),
    onSuccess: setMatch,
    onError: failed,
  });
  const save = useMutation({
    mutationFn: ({
      date,
      tithi,
      events,
      isHoliday,
    }: Omit<Day, 'bsDate' | 'events'> & { events: string }) =>
      request('PATCH', `/admin/calendar/${date}`, { body: { tithi, events, isHoliday } }),
    onSuccess: () => {
      toast.success(t('saved'));
      setEditing(null);
      void queries.invalidateQueries({ queryKey: ['patro'] });
    },
    onError: failed,
  });

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t('help')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          {t('year')}
          <input
            className={FIELD}
            type="number"
            min={2000}
            max={2099}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
        </label>
        <label className="grid gap-1 text-sm">
          {t('month')}
          <select
            className={FIELD}
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {patroMonthName(i + 1)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          {t('import')}
          <input
            className={FIELD}
            type="file"
            accept=".json,application/json"
            multiple
            disabled={importFiles.isPending}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = '';
              if (files.length) importFiles.mutate(files);
            }}
          />
        </label>
        {allowed('POST', '/admin/calendar/match-festivals') ? (
          <Button onClick={() => matchFestivals.mutate()} disabled={matchFestivals.isPending}>
            {t('match')}
          </Button>
        ) : null}
      </div>
      {match ? (
        <div className="rounded-md border border-border p-3 text-sm">
          <p>{t('matched', { count: match.matched.length })}</p>
          {match.matched.map((m) => (
            <div key={`${m.nameNe}-${m.startsOn}`}>
              {m.nameNe}: {m.startsOn} – {m.endsOn}
            </div>
          ))}
          {match.unmatched.length ? (
            <p className="text-muted-foreground">
              {t('unmatched')}: {match.unmatched.join(', ')}
            </p>
          ) : null}
        </div>
      ) : null}
      {days.data?.length ? (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                {(['day', 'date', 'tithi', 'events'] as const).map((column) => (
                  <th key={column} className="px-3 py-2">
                    {t(column)}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {days.data.map((day) => (
                <tr key={day.date} className="border-t border-border">
                  <td
                    className={`px-3 py-2 font-semibold ${day.isHoliday ? 'text-destructive' : ''}`}
                  >
                    {Number(day.bsDate.slice(8))}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{day.date}</td>
                  <td className="px-3 py-2">{day.tithi}</td>
                  <td className="px-3 py-2">{day.events.join(', ')}</td>
                  <td className="px-3 py-2 text-right">
                    {allowed('PATCH', '/admin/calendar/_') ? (
                      <Button variant="secondary" size="sm" onClick={() => setEditing(day)}>
                        {t('edit')}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {days.isLoading ? (
            <LoadingState />
          ) : (
            <p className="text-sm text-muted-foreground">{t('empty')}</p>
          )}
        </>
      )}
      <Modal
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing ? `${editing.bsDate} · ${editing.date}` : ''}
      >
        {editing ? (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              save.mutate({
                date: editing.date,
                tithi: String(form.get('tithi')),
                events: String(form.get('events')),
                isHoliday: form.get('isHoliday') === 'on',
              });
            }}
          >
            <label className="grid gap-1 text-sm">
              {t('tithi')}
              <input
                className={FIELD}
                name="tithi"
                maxLength={60}
                defaultValue={editing.tithi ?? ''}
              />
            </label>
            <label className="grid gap-1 text-sm">
              {t('events')}
              <textarea
                className={FIELD}
                name="events"
                maxLength={500}
                rows={3}
                defaultValue={editing.events.join(', ')}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isHoliday" defaultChecked={editing.isHoliday} />
              {t('holiday')}
            </label>
            <Button type="submit" disabled={save.isPending}>
              {t('save')}
            </Button>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
