import { activeColumn, type Resource } from '@/components/resource';

import { Badge } from '@/components/ui/badge';
import type { Schema } from '@/lib/api';
import { searchKey } from '@/lib/nepali-fold';

export type ReminderList = Schema<'AdminReminderListResponse'>;
type Name = (key: string) => string;

// The lists of things to remind the shopper of beside a kit. They are made and changed on a page of their
// own (a name, the kit, and a package each for Basic, Standard and Premium), so the list has no form here.
export function reminderListsResource(name: Name): Resource<ReminderList> {
  return {
    key: 'reminderLists',
    path: '/admin/reminder-lists',
    list: 'all',
    rowId: (row) => row.id,
    rowLabel: (row) => row.nameNe,
    matches: (row, query) =>
      searchKey(
        [row.nameNe, row.nameEn, row.code, row.kit?.nameNe, row.description]
          .filter(Boolean)
          .join(' '),
      ).includes(query),
    canCreate: false,
    canEdit: true,
    columns: [
      {
        key: 'nameNe',
        cell: (row) => (
          <div className="grid gap-0.5">
            <span className="font-medium">{row.nameNe}</span>
            <span className="text-xs text-muted-foreground">
              {row.nameEn} · {row.code}
            </span>
          </div>
        ),
        sortValue: (row) => row.nameNe,
      },
      {
        key: 'kit',
        cell: (row) => row.kit?.nameNe ?? <span className="text-muted-foreground">—</span>,
        sortValue: (row) => row.kit?.nameNe ?? '',
      },
      {
        key: 'packages',
        cell: (row) => (
          <div className="flex flex-wrap gap-1.5">
            {row.packages.map((pack) => (
              <Badge key={pack.tier}>
                {name(`tiers.${pack.tier}`)} · {pack.items.length}
              </Badge>
            ))}
          </div>
        ),
        sortValue: (row) => row.itemCount,
      },
      {
        key: 'kitCount',
        cell: (row) => <span className="tabular-nums">{row.kitCount}</span>,
        sortValue: (row) => row.kitCount,
        align: 'right',
      },
      activeColumn(),
    ],
    fields: [],
  };
}
