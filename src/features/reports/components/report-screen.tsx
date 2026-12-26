'use client';

import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { SearchSelect } from '@/components/controls';
import { useToast } from '@/components/overlays';
import { allPages, PrintButton } from '@/components/print';
import { Button } from '@/components/ui/button';
import { BsDatePicker } from '@/components/ui/bs-date-picker';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { navigation } from '@/config/navigation';
import { usePathname } from '@/i18n/navigation';
import { download, isApiError, request } from '@/lib/api';
import { formatDate } from '@/lib/format';

import { sortRows } from '@/components/ui/data-table-rows';

export type Filter = 'range' | 'fiscalYear' | 'kind' | 'search' | 'by' | 'channel';

export const BREAKDOWNS = [
  'item',
  'category',
  'kit',
  'customer',
  'staff',
  'branch',
  'expense',
  'platform',
] as const;
type Query = Record<string, string | undefined>;
type PageMeta = { page: number; totalPages: number; total: number };

type ReportScreenProps<D, R> = {
  path: string;
  filters: Filter[];
  // Reports that come a page at a time; the rest come whole.
  paged?: boolean;
  // Rows of the report and their key.
  rows: (data: D) => R[];
  rowKey: (row: R) => string;
  // A function when the columns follow what came back.
  columns: Column<R>[] | ((data: D | undefined) => Column<R>[]);
  // Totals or anything else above the table.
  summary?: (data: D) => ReactNode;
  initialSort?: { key: string; direction: 'asc' | 'desc' };
  // Reports without an Excel copy.
  noExport?: boolean;
};

