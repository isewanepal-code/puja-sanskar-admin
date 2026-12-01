import { request, type Schema } from '@/lib/api';

type Product = Schema<'AdminProductResponse'>;

export const variantInfoQuery = (variantId: string) => ({
  queryKey: ['products', 'variant-info', variantId],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { items } = await request<{ items: Product[] }>('GET', '/admin/products', {
      query: { variantId, limit: 1 },
    });
    const product = items.find((item) => item.variants.some((v) => v.id === variantId)) ?? null;
    const variant = product?.variants.find((v) => v.id === variantId);
    return {
      variantId,
      product,
      productId: product?.id ?? '',
      price: Number(variant?.price ?? 0),
      cost: Number(variant?.cost ?? 0),
    };
  },
});
