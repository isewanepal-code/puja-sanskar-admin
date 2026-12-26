'use client';

import { useTranslations } from 'next-intl';

import { usePaymentMethods } from '@/features/payment-methods';

import { RecordCell } from '@/components/display';
import { Badge } from '@/components/ui/badge';
import type { Schema } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';

import { Figure, ReportScreen } from './report-screen';

type SalesBook = Schema<'SalesBookResponse'>;
type SalesRow = Schema<'SalesBookRowResponse'>;
type Vat = Schema<'VatSummaryResponse'>;
type VatMonth = Schema<'VatMonthResponse'>;
type DayBook = Schema<'DayBookResponse'>;
type DayRow = Schema<'DayBookRowResponse'>;
type Receivables = Schema<'ReceivablesResponse'>;
type Receivable = Schema<'ReceivableRowResponse'>;
type Totals = Schema<'SalesTotalsResponse'>;
type SupplierRow = Schema<'SupplierStatementRowResponse'>;
type ItemSales = Schema<'ItemSalesResponse'>;
type ItemSalesRow = Schema<'ItemSalesRowResponse'>;

const money = (amount: string) => formatMoney(amount, 'en');
const amount = <T,>(key: keyof T & string, header: string) => ({
  key,
  header,
  cell: (row: T) => money(String(row[key])),
  sortValue: (row: T) => Number(row[key]),
  align: 'right' as const,
});

function SalesTotals({ totals }: { totals: Totals }) {
  const t = useTranslations('reports.columns');
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
      <Figure label={t('bills')} value={String(totals.bills)} />
      <Figure label={t('grossTotal')} value={money(totals.grossTotal)} />
      <Figure label={t('discountTotal')} value={money(totals.discountTotal)} />
      <Figure label={t('taxableTotal')} value={money(totals.taxableTotal)} />
      <Figure label={t('vatTotal')} value={money(totals.vatTotal)} />
      <Figure label={t('exemptTotal')} value={money(totals.exemptTotal)} />
    </div>
  );
}

// बिक्री खाता: every bill with its VAT split, as the tax office asks for it.
export function SalesBookReport() {
  const t = useTranslations('reports.columns');
  return (
    <ReportScreen<SalesBook, SalesRow>
      path="/admin/reports/sales-book"
      paged
      filters={['range', 'fiscalYear']}
      rows={(data) => data.items}
      rowKey={(row) => row.invoiceId}
      summary={(data) => <SalesTotals totals={data.totals} />}
      initialSort={{ key: 'date', direction: 'desc' }}
      columns={[
        {
          key: 'date',
          header: t('date'),
          cell: (row) => (
            <>
              <div>{row.dateBs}</div>
              <div className="text-xs text-muted-foreground">{formatDate(row.date, 'en')}</div>
            </>
          ),
          sortValue: (row) => row.date,
        },
        {
          key: 'billNumber',
          header: t('bill'),
          cell: (row) => (
            <>
              <span className="font-semibold">{row.billNumber}</span>
              {row.status === 'VOID' ? (
                <Badge tone="danger" className="ml-2">
                  VOID
                </Badge>
              ) : null}
            </>
          ),
          sortValue: (row) => row.billNumber,
        },
        {
          key: 'buyerName',
          header: t('buyer'),
          cell: (row) => (
            <>
              <div>{row.buyerName}</div>
              {row.buyerPan ? (
                <div className="text-xs text-muted-foreground">PAN {row.buyerPan}</div>
              ) : null}
            </>
          ),
          sortValue: (row) => row.buyerName,
        },
        amount<SalesRow>('grossTotal', t('grossTotal')),
        amount<SalesRow>('discountTotal', t('discountTotal')),
        amount<SalesRow>('exemptTotal', t('exemptTotal')),
        amount<SalesRow>('taxableTotal', t('taxableTotal')),
        amount<SalesRow>('vatTotal', t('vatTotal')),
      ]}
    />
  );
}