// One report: its filters, a summary, a sortable table and the same report as an Excel file.
export function ReportScreen<D, R>({
  path,
  filters,
  paged = false,
  rows,
  rowKey,
  columns,
  summary,
  initialSort,
  noExport = false,
}: ReportScreenProps<D, R>) {
  const t = useTranslations('reports');
  const tf = useTranslations('forms');
  const toast = useToast();
  const [draft, setDraft] = useState<Query>({ kind: 'DUE', by: 'item' });
  const [query, setQuery] = useState<Query>({ kind: 'DUE', by: 'item' });
  const asked: Query = Object.fromEntries(
    Object.entries(query).filter(
      ([key]) =>
        filters.includes(key as Filter) ||
        ((key === 'from' || key === 'to') && filters.includes('range')) ||
        (key === 'q' && filters.includes('search')),
    ),
  );

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const report = useQuery({
    queryKey: ['reports', path, asked, paged ? { page, pageSize } : 'all'],
    queryFn: () =>
      request<D>('GET', path, { query: { ...asked, ...(paged && { page, limit: pageSize }) } }),
    placeholderData: keepPreviousData,
  });
  const meta = paged ? (report.data as { meta?: PageMeta } | undefined)?.meta : undefined;
  const exportFile = useMutation({
    mutationFn: () => download(`${path}/export`, asked),
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  const pathname = usePathname();
  const panel = useTranslations('panel') as unknown as (key: string) => string;
  const section = navigation
    .flatMap((group) => group.sections)
    .find((s) => s.href.split('?')[0] === pathname);
  const period = [
    asked.fiscalYear,
    asked.from ? `${t('from')} ${formatDate(asked.from, 'en')}` : '',
    asked.to ? `${t('to')} ${formatDate(asked.to, 'en')}` : '',
    asked.q,
    asked.by ? t(`by.${asked.by as (typeof BREAKDOWNS)[number]}`) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const columnsFor = (data: D | undefined) =>
    typeof columns === 'function' ? columns(data) : columns;
  const sheet = async () => {
    const all = paged
      ? await allPages(
          (at, limit) =>
            request<D & { meta?: PageMeta }>('GET', path, {
              query: { ...asked, page: at, limit },
            }),
          (data) => rows(data),
        )
      : await request<D>('GET', path, { query: asked }).then((data) => ({
          first: data,
          rows: rows(data),
          cut: false,
        }));
    return {
      rows: sortRows(all.rows, columnsFor(all.first), initialSort),
      columns: columnsFor(all.first),
      rowKey,
      summary: summary?.(all.first),
      cut: all.cut,
    };
  };

  return (
    <div className="grid grid-cols-1 gap-5">
      <form
        data-print="hide"
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(draft);
          setPage(1);
        }}
      >
        {filters.includes('range') ? (
          <>
            <label className="grid gap-1 text-sm">
              {t('from')}
              <div className="w-56">
                <BsDatePicker
                  value={draft.from ?? ''}
                  onChange={(value) => setDraft({ ...draft, from: value || undefined })}
                />
              </div>
            </label>
            <label className="grid gap-1 text-sm">
              {t('to')}
              <div className="w-56">
                <BsDatePicker
                  value={draft.to ?? ''}
                  onChange={(value) => setDraft({ ...draft, to: value || undefined })}
                />
              </div>
            </label>
          </>
        ) : null}
        {filters.includes('fiscalYear') ? (
          <label className="grid gap-1 text-sm">
            {t('fiscalYear')}
            <Input
              placeholder="2083/84"
              className="w-32"
              value={draft.fiscalYear ?? ''}
              onChange={(e) => setDraft({ ...draft, fiscalYear: e.target.value || undefined })}
            />
          </label>
        ) : null}
        {filters.includes('kind') ? (
          <label className="grid gap-1 text-sm">
            {t('kind')}
            <SearchSelect
              value={draft.kind ?? 'DUE'}
              required
              options={(['DUE', 'REFUND'] as const).map((kind) => ({
                value: kind,
                label: t(`kinds.${kind}`),
              }))}
              className="w-56"
              onChange={(value) => setDraft({ ...draft, kind: String(value) })}
            />
          </label>
        ) : null}
        {filters.includes('by') ? (
          <label className="grid gap-1 text-sm">
            {t('viewBy')}
            <SearchSelect
              value={draft.by ?? 'item'}
              required
              options={BREAKDOWNS.map((by) => ({ value: by, label: t(`by.${by}`) }))}
              className="w-56"
              onChange={(value) => {
                // A new way of looking shows at once.
                setDraft({ ...draft, by: String(value) });
                setQuery({ ...draft, by: String(value) });
                setPage(1);
              }}
            />
          </label>
        ) : null}
        {filters.includes('channel') ? (
          <label className="grid gap-1 text-sm">
            {t('channel')}
            <SearchSelect
              value={draft.channel ?? ''}
              options={(['ONLINE', 'STORE', 'SOCIAL'] as const).map((channel) => ({
                value: channel,
                label: t(`channels.${channel}`),
              }))}
              placeholder={t('allChannels')}
              className="w-56"
              onChange={(value) => setDraft({ ...draft, channel: String(value) || undefined })}
            />
          </label>
        ) : null}
        {filters.includes('search') ? (
          <label className="grid gap-1 text-sm">
            {t('search')}
            <Input
              type="search"
              value={draft.q ?? ''}
              className="w-56"
              placeholder={t('searchItems')}
              onChange={(e) => setDraft({ ...draft, q: e.target.value || undefined })}
            />
          </label>
        ) : null}
        <Button type="submit" variant="secondary">
          {t('show')}
        </Button>
        <div className="ml-auto flex gap-2">
          <PrintButton
            title={section ? panel(`sections.${section.key}`) : ''}
            subtitle={period || undefined}
            load={sheet}
          />
        </div>
        {noExport ? null : (
          <Button
            icon="download"
            disabled={exportFile.isPending}
            onClick={() => exportFile.mutate()}
          >
            {exportFile.isPending ? t('exporting') : t('export')}
          </Button>
        )}
      </form>

      {report.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {isApiError(report.error) ? report.error.message : tf('failed')}
        </p>
      ) : null}
      {report.data && summary ? summary(report.data) : null}
      <DataTable
        rows={report.data ? rows(report.data) : []}
        columns={columnsFor(report.data)}
        rowKey={rowKey}
        loading={report.isPending}
        initialSort={initialSort}
        empty={t('empty')}
      />
      {meta && meta.total > 0 ? (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          pageSize={pageSize}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      ) : null}
    </div>
  );
}

// One figure of a report's totals.
export function Figure({ label, value, tone }: { label: string; value: string; tone?: 'danger' }) {
  return (
    <div className="rounded-lg bg-card px-4 py-3 ring-1 ring-border">
      <div className="text-xs text-muted-foreground uppercase">{label}</div>
      <div
        className={`mt-1 font-heading text-xl font-semibold ${tone === 'danger' ? 'text-destructive' : ''}`}
      >
        {value}
      </div>
    </div>
  );
}
