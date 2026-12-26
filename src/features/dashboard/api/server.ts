import 'server-only';

import { unwrap } from '@/lib/api';
import { sessionApi } from '@/lib/api/server';

type Days = { from: string; to: string };

// Sales, collections and order counts for the days given; the current fiscal year without them.
export async function getSummary(days?: Days) {
  return unwrap(
    (await sessionApi()).GET('/api/v1/admin/reports/summary', { params: { query: days } }),
  );
}

// Sales for every day of the period, to draw.
export async function getSalesTrend(days: Days) {
  return unwrap(
    (await sessionApi()).GET('/api/v1/admin/reports/sales-trend', { params: { query: days } }),
  );
}

// How many kits and items the shop has, and how many are left to sell.
export async function getShopCounts(show: { kits: boolean; items: boolean; stock: boolean }) {
  const api = await sessionApi();
  const page = (limit: number) => ({ params: { query: { page: 1, limit } } });
  const [kitTotal, activeKits, itemTotal, activeItems, stockSummary] = await Promise.all([
    show.kits ? unwrap(api.GET('/api/v1/admin/kits', page(1))) : null,
    show.kits
      ? unwrap(
          api.GET('/api/v1/admin/kits', {
            params: { query: { page: 1, limit: 100, isActive: true } },
          }),
        )
      : null,
    show.items ? unwrap(api.GET('/api/v1/admin/products', page(1))) : null,
    show.items
      ? unwrap(
          api.GET('/api/v1/admin/products', {
            params: { query: { page: 1, limit: 1, isActive: true } },
          }),
        )
      : null,
    // Packs in stock, low and out at the branch in view; a pack never stocked there counts as out.
    show.stock ? unwrap(api.GET('/api/v1/admin/stock-levels/summary')) : null,
  ]);

  const kits = activeKits?.items ?? [];
  return {
    kits: kitTotal
      ? {
          total: kitTotal.meta.total,
          active: activeKits?.meta.total ?? 0,
          // Active kits whose every included item is on the shelf.
          ready: kits.filter((kit) => kit.availableCount > 0).length,
          // Fewest left first: these run out soonest.
          left: [...kits].sort((a, b) => a.availableCount - b.availableCount).slice(0, 8),
        }
      : null,
    items: itemTotal ? { total: itemTotal.meta.total, active: activeItems?.meta.total ?? 0 } : null,
    stock: stockSummary,
  };
}

// Money and stock that came in and went out, for the days given.
export async function getFlow(days: Days) {
  return unwrap(
    (await sessionApi()).GET('/api/v1/admin/reports/flow', { params: { query: days } }),
  );
}

// Cash and bank accounts with what each holds now.
export async function getAccounts() {
  const accounts = await unwrap((await sessionApi()).GET('/api/v1/admin/money-accounts'));
  return accounts.filter((account) => account.isActive);
}

// How many pujas the shop offers, and the festivals coming up.
export async function getPujaCounts(today: string, until: string) {
  const api = await sessionApi();
  const [pujas, active, festivals] = await Promise.all([
    unwrap(api.GET('/api/v1/admin/pujas', { params: { query: { page: 1, limit: 1 } } })),
    unwrap(
      api.GET('/api/v1/admin/pujas', { params: { query: { page: 1, limit: 1, isActive: true } } }),
    ),
    unwrap(
      api.GET('/api/v1/admin/festivals', {
        params: { query: { page: 1, limit: 100, isActive: true } },
      }),
    ),
  ]);
  const upcoming = festivals.items
    .flatMap((festival) =>
      festival.dates
        .filter((date) => date.endsOn >= today && date.startsOn <= until)
        .map((date) => ({
          id: festival.id,
          name: festival.nameEn,
          on: date.startsOn,
          to: date.endsOn,
        })),
    )
    .sort((a, b) => a.on.localeCompare(b.on))
    .slice(0, 5);
  return { total: pujas.meta.total, active: active.meta.total, upcoming };
}