// VAT per Nepali month of a fiscal year, for the monthly return.
export function VatReport() {
  const t = useTranslations('reports.columns');
  return (
    <ReportScreen<Vat, VatMonth>
      path="/admin/reports/vat-summary"
      filters={['fiscalYear']}
      rows={(data) => data.months}
      rowKey={(row) => String(row.bsMonth)}
      summary={(data) => <SalesTotals totals={data.totals} />}
      initialSort={{ key: 'bsMonth', direction: 'asc' }}
      columns={[
        {
          key: 'bsMonth',
          header: t('month'),
          cell: (row) => (
            <>
              {row.monthNe} <span className="text-muted-foreground">· {row.monthEn}</span>
            </>
          ),
          sortValue: (row) => row.bsMonth,
        },
        {
          key: 'bills',
          header: t('bills'),
          cell: (row) => row.bills,
          sortValue: (row) => row.bills,
          align: 'right',
        },
        amount<VatMonth>('grossTotal', t('grossTotal')),
        amount<VatMonth>('taxableTotal', t('taxableTotal')),
        amount<VatMonth>('exemptTotal', t('exemptTotal')),
        amount<VatMonth>('vatTotal', t('vatTotal')),
      ]}
    />
  );
}

// Money in and out per day and payment method.
export function DayBookReport() {
  const { label: methodLabel } = usePaymentMethods();
  const tc = useTranslations('reports.columns');
  return (
    <ReportScreen<DayBook, DayRow>
      path="/admin/reports/day-book"
      filters={['range', 'fiscalYear']}
      rows={(data) => data.rows}
      rowKey={(row) => `${row.day}-${row.method}`}
      summary={(data) => (
        <div className="grid gap-3 sm:grid-cols-4">
          <Figure label={tc('receipts')} value={money(data.totals.receipts)} />
          <Figure label={tc('refunds')} value={money(data.totals.refunds)} />
          <Figure label={tc('net')} value={money(data.totals.net)} />
          <Figure label={tc('count')} value={String(data.totals.count)} />
        </div>
      )}
      initialSort={{ key: 'day', direction: 'desc' }}
      columns={[
        {
          key: 'day',
          header: tc('date'),
          cell: (row) => formatDate(row.day, 'en'),
          sortValue: (row) => row.day,
        },
        {
          key: 'method',
          header: tc('method'),
          cell: (row) => methodLabel(row.method),
          sortValue: (row) => row.method,
        },
        {
          key: 'count',
          header: tc('count'),
          cell: (row) => row.count,
          sortValue: (row) => row.count,
          align: 'right',
        },
        amount<DayRow>('receipts', tc('receipts')),
        amount<DayRow>('refunds', tc('refunds')),
        amount<DayRow>('net', tc('net')),
      ]}
    />
  );
}

// Who owes the shop, or is owed a refund, oldest first.
export function ReceivablesReport() {
  const tc = useTranslations('reports.columns');
  return (
    <ReportScreen<Receivables, Receivable>
      path="/admin/reports/receivables"
      paged
      filters={['kind']}
      rows={(data) => data.items}
      rowKey={(row) => row.orderId}
      summary={(data) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <Figure label={tc('orders')} value={String(data.totals.orders)} />
          <Figure label={tc('outstanding')} value={money(data.totals.outstanding)} tone="danger" />
        </div>
      )}
      initialSort={{ key: 'ageDays', direction: 'desc' }}
      columns={[
        {
          key: 'orderNumber',
          header: tc('order'),
          cell: (row) => <span className="font-semibold">{row.orderNumber}</span>,
          sortValue: (row) => row.orderNumber,
        },
        {
          key: 'contactName',
          header: tc('buyer'),
          cell: (row) => (
            <>
              <div>{row.contactName ?? '—'}</div>
              <div className="text-xs text-muted-foreground">{row.contactPhone}</div>
            </>
          ),
          sortValue: (row) => row.contactName,
        },
        {
          key: 'ageDays',
          header: tc('age'),
          cell: (row) => tc('days', { days: row.ageDays }),
          sortValue: (row) => row.ageDays,
          align: 'right',
        },
        amount<Receivable>('total', tc('grossTotal')),
        amount<Receivable>('received', tc('receipts')),
        amount<Receivable>('outstanding', tc('outstanding')),
      ]}
    />
  );
}

