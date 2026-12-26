import { request, type Schema } from '@/lib/api';

// One choice of a dropdown; `group` heads a run of choices, `detail` is shown muted after the label.
export type Choice = {
  value: string;
  label: string;
  detail?: string;
  // A second, smaller line under the label (the English name and brand of an item).
  sub?: string;
  group?: string;
  // The item a pack belongs to, so another pack of the same item can be left out.
  productId?: string;
};

// Where a dropdown's choices come from: a short list loaded whole and searched in the browser,
// or a long one the API searches a page at a time.
export type ChoiceSource =
  | { key: string; load: () => Promise<Choice[]> }
  | {
      key: string;
      search: (q: string, page: number) => Promise<{ choices: Choice[]; more: boolean }>;
      // The choice behind a saved value that is not on the first page.
      find?: (value: string) => Promise<Choice | null>;
    };

type Page<T> = { items: T[]; meta: { page: number; totalPages: number } };
type List<T> = { path: string; query?: Record<string, string>; toChoices: (row: T) => Choice[] };

export const PAGE_SIZE = 20;

// Between the steps of a path: parent › child.
export const PATH_SEPARATOR = ' › ';

async function pageOf<T>({ path, query, toChoices }: List<T>, q: string, page: number) {
  const { items, meta } = await request<Page<T>>('GET', path, {
    query: { ...query, q, page, limit: PAGE_SIZE },
  });
  return { choices: items.flatMap(toChoices), more: meta.page < meta.totalPages };
}

// A source over an admin list that takes q, page and limit.
export function pagedSource<T>(
  key: string,
  list: List<T> & { find?: (value: string) => string },
): ChoiceSource {
  return {
    key,
    search: (q, page) => pageOf(list, q, page),
    find: list.find
      ? async (value) => list.toChoices(await request<T>('GET', list.find!(value)))[0] ?? null
      : undefined,
  };
}

// Several lists searched together, each under its own heading: a kit, puja or product.
export function mergedSource(key: string, lists: List<never>[]): ChoiceSource {
  return {
    key,
    search: async (q, page) => {
      const pages = await Promise.all(lists.map((list) => pageOf(list, q, page)));
      return {
        choices: pages.flatMap((p) => p.choices),
        more: pages.some((p) => p.more),
      };
    },
    find: async (value) => {
      for (const list of lists) {
        try {
          const row = await request<never>('GET', `${list.path}/${value}`);
          const [choice] = list.toChoices(row);
          if (choice) return choice;
        } catch {
          // Not in this list; the next one may have it.
        }
      }
      return null;
    },
  };
}

// A short list loaded whole.
export const wholeSource = (
  key: string,
  load: () => Promise<Choice[]>,
): Extract<ChoiceSource, { load: unknown }> => ({
  key,
  load,
});

type Material = Schema<'AdminMaterialResponse'>;
type Unit = Schema<'UnitResponse'>;
type TaxClass = Schema<'TaxClassResponse'>;
type Source = Schema<'SourceResponse'>;
type Product = Schema<'AdminProductResponse'>;
type Puja = Schema<'AdminPujaResponse'>;
type Mantra = Schema<'AdminMantraResponse'>;
type Supplier = Schema<'SupplierResponse'>;
type CategoryRow = Schema<'AdminCategoryResponse'>;
type GroupRow = Schema<'PriceGroupResponse'>;
type Festival = Schema<'AdminFestivalResponse'>;
type Kit = Schema<'AdminKitResponse'>;

const coded = (row: { id: string; code: string; nameNe: string }): Choice[] => [
  { value: row.id, label: `${row.nameNe}`, detail: row.code },
];

const packsOf = (product: Product): Choice[] =>
  product.variants.map((variant) => ({
    value: variant.id,
    label: `${product.nameNe} · ${variant.label}`,
    detail: variant.sku,
    productId: product.id,
  }));

// The packs of the items in one category (hawan samagri, say), searched like all packs.
const packsInCategory = new Map<string, ChoiceSource>();

// A saved pack, found by its own id, whatever category it sits in.
const findPack = async (variantId: string): Promise<Choice | null> => {
  const { items } = await request<Page<Product>>('GET', '/admin/products', {
    query: { variantId, limit: 1 },
  });
  return items.flatMap(packsOf).find((pack) => pack.value === variantId) ?? null;
};
export function packsIn(categoryId: string): ChoiceSource {
  if (!packsInCategory.has(categoryId)) {
    packsInCategory.set(categoryId, {
      key: `packs-in-${categoryId}`,
      search: (q, page) =>
        pageOf({ path: '/admin/products', query: { categoryId }, toChoices: packsOf }, q, page),
      find: findPack,
    });
  }
  return packsInCategory.get(categoryId)!;
}

