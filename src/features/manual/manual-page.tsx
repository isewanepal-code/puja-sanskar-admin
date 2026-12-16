import Link from '@/components/ui/link';
import { getLocale, getTranslations } from 'next-intl/server';

import manualEn from './manual.json';
import manualNe from './manual.ne.json';
import { pageReference } from './page-reference';
import { PrintButton } from './print-button';

type Chapter = {
  id: string;
  title: string;
  nepali?: string;
  where?: string;
  intro?: string;
  steps?: string[];
  terms?: string[][];
  fields?: string[][];
  columns?: string[][];
  tips?: string[];
  // A worked example: steps, each with a direct link to its page.
  example?: Array<{
    title: string;
    go: string;
    goLabel: string;
    intro?: string;
    head: string[];
    rows: string[][];
    result?: string;
  }>;
};

const th = 'border-b border-border px-3 py-2 text-left text-xs font-semibold text-muted-foreground';
const td = 'border-b border-border/60 px-3 py-2 align-top text-sm';

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full">
        <thead className="bg-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            // Rows may start alike (several lines of one bill).
            <tr key={index}>
              {head.map((h, i) => (
                <td key={h} className={i === 0 ? `${td} font-medium` : td}>
                  {row[i] ?? ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The shop's manual: every page, box and column in plain words, in the order the work is done.
// Kept in manual.json, the same file the shareable copy is made from.
export async function ManualPage() {
  const locale = await getLocale();
  const manual = locale === 'ne' ? manualNe : manualEn;
  const groups = pageReference(locale);
  const t = await getTranslations('manual');
  const chapters = manual.chapters as Chapter[];
  return (
    <div className="grid max-w-5xl gap-8 print:max-w-none">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{manual.title}</h1>
          <p className="text-sm text-muted-foreground">{manual.subtitle}</p>
          <p className="text-xs text-muted-foreground">{t('updated', { date: manual.updated })}</p>
        </div>
        <PrintButton />
      </header>

      <nav
        aria-label={t('contents')}
        className="rounded-xl border border-border bg-card p-4 print:hidden"
      >
        <p className="mb-2 text-sm font-semibold">{t('contents')}</p>
        <ol className="grid gap-1 text-sm sm:grid-cols-2">
          {chapters.map((c) => (
            <li key={c.id}>
              <a href={`#${c.id}`} className="text-primary hover:underline">
                {c.title}
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-4 mb-2 text-sm font-semibold">{t('everyPage')}</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {groups.map((group) => (
            <li key={group.key}>
              <a href={`#pages-${group.key}`} className="text-primary hover:underline">
                {group.name}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {chapters.map((c) => (
        <section
          key={c.id}
          id={c.id}
          className="grid scroll-mt-6 break-inside-avoid gap-3 rounded-xl border border-border bg-card p-5"
        >
          <div>
            <h2 className="font-heading text-lg font-semibold">{c.title}</h2>
            {c.nepali ? <p className="text-sm text-muted-foreground">{c.nepali}</p> : null}
            {c.where ? (
              <p className="mt-1 text-xs">
                <span className="font-semibold">{t('where')} </span>
                {c.where}
              </p>
            ) : null}
          </div>
          {c.intro ? <p className="text-sm">{c.intro}</p> : null}
          {c.terms ? <Table head={[t('word'), t('means')]} rows={c.terms} /> : null}
          {c.fields ? (
            <>
              <h3 className="text-sm font-semibold">{t('boxes')}</h3>
              <Table head={[t('box'), t('example'), t('happens')]} rows={c.fields} />
            </>
          ) : null}
          {c.columns ? (
            <>
              <h3 className="text-sm font-semibold">{t('whatYouSee')}</h3>
              <Table head={[t('column'), t('means')]} rows={c.columns} />
            </>
          ) : null}
          {c.steps ? (
            <>
              <h3 className="text-sm font-semibold">{t('steps')}</h3>
              <ol className="ml-5 list-decimal space-y-1 text-sm">
                {c.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </>
          ) : null}
          {c.example ? (
            <ol className="grid gap-4">
              {c.example.map((step) => (
                <li key={step.title} className="grid gap-2 rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{step.title}</h3>
                    {/* Straight to the page, no detour. */}
                    <Link
                      href={step.go}
                      className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 print:hidden"
                    >
                      {t('goThere', { label: step.goLabel })}
                    </Link>
                  </div>
                  {step.intro ? <p className="text-sm">{step.intro}</p> : null}
                  <Table head={step.head} rows={step.rows} />
                  {step.result ? (
                    <p className="rounded-md bg-success/10 px-3 py-2 text-sm">
                      <span className="font-semibold">{t('youSee')} </span>
                      {step.result}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : null}
          {c.tips ? (
            <ul className="grid gap-1 rounded-lg bg-muted/50 p-3 text-xs">
              {c.tips.map((tip) => (
                <li key={tip}>💡 {tip}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}

      <div>
        <h2 className="font-heading text-xl font-semibold">{t('everyPage')}</h2>
        <p className="text-sm text-muted-foreground">{t('everyPageNote')}</p>
      </div>
      {groups.map((group) => (
        <section key={group.key} id={`pages-${group.key}`} className="grid scroll-mt-6 gap-3">
          <h2 className="font-heading text-lg font-semibold">{group.name}</h2>
          {group.pages.map((page) => (
            <article
              key={page.key}
              className="grid gap-2 rounded-xl border border-border bg-card p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-base font-semibold">{page.name}</h3>
                <Link
                  href={page.href}
                  className="text-xs text-primary hover:underline print:hidden"
                >
                  {t('goThere', { label: page.name })}
                </Link>
              </div>
              <p className="text-sm">{page.purpose}</p>
              <ul className="ml-5 list-disc space-y-1 text-sm">
                {page.does.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {page.tables.map((table) => (
                <div key={table.key} className="grid gap-1">
                  {table.title ? <h4 className="text-sm font-semibold">{table.title}</h4> : null}
                  <Table head={[t('boxOrColumn'), t('means')]} rows={table.rows} />
                </div>
              ))}
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}