type PurchaseBook = Schema<'PurchaseBookResponse'>;
type PurchaseRow = PurchaseBook['items'][number];
type Profit = Schema<'ProfitAndLossResponse'>;
type StatementLine = {
  key: string;
  label: string;
  amount: string;
  strong?: boolean;
  indent?: boolean;
};

// खरिद खाता: posted supplier bills with the VAT paid, for the VAT return.
export function PurchaseBookReport() {
  const tc = useTranslations('reports.columns');
  return (
    <ReportScreen<PurchaseBook, PurchaseRow>
      path="/admin/reports/purchase-book"
      paged
      filters={['range', 'fiscalYear']}
      rows={(data) => data.items}
      rowKey={(row) => row.billId}
      summary={(data) => (
        <div className="grid gap-3 sm:grid-cols-4">
          <Figure label={tc('bills')} value={String(data.totals.bills)} />
          <Figure label={tc('taxableTotal')} value={money(data.totals.taxableTotal)} />
          <Figure label={tc('vatPaid')} value={money(data.totals.vatTotal)} />
          <Figure label={tc('grossTotal')} value={money(data.totals.total)} />
        </div>
      )}
      initialSort={{ key: 'date', direction: 'desc' }}
      columns={[
        {
          key: 'date',
          header: tc('date'),
          cell: (row) => formatDate(row.date, 'en'),
          sortValue: (row) => row.date,
        },
        {
          key: 'supplierName',
          header: tc('supplier'),
          cell: (row) => (
            <>
              <div>{row.supplierName}</div>
              <div className="text-xs text-muted-foreground">
                {row.supplierBillNumber}
                {row.supplierPan ? ` · PAN ${row.supplierPan}` : ''}
              </div>
            </>
          ),
          sortValue: (row) => row.supplierName,
        },
        amount<PurchaseRow>('taxableTotal', tc('taxableTotal')),
        amount<PurchaseRow>('exemptTotal', tc('exemptTotal')),
        amount<PurchaseRow>('vatTotal', tc('vatPaid')),
        amount<PurchaseRow>('total', tc('grossTotal')),
      ]}
    />
  );
}

// For each supplier: owed at the start, bought, sent back, paid, and owed at the end.
export function SupplierStatementReport() {
  const tc = useTranslations('reports.columns');
  return (
    <ReportScreen<SupplierRow[], SupplierRow>
      path="/admin/reports/supplier-statement"
      noExport
      filters={['range']}
      rows={(data) => data}
      rowKey={(row) => row.supplierId}
      summary={(data) => (
        <div className="grid gap-3 sm:grid-cols-4">
          <Figure
            label={tc('bought')}
            value={money(String(data.reduce((sum, r) => sum + Number(r.bought), 0)))}
          />
          <Figure
            label={tc('returned')}
            value={money(String(data.reduce((sum, r) => sum + Number(r.returned), 0)))}
          />
          <Figure
            label={tc('paid')}
            value={money(String(data.reduce((sum, r) => sum + Number(r.paid), 0)))}
          />
          <Figure
            label={tc('owedAtEnd')}
            value={money(String(data.reduce((sum, r) => sum + Number(r.closing), 0)))}
          />
        </div>
      )}
      initialSort={{ key: 'closing', direction: 'desc' }}
      columns={[
        {
          key: 'name',
          header: tc('supplier'),
          cell: (row) => (
            <>
              <div className="font-medium">{row.name}</div>
              <div className="text-xs text-muted-foreground">{row.code}</div>
            </>
          ),
          sortValue: (row) => row.name,
        },
        amount<SupplierRow>('opening', tc('owedAtStart')),
        amount<SupplierRow>('bought', tc('bought')),
        amount<SupplierRow>('returned', tc('returned')),
        amount<SupplierRow>('paid', tc('paid')),
        amount<SupplierRow>('closing', tc('owedAtEnd')),
      ]}
    />
  );
}