// The dropdowns many screens share, each written once.
export const choices = {
  materials: pagedSource<Material>('materials', {
    path: '/admin/materials',
    toChoices: coded,
    find: (id) => `/admin/materials/${id}`,
  }),
  sellableMaterials: pagedSource<Material>('materials-sellable', {
    path: '/admin/materials',
    toChoices: (m) => (m.isSellable ? coded(m) : []),
    find: (id) => `/admin/materials/${id}`,
  }),
  products: pagedSource<Product>('products', {
    path: '/admin/products',
    toChoices: coded,
    find: (id) => `/admin/products/${id}`,
  }),
  // Items to buy: the Nepali name, then the English name and brand under it, then the code.
  buyItems: pagedSource<Product>('products-buy', {
    path: '/admin/products',
    toChoices: (p) => [
      {
        value: p.id,
        label: p.nameNe,
        detail: p.code,
        sub: [p.nameEn, p.brand].filter(Boolean).join(' · ') || undefined,
      },
    ],
    find: (id) => `/admin/products/${id}`,
  }),
  // Every pack of the products that match (by name, code or SKU), as "product · pack".
  packs: {
    key: 'packs',
    search: (q, page) => pageOf({ path: '/admin/products', toChoices: packsOf }, q, page),
    find: findPack,
  } satisfies ChoiceSource,
  pujas: pagedSource<Puja>('pujas', {
    path: '/admin/pujas',
    toChoices: coded,
    find: (id) => `/admin/pujas/${id}`,
  }),
  mantras: pagedSource<Mantra>('mantras', {
    path: '/admin/mantras',
    toChoices: coded,
    find: (id) => `/admin/mantras/${id}`,
  }),
  festivals: pagedSource<Festival>('festivals', {
    path: '/admin/festivals',
    toChoices: coded,
    find: (id) => `/admin/festivals/${id}`,
  }),
  kits: pagedSource<Kit>('kits', {
    path: '/admin/kits',
    toChoices: coded,
    find: (id) => `/admin/kits/${id}`,
  }),
  // Each package of every kit, named with its package, to pick one to take items from.
  kitPackages: pagedSource<Kit>('kit-packages', {
    path: '/admin/kits',
    toChoices: (k) => [
      {
        value: k.id,
        label: k.tier ? `${k.nameNe} · ${k.tier}` : k.nameNe,
        detail: k.code,
      },
    ],
    find: (id) => `/admin/kits/${id}`,
  }),
  // The lists of things to remind the shopper of beside a kit, to pick one for a package.
  reminderLists: wholeSource('reminder-lists', async () =>
    (await request<Schema<'AdminReminderListResponse'>[]>('GET', '/admin/reminder-lists'))
      .filter((list) => list.isActive)
      .map((list) => ({
        value: list.id,
        label: list.nameNe,
        detail: [list.nameEn, list.code].join(' · '),
      })),
  ),
  categories: pagedSource<CategoryRow>('categories', {
    path: '/admin/categories',
    toChoices: (c) => [{ value: c.id, label: c.nameNe, detail: c.code }],
    find: (id) => `/admin/categories/${id}`,
  }),
  itemGroups: pagedSource<GroupRow>('item-groups', {
    path: '/admin/price-groups',
    toChoices: (g) => [{ value: g.id, label: g.name, detail: g.code }],
    find: (id) => `/admin/price-groups/${id}`,
  }),
  // Every colour, size, quality ... value, each kind heading its own run.
  optionValues: wholeSource('option-values', async () =>
    (await request<Array<Schema<'OptionTypeResponse'>>>('GET', '/admin/option-types')).flatMap(
      (type) =>
        type.values.map((value) => ({
          value: value.id,
          label: value.valueEn,
          detail: value.valueNe,
          group: type.nameEn,
        })),
    ),
  ),
  suppliers: pagedSource<Supplier>('suppliers', {
    path: '/admin/suppliers',
    toChoices: (s) => (s.isActive ? [{ value: s.id, label: s.name, detail: s.code }] : []),
    find: (id) => `/admin/suppliers/${id}`,
  }),
  // The company behind a brand.
  companies: pagedSource<{ id: string; name: string; nameNe: string | null }>('companies', {
    path: '/admin/companies',
    toChoices: (c) => [
      { value: c.id, label: c.nameNe ?? c.name, detail: c.nameNe ? c.name : undefined },
    ],
    find: (id) => `/admin/companies/${id}`,
  }),
  // A brand is picked by its name: an item keeps the name, in the spelling set up under Brands.
  brands: wholeSource('brands', async () =>
    (
      await request<Page<{ name: string; nameNe: string | null }>>('GET', '/admin/brands', {
        query: { limit: 100 },
      })
    ).items.map((brand) => ({
      value: brand.name,
      label: brand.name,
      detail: brand.nameNe ?? undefined,
    })),
  ),
  units: wholeSource('units', async () =>
    (await request<Page<Unit>>('GET', '/admin/units', { query: { limit: 100 } })).items.map(
      (unit) => ({ value: unit.id, label: unit.nameNe, detail: unit.symbol }),
    ),
  ),
  sources: wholeSource('sources', async () =>
    (await request<Page<Source>>('GET', '/admin/sources', { query: { limit: 100 } })).items.map(
      (source) => ({ value: source.id, label: source.name, detail: source.code }),
    ),
  ),
  // The ways of paying on offer; the English name leads, the Nepali one follows.
  paymentMethods: wholeSource('payment-methods', async () =>
    (await request<Schema<'PaymentMethodResponse'>[]>('GET', '/payment-methods'))
      .filter((method) => method.isActive)
      .map((method) => ({ value: method.key, label: method.nameEn, detail: method.nameNe })),
  ),
  taxClasses: wholeSource('tax-classes', async () =>
    (await request<TaxClass[]>('GET', '/admin/tax-classes')).map((tax) => ({
      value: tax.id,
      label: tax.name,
      detail: tax.code,
    })),
  ),
};
