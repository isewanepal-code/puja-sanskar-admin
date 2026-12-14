import { request } from '@/lib/api';

import type { Kit } from './kit-set';

// The kits of a list row in full, with their items (the list itself carries none).
export const fetchKits = (kits: Array<{ id: string }>): Promise<Kit[]> =>
  Promise.all(kits.map(({ id }) => request<Kit>('GET', `/admin/kits/${id}`)));