// Sales less what they cost, stock written off and expenses; and the VAT to pay.
export function ProfitAndLossReport() {
  const t = useTranslations('reports.profit');
  const lines = (data: Profit): StatementLine[] => [
    { key: 'sales', label: t('sales'), amount: data.sales },
    { key: 'costOfSales', label: t('costOfSales'), amount: `-${data.costOfSales}` },
    { key: 'grossProfit', label: t('grossProfit'), amount: data.grossProfit, strong: true },
    { key: 'stockWrittenOff', label: t('stockWrittenOff'), amount: `-${data.stockWrittenOff}` },
    ...data.expenses.map((e) => ({
      key: `expense-${e.code}`,
      label: e.name,
      amount: `-${e.amount}`,
      indent: true,
    })),
    { key: 'totalExpenses', label: t('totalExpenses'), amount: `-${data.totalExpenses}` },
    { key: 'netProfit', label: t('netProfit'), amount: data.netProfit, strong: true },
  ];
  const shown = (amount: string) =>
    money(amount.startsWith('--') ? amount.slice(2) : amount.replace(/^-0\.00$/, '0.00'));
  return (
    <ReportScreen<Profit, StatementLine>
      path="/admin/reports/profit-and-loss"
      noExport
      filters={['range', 'fiscalYear']}
      rows={lines}
      rowKey={(row) => row.key}
      summary={(data) => (
        <div className="grid gap-3 sm:grid-cols-4">
          <Figure label={t('sales')} value={money(data.sales)} />
          <Figure label={t('grossProfit')} value={money(data.grossProfit)} />
          <Figure
            label={t('netProfit')}
            value={money(data.netProfit)}
            tone={Number(data.netProfit) < 0 ? 'danger' : undefined}
          />
          <Figure label={t('vatPayable')} value={money(data.vat.payable)} />
        </div>
      )}
      columns={[
        {
          key: 'label',
          header: t('line'),
          cell: (row) => (
            <span
              className={
                row.strong ? 'font-semibold' : row.indent ? 'pl-5 text-muted-foreground' : undefined
              }
            >
              {row.label}
            </span>
          ),
          filterValue: null,
        },
        {
          key: 'amount',
          header: t('amount'),
          cell: (row) => (
            <span className={row.strong ? 'font-semibold' : undefined}>{shown(row.amount)}</span>
          ),
          align: 'right',
          filterValue: null,
        },
      ]}
    />
  );
}

const count = <T,>(key: keyof T & string, header: string) => ({
  key,
  header,
  cell: (row: T) => (Number(row[key]) === 0 ? '—' : String(row[key])),
  sortValue: (row: T) => Number(row[key]),
  align: 'right' as const,
});

// Each pack: how many came in, went out online and at the counter (alone and in kits), and what is left.
export function ItemSalesReport() {
  const t = useTranslations('reports.items');
  return (
    <ReportScreen<ItemSales, ItemSalesRow>
      path="/admin/reports/item-sales"
      paged
      filters={['range', 'search']}
      rows={(data) => data.items}
      rowKey={(row) => row.variantId}
      summary={({ totals }) => (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Figure label={t('bought')} value={String(totals.bought)} />
          <Figure label={t('online')} value={String(totals.onlineSingle + totals.onlineInKits)} />
          <Figure
            label={t('counter')}
            value={String(totals.counterSingle + totals.counterInKits)}
          />
          <Figure label={t('social')} value={String(totals.socialSingle + totals.socialInKits)} />
          <Figure label={t('returned')} value={String(totals.returned)} />
          <Figure label={t('damaged')} value={String(totals.damaged)} />
          <Figure label={t('salesValue')} value={money(totals.salesValue)} />
        </div>
      )}
      initialSort={{ key: 'salesValue', direction: 'desc' }}
      columns={[
        {
          key: 'item',
          header: t('item'),
          className: 'min-w-72',
          cell: (row) => (
            <RecordCell
              title={row.productNameNe}
              chip={row.packLabel}
              also={row.productNameEn}
              code={row.sku}
            />
          ),
          sortValue: (row) => row.productNameNe,
        },
        count<ItemSalesRow>('bought', t('bought')),
        count<ItemSalesRow>('onlineSingle', t('onlineSingle')),
        count<ItemSalesRow>('onlineInKits', t('onlineInKits')),
        count<ItemSalesRow>('counterSingle', t('counterSingle')),
        count<ItemSalesRow>('counterInKits', t('counterInKits')),
        count<ItemSalesRow>('socialSingle', t('socialSingle')),
        count<ItemSalesRow>('socialInKits', t('socialInKits')),
        count<ItemSalesRow>('returned', t('returned')),
        count<ItemSalesRow>('damaged', t('damaged')),
        amount<ItemSalesRow>('salesValue', t('salesValue')),
        {
          key: 'inStock',
          header: t('inStock'),
          cell: (row) => (
            <Badge tone={row.inStock > 0 ? 'success' : 'warning'}>{row.inStock}</Badge>
          ),
          sortValue: (row) => row.inStock,
          align: 'right' as const,
        },
      ]}
    />
  );
}