// What is retired: how many items and kits, and the stock they still hold.
export async function getArchiveSummary() {
  return unwrap((await sessionApi()).GET('/api/v1/admin/archive/summary'));
}

// What the goods sold cost, the expenses and what is left as profit, for the days given.
export async function getProfit(days: Days) {
  return unwrap(
    (await sessionApi()).GET('/api/v1/admin/reports/profit-and-loss', { params: { query: days } }),
  );
}

// The sizes that sold the most units in the days given.
export async function getTopItems(days: Days) {
  const report = await unwrap(
    (await sessionApi()).GET('/api/v1/admin/reports/item-sales', {
      params: { query: { ...days, page: 1, limit: 8 } },
    }),
  );
  return report.items
    .map((item) => ({
      id: item.variantId,
      name: item.productNameEn,
      pack: item.packLabel,
      sold: item.onlineSingle + item.onlineInKits + item.counterSingle + item.counterInKits,
      value: item.salesValue,
      left: item.inStock,
    }))
    .filter((item) => item.sold > 0);
}

// What the shop still owes its suppliers, and to how many of them.
export async function getSupplierDues() {
  const api = await sessionApi();
  const at = (page: number) =>
    unwrap(api.GET('/api/v1/admin/suppliers', { params: { query: { page, limit: 100 } } }));
  const first = await at(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, i) => at(i + 2)),
  );
  // A supplier paid in advance does not lower what the others are owed.
  const owed = [first, ...rest]
    .flatMap((page) => page.items)
    .map((supplier) => Number(supplier.owed))
    .filter((amount) => amount > 0);
  return {
    total: owed.reduce((sum, amount) => sum + amount, 0).toFixed(2),
    suppliers: owed.length,
  };
}

// Work that waits for someone, counted only where the role may open it.
export async function getAttention(may: {
  returns: boolean;
  questions: boolean;
  lists: boolean;
  batches: boolean;
}) {
  const api = await sessionApi();
  const one = { page: 1, limit: 1 };
  const [returns, questions, lists, batches] = await Promise.all([
    may.returns
      ? unwrap(
          api.GET('/api/v1/admin/return-requests', {
            params: { query: { ...one, status: 'REQUESTED' } },
          }),
        )
      : null,
    may.questions
      ? unwrap(
          api.GET('/api/v1/admin/questions', { params: { query: { ...one, status: 'PENDING' } } }),
        )
      : null,
    may.lists
      ? unwrap(
          api.GET('/api/v1/admin/list-requests', {
            params: { query: { ...one, status: 'RECEIVED' } },
          }),
        )
      : null,
    may.batches
      ? unwrap(api.GET('/api/v1/admin/stock-batches', { params: { query: { withinDays: 30 } } }))
      : null,
  ]);
  return {
    returns: returns?.meta.total ?? 0,
    questions: questions?.meta.total ?? 0,
    lists: lists?.meta.total ?? 0,
    expiring: batches?.length ?? 0,
  };
}

// Items, kits and pujas: how many, how many the website shows, and what is missing.
export async function getCatalogue() {
  return unwrap((await sessionApi()).GET('/api/v1/admin/catalogue-overview'));
}

// Every kit the shop has, shown or hidden.
export async function getAllKits() {
  const api = await sessionApi();
  const at = (page: number) =>
    unwrap(api.GET('/api/v1/admin/kits', { params: { query: { page, limit: 100 } } }));
  const first = await at(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, i) => at(i + 2)),
  );
  return [first, ...rest].flatMap((page) => page.items);
}

// All orders, sales, customers and staff since the shop began.
export async function getTotals() {
  return unwrap((await sessionApi()).GET('/api/v1/admin/reports/totals'));
}

// A way of paying named in the person's language, for the panel that lists how customers paid.
export async function getPaymentMethodLabel(locale: string) {
  const methods = await unwrap((await sessionApi()).GET('/api/v1/payment-methods')).catch(() => []);
  return (key: string) => {
    const method = methods.find((candidate) => candidate.key === key);
    return method ? (locale === 'ne' ? method.nameNe : method.nameEn) : key;
  };
}
