import { getTranslations } from 'next-intl/server';

import { EmptyState } from '@/components/feedback';
import { can } from '@/config/permissions';
import { addDays, changeOf, parseRange, periodsFor, shopToday } from '../lib/periods';
import { Attention } from './attention';
import { BarRow } from './bar-row';
import { BranchFlow } from './branch-flow';
import { CatalogueView } from './catalogue-view';
import { VIEWS, ViewTabs, type View } from './view-tabs';
import { ArchivePanel, CashAndBank, PujasPanel } from './cash-and-pujas';
import { FlowPanels } from './flow-panels';
import {
  getAccounts,
  getAllKits,
  getCatalogue,
  getArchiveSummary,
  getAttention,
  getFlow,
  getProfit,
  getPujaCounts,
  getSalesTrend,
  getShopCounts,
  getSummary,
  getSupplierDues,
  getTopItems,
  getTotals,
} from '../api/server';
import { KpiCard } from './kpi-card';
import { RangeTabs } from './range-tabs';
import { PaymentMethods, TopItems } from './sales-panels';
import { ShopCounts } from './shop-counts';
import { Standing } from './standing';
import { TodayStrip } from './today-strip';
import { AllTime } from './totals';
import { TrendChart } from './trend-chart';
import { listOrders } from '@/features/orders';
import { OrdersPreview, OrderStatusBadge } from '@/features/sales';
import { getMe } from '@/features/staff';
import { Link } from '@/i18n/navigation';
import { resolveLocale } from '@/i18n/server';
import { formatDate, formatMoney } from '@/lib/format';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const CHANNELS = ['STORE', 'ONLINE', 'SOCIAL'] as const;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export async function DashboardScreen({
  params,
  searchParams,
}: Pick<PageProps<'/[locale]'>, 'params' | 'searchParams'>) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'dashboard' });
  const me = await getMe();
  const asked = (await searchParams).view?.toString();
  const view: View = VIEWS.find((name) => name === asked) ?? 'business';
  const range = parseRange((await searchParams).range?.toString());
  const { current, previous } = periodsFor(range);
  const showReports = can(me.permissions, 'reports:read');
  const showOrders = can(me.permissions, 'orders:read');
  const showCatalogue = can(me.permissions, 'catalogue:read');
  const showStock = can(me.permissions, 'inventory:read');

  const showMoney = can(me.permissions, 'money:read');
  const tabs = showCatalogue ? (
    <ViewTabs current={view} label={(name) => t(`views.${name}`)} />
  ) : null;
  if (view === 'catalogue' && showCatalogue) {
    const day0 = shopToday();
    const [catalogue, kits, shop, pujaCounts, archived] = await Promise.all([
      getCatalogue(),
      getAllKits(),
      getShopCounts({ kits: true, items: true, stock: showStock }),
      getPujaCounts(day0, addDays(day0, 45)),
      getArchiveSummary(),
    ]);
    return (
      <div className="grid gap-6">
        <h1 className="font-heading text-2xl font-semibold">{t('title')}</h1>
        {tabs}
        <CatalogueView catalogue={catalogue} kits={kits} locale={locale} />
        <ShopCounts counts={shop} />
        <section className="grid gap-4 lg:grid-cols-2">
          <PujasPanel pujas={pujaCounts} />
          <ArchivePanel archive={archived} />
        </section>
      </div>
    );
  }
  const today = shopToday();
  const drawn = periodsFor(range === 1 ? 7 : range);
  const day = { from: today, to: today };
  const [
    now,
    before,
    trend,
    trendBefore,
    waiting,
    counts,
    flowToday,
    flow,
    accounts,
    soldToday,
    profitToday,
    profit,
    profitBefore,
    top,
    supplierDues,
    attention,
    totals,
  ] = await Promise.all([
    showReports ? getSummary(current) : null,
    showReports ? getSummary(previous) : null,
    showReports ? getSalesTrend(drawn.current) : null,
    showReports ? getSalesTrend(drawn.previous) : null,
    showOrders ? listOrders({ page: 1, status: 'PENDING' }, 5) : null,
    getShopCounts({ kits: false, items: false, stock: showStock }),
    showReports ? getFlow(day) : null,
    showReports ? getFlow(current) : null,
    showMoney ? getAccounts() : null,
    showReports ? getSummary(day) : null,
    showReports ? getProfit(day) : null,
    showReports ? getProfit(current) : null,
    showReports ? getProfit(previous) : null,
    showReports ? getTopItems(current) : null,
    can(me.permissions, 'purchases:read') ? getSupplierDues() : null,
    getAttention({
      returns: showOrders,
      questions: showCatalogue,
      lists: can(me.permissions, 'requests:handle'),
      batches: showStock,
    }),
    showReports ? getTotals() : null,
  ]);
  const money = (amount: string) => formatMoney(amount, 'en');
  const against = range === 1 ? t('againstYesterday') : t('against', { days: range });
  const periodName = range === 1 ? t('today.title') : t('lastDays', { days: range });
  const change = (value: string, earlier: string) => changeOf(Number(value), Number(earlier));
  const averageBill = (sales: { grossTotal: string; bills: number }) =>
    sales.bills > 0 ? (Number(sales.grossTotal) / sales.bills).toFixed(2) : '0';

  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('range', {
              from: formatDate(current.from, 'en'),
              to: formatDate(current.to, 'en'),
            })}
          </p>
          <Link href={routes.manual()} className="text-sm text-primary hover:underline">
            {t('manualOpen')}
          </Link>
        </div>
        {showReports ? (
          <RangeTabs
            current={range}
            label={(days) => (days === 1 ? t('today.title') : t('lastDays', { days }))}
          />
        ) : null}
      </header>

      {tabs}

      {flowToday && soldToday && profitToday ? (
        <TodayStrip
          today={today}
          flow={flowToday}
          profit={profitToday}
          sold={{ bills: soldToday.sales.bills, total: soldToday.sales.grossTotal }}
        />
      ) : null}

      {totals ? <AllTime totals={totals} /> : null}

      <Standing
        customers={
          now
            ? {
                due: now.outstanding.due.outstanding,
                refunds: now.outstanding.refunds.outstanding,
              }
            : null
        }
        suppliers={supplierDues}
        cash={
          accounts
            ? {
                total: sum(accounts.map((account) => Number(account.balance))).toFixed(2),
                accounts: accounts.length,
              }
            : null
        }
        stock={
          counts.stock
            ? {
                value: counts.stock.stockValue,
                unitsIn: flowToday?.stock.unitsIn ?? null,
                unitsOut: flowToday?.stock.unitsOut ?? null,
              }
            : null
        }
      />

      <Attention
        counts={{
          ...attention,
          orders: waiting?.meta.total ?? 0,
          out: counts.stock?.out ?? 0,
          low: counts.stock?.low ?? 0,
        }}
      />

      {now && before && trend && trendBefore && profit && profitBefore && top ? (
        <>
          <section className="grid gap-3">
            <h2 className="text-base font-semibold">{periodName}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                label={t('sales')}
                value={money(now.sales.grossTotal)}
                change={change(now.sales.grossTotal, before.sales.grossTotal)}
                against={against}
                newLabel={t('newFigure')}
                spark={trend.days.map((row) => Number(row.grossTotal))}
              />
              <KpiCard
                label={t('collected')}
                value={money(now.collections.net)}
                change={change(now.collections.net, before.collections.net)}
                against={against}
                newLabel={t('newFigure')}
                note={t('collectedNote', {
                  count: now.collections.count,
                  refunds: money(now.collections.refunds),
                })}
              />
              <KpiCard
                label={t('bills')}
                value={String(now.sales.bills)}
                change={changeOf(now.sales.bills, before.sales.bills)}
                against={against}
                newLabel={t('newFigure')}
                note={t('ordersNote', {
                  count: sum(now.ordersByStatus.map((row) => row.orders)),
                })}
              />
              <KpiCard
                label={t('averageBill')}
                value={money(averageBill(now.sales))}
                change={change(averageBill(now.sales), averageBill(before.sales))}
                against={against}
                newLabel={t('newFigure')}
              />
              <KpiCard
                label={t('costOfSales')}
                value={money(profit.costOfSales)}
                change={change(profit.costOfSales, profitBefore.costOfSales)}
                against={against}
                newLabel={t('newFigure')}
                inverse
              />
              <KpiCard
                label={t('grossProfit')}
                value={money(profit.grossProfit)}
                change={change(profit.grossProfit, profitBefore.grossProfit)}
                against={against}
                newLabel={t('newFigure')}
                note={
                  Number(profit.sales) > 0
                    ? t('margin', {
                        percent: Math.round(
                          (Number(profit.grossProfit) / Number(profit.sales)) * 100,
                        ),
                      })
                    : undefined
                }
              />
              <KpiCard
                label={t('expenses')}
                value={money(profit.totalExpenses)}
                change={change(profit.totalExpenses, profitBefore.totalExpenses)}
                against={against}
                newLabel={t('newFigure')}
                inverse
              />
              <KpiCard
                label={t('netProfit')}
                value={money(profit.netProfit)}
                change={change(profit.netProfit, profitBefore.netProfit)}
                against={against}
                newLabel={t('newFigure')}
                note={t('netNote')}
              />
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <div className="panel lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{t('salesPerDay')}</h2>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded bg-primary" />
                    {t('thisPeriod')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-4 rounded border-t-2 border-dashed border-muted-foreground" />
                    {t('previousPeriod')}
                  </span>
                </div>
              </div>
              <TrendChart
                current={trend.days.map((day) => ({ day: day.day, value: Number(day.grossTotal) }))}
                previous={trendBefore.days.map((day) => ({
                  day: day.day,
                  value: Number(day.grossTotal),
                }))}
                currentLabel={t('thisPeriod')}
                previousLabel={t('previousPeriod')}
                summary={t('chartSummary', {
                  now: money(sum(trend.days.map((row) => Number(row.grossTotal))).toFixed(2)),
                  before: money(
                    sum(trendBefore.days.map((row) => Number(row.grossTotal))).toFixed(2),
                  ),
                  days: trend.days.length,
                })}
                empty={t('noSales')}
              />
            </div>

            <div className="panel grid content-start gap-5">
              <h2 className="text-base font-semibold">{t('byChannel')}</h2>
              {CHANNELS.map((channel) => {
                const soldNow = Number(
                  now.sales.byChannel.find((row) => row.channel === channel)?.grossTotal ?? 0,
                );
                const soldBefore = Number(
                  before.sales.byChannel.find((row) => row.channel === channel)?.grossTotal ?? 0,
                );
                const total = Number(now.sales.grossTotal);
                const change = changeOf(soldNow, soldBefore);
                return (
                  <Link
                    key={channel}
                    href={`${routes.orders()}?channel=${channel}`}
                    className="grid gap-1.5 rounded-lg hover:bg-muted/50"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm text-muted-foreground">
                        {t(`channels.${channel}`)}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-semibold tabular-nums',
                          change === null || change === 0
                            ? 'text-muted-foreground'
                            : change > 0
                              ? 'text-success'
                              : 'text-destructive',
                        )}
                      >
                        {change === null
                          ? t('newFigure')
                          : `${change > 0 ? '▲' : change < 0 ? '▼' : '–'} ${Math.abs(change).toFixed(1)}%`}
                      </span>
                    </div>
                    <div className="font-heading text-xl font-semibold tabular-nums">
                      {money(soldNow.toFixed(2))}
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          channel === 'STORE'
                            ? 'bg-primary'
                            : channel === 'SOCIAL'
                              ? 'bg-success'
                              : 'bg-warning',
                        )}
                        style={{ width: `${total > 0 ? Math.round((soldNow / total) * 100) : 0}%` }}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t('share', { percent: total > 0 ? Math.round((soldNow / total) * 100) : 0 })}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <TopItems items={top} />
            <PaymentMethods methods={now.collections.byMethod} />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="panel grid content-start gap-3">
              <h2 className="text-base font-semibold">{t('byStatus')}</h2>
              {now.ordersByStatus.length > 0 ? (
                now.ordersByStatus.map(({ status, orders }) => (
                  <Link
                    key={status}
                    href={`${routes.orders()}?status=${status}`}
                    className="rounded-md hover:bg-muted/50"
                  >
                    <BarRow
                      label={<OrderStatusBadge status={status} />}
                      value={orders}
                      max={Math.max(...now.ordersByStatus.map((row) => row.orders), 1)}
                      display={String(orders)}
                    />
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">{t('noOrders')}</p>
              )}
            </div>
            {waiting ? (
              <div className="grid content-start gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">{t('waiting')}</h2>
                  <Link href={`${routes.orders()}?status=PENDING`} className="text-sm text-primary">
                    {t('seeAll')}
                  </Link>
                </div>
                {waiting.items.length > 0 ? (
                  <OrdersPreview orders={waiting.items} />
                ) : (
                  <EmptyState title={t('noneWaiting')} icon="check" />
                )}
              </div>
            ) : null}
          </section>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t('noReports')}</p>
          {waiting ? (
            <section className="grid gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">{t('waiting')}</h2>
                <Link href={`${routes.orders()}?status=PENDING`} className="text-sm text-primary">
                  {t('seeAll')}
                </Link>
              </div>
              {waiting.items.length > 0 ? (
                <OrdersPreview orders={waiting.items} />
              ) : (
                <EmptyState title={t('noneWaiting')} icon="check" />
              )}
            </section>
          ) : null}
        </>
      )}

      {flow ? <FlowPanels flow={flow} /> : null}
      {flow ? <BranchFlow flow={flow} /> : null}

      {accounts ? (
        <section className="grid gap-4 lg:grid-cols-2">
          <CashAndBank accounts={accounts} />
        </section>
      ) : null}
    </div>
  );
}