type BreakdownData = Schema<'BreakdownResponse'>;
type BreakdownLine = BreakdownData['rows'][number];

const PLATFORM_LABELS = {
  WHATSAPP: 1,
  MESSENGER: 1,
  INSTAGRAM: 1,
  VIBER: 1,
  TIKTOK: 1,
  PHONE: 1,
  OTHER: 1,
} as const;

// Which figures mean something for each way of looking.
const SHOWN = {
  item: ['count', 'quantity', 'amount', 'cost', 'profit'],
  category: ['quantity', 'amount', 'cost', 'profit'],
  kit: ['count', 'amount'],
  customer: ['count', 'amount', 'received', 'due'],
  staff: ['count', 'amount', 'received', 'due'],
  branch: ['count', 'amount', 'received', 'due'],
  expense: ['count', 'amount'],
  platform: ['count', 'amount', 'received', 'due'],
} as const;

// Sales, cost, money and expenses by item, category, kit, customer, staff, branch or kind.
export function AnalysisReport() {
  const t = useTranslations('reports.analysis');
  const ts = useTranslations('socialSale.platforms');
  const figure = (key: 'amount' | 'cost' | 'profit' | 'received' | 'due') => ({
    key,
    header: t(key),
    cell: (row: BreakdownLine) => money(row[key] ?? '0'),
    sortValue: (row: BreakdownLine) => Number(row[key] ?? 0),
    align: 'right' as const,
  });
  const all = [
    count<BreakdownLine>('count', t('count')),
    count<BreakdownLine>('quantity', t('quantity')),
    figure('amount'),
    figure('cost'),
    figure('profit'),
    figure('received'),
    figure('due'),
  ];
  const total = (rows: BreakdownLine[], key: 'amount' | 'cost' | 'profit' | 'received' | 'due') =>
    money(rows.reduce((sum, row) => sum + Number(row[key] ?? 0), 0).toFixed(2));
  return (
    <>
      <ReportScreen<BreakdownData, BreakdownLine>
        path="/admin/reports/breakdown"
        filters={['by', 'channel', 'range', 'fiscalYear']}
        rows={(data) => data.rows}
        rowKey={(row) => row.key}
        summary={(data) => (
          <div className="grid gap-3 sm:grid-cols-4">
            {SHOWN[data.by]
              .filter((key) => key !== 'count' && key !== 'quantity')
              .map((key) => (
                <Figure key={key} label={t(key)} value={total(data.rows, key)} />
              ))}
          </div>
        )}
        columns={(data) => [
          {
            key: 'name',
            header: t('name'),
            cell: (row) => (
              <>
                {data?.by === 'platform' && row.name in PLATFORM_LABELS
                  ? ts(row.name as keyof typeof PLATFORM_LABELS)
                  : row.name}
                {row.detail ? (
                  <span className="ml-2 text-xs text-muted-foreground">{row.detail}</span>
                ) : null}
              </>
            ),
            sortValue: (row) => row.name,
          },
          ...all.filter((column) =>
            (SHOWN[data?.by ?? 'item'] as readonly string[]).includes(column.key),
          ),
        ]}
      />
      <p className="text-xs text-muted-foreground">{t('note')}</p>
    </>
  );
}
