'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import type { Column, GroupBy } from '@/components/ui/data-table';
import { groupRows } from '@/components/ui/data-table-rows';
import { siteConfig } from '@/config/site';
import { isApiError } from '@/lib/api';
import { formatDate } from '@/lib/format';

export type Sheet<T> = {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  // Rows under a heading each, as on screen: the heading often carries the name.
  groupBy?: GroupBy<T>;
  // Totals above the table.
  summary?: ReactNode;
  // More rows exist than one sheet takes.
  cut?: boolean;
};

type PrintButtonProps<T> = {
  title: string;
  // The days or filters the figures are for.
  subtitle?: string;
  load: () => Promise<Sheet<T>>;
};

// The whole list (not just the page on screen) on a clean sheet, sent to the printer;
// the browser's print window also saves it as a PDF, with Nepali text shaped correctly.
export function PrintButton<T>({ title, subtitle, load }: PrintButtonProps<T>) {
  const t = useTranslations('print');
  const tf = useTranslations('forms');
  const toast = useToast();
  const [sheet, setSheet] = useState<Sheet<T> | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const collect = useMutation({
    mutationFn: load,
    onSuccess: setSheet,
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  useEffect(() => {
    if (!sheet) return;
    let gone = false;
    const clear = () => setSheet(null);
    window.addEventListener('afterprint', clear);
    // Pictures in the rows are waited for, or they print as empty boxes.
    const pictures = [...(paper.current?.querySelectorAll('img') ?? [])].map((img) => {
      img.loading = 'eager';
      return img.decode().catch(() => undefined);
    });
    void Promise.all(pictures).then(() => {
      if (!gone) window.print();
    });
    return () => {
      gone = true;
      window.removeEventListener('afterprint', clear);
    };
  }, [sheet]);

  return (
    <>
      <Button
        variant="secondary"
        icon="printer"
        disabled={collect.isPending}
        onClick={() => collect.mutate()}
      >
        {collect.isPending ? t('preparing') : t('button')}
      </Button>
      {sheet
        ? createPortal(
            <div ref={paper} className="print-sheet">
              <h1>{siteConfig.name.replace(' Admin', '')}</h1>
              <h2>{title}</h2>
              <p>
                {subtitle ? `${subtitle} · ` : ''}
                {t('printed', { date: formatDate(new Date().toISOString(), 'en') })} ·{' '}
                {t('rows', { count: sheet.rows.length })}
                {sheet.cut ? ` · ${t('cut')}` : ''}
              </p>
              {sheet.summary}
              <table>
                <thead>
                  <tr>
                    {sheet.columns.map((column) => (
                      <th key={column.key} data-align={column.align}>
                        {column.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groupRows(sheet.rows, sheet.groupBy).map((row, at, all) => {
                    const heading = sheet.groupBy?.of(row);
                    const before = at > 0 ? sheet.groupBy?.of(all[at - 1]!) : undefined;
                    return (
                      <Fragment key={sheet.rowKey(row)}>
                        {sheet.groupBy && heading !== before ? (
                          <tr>
                            <th colSpan={sheet.columns.length}>{sheet.groupBy.label(heading!)}</th>
                          </tr>
                        ) : null}
                        <tr>
                          {sheet.columns.map((column) => (
                            <td key={column.key} data-align={column.align}>
                              {column.cell(row)}
                            </td>
                          ))}
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
