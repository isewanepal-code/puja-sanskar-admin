import type { Resource } from '@/components/resource';
import { Badge } from '@/components/ui/badge';
import type { Schema } from '@/lib/api';
import { formatDate } from '@/lib/format';

type Question = Schema<'AdminQuestionResponse'>;
type ReturnRequest = Schema<'AdminReturnRequestResponse'>;
type StockAlert = Schema<'StockAlertResponse'>;
type Name = (key: string) => string;

const QUESTION_STATUSES = ['PENDING', 'PUBLISHED', 'HIDDEN'] as const;
const RETURN_STATUSES = ['REQUESTED', 'APPROVED', 'REJECTED'] as const;
const ALERT_STATES = ['WAITING', 'TOLD'] as const;

const tone = (status: string) =>
  status === 'PUBLISHED' || status === 'APPROVED' || status === 'TOLD'
    ? 'success'
    : status === 'PENDING' || status === 'REQUESTED' || status === 'WAITING'
      ? 'warning'
      : 'neutral';

// What shoppers ask about an item; writing an answer puts it on the product page.
export function questionsResource(name: Name): Resource<Question> {
  return {
    key: 'questions',
    path: '/admin/questions',
    list: 'paged',
    searchable: false,
    canCreate: false,
    canDelete: false,
    rowId: (row) => row.id,
    rowLabel: (row) => row.question,
    initialSort: { key: 'createdAt', direction: 'desc' },
    modalSize: 'md',
    columns: [
      {
        key: 'question',
        cell: (row) => (
          <>
            <div className="font-medium">{row.question}</div>
            <div className="line-clamp-2 text-muted-foreground">{row.answer ?? '—'}</div>
          </>
        ),
      },
      {
        key: 'product',
        cell: (row) => row.productNameEn,
        sortValue: (row) => row.productNameEn,
      },
      { key: 'authorName', cell: (row) => row.authorName, sortValue: (row) => row.authorName },
      {
        key: 'status',
        cell: (row) => <Badge tone={tone(row.status)}>{name(`statuses.${row.status}`)}</Badge>,
        sortValue: (row) => row.status,
      },
      {
        key: 'createdAt',
        cell: (row) => formatDate(row.createdAt, 'en'),
        sortValue: (row) => row.createdAt,
      },
    ],
    fields: [
      { name: 'answer', kind: 'textarea', max: 2000 },
      {
        name: 'status',
        kind: 'select',
        options: QUESTION_STATUSES.map((status) => ({
          value: status,
          label: name(`statuses.${status}`),
        })),
      },
    ],
  };
}

// A buyer's request to send an order back; the shop approves or declines it.
export function returnRequestsResource(name: Name): Resource<ReturnRequest> {
  return {
    key: 'returnRequests',
    path: '/admin/return-requests',
    list: 'paged',
    searchable: false,
    canCreate: false,
    canDelete: false,
    rowId: (row) => row.id,
    rowLabel: (row) => `#${row.orderNumber}`,
    initialSort: { key: 'createdAt', direction: 'desc' },
    modalSize: 'sm',
    // A request still waiting opens with no decision picked.
    formRow: (row) => ({
      status: row.status === 'REQUESTED' ? '' : row.status,
      note: row.staffNote ?? '',
    }),
    columns: [
      {
        key: 'orderNumber',
        cell: (row) => <span className="font-medium">#{row.orderNumber}</span>,
        sortValue: (row) => row.orderNumber,
      },
      {
        key: 'reason',
        cell: (row) => (
          <>
            <div className="font-medium">{row.reason}</div>
            {row.details ? (
              <div className="line-clamp-2 text-muted-foreground">{row.details}</div>
            ) : null}
          </>
        ),
      },
      {
        key: 'contact',
        cell: (row) => [row.contactName, row.contactPhone].filter(Boolean).join(' · ') || '—',
      },
      {
        key: 'status',
        cell: (row) => <Badge tone={tone(row.status)}>{name(`statuses.${row.status}`)}</Badge>,
        sortValue: (row) => row.status,
      },
      {
        key: 'createdAt',
        cell: (row) => formatDate(row.createdAt, 'en'),
        sortValue: (row) => row.createdAt,
      },
    ],
    fields: [
      {
        name: 'status',
        kind: 'select',
        required: true,
        options: RETURN_STATUSES.filter((status) => status !== 'REQUESTED').map((status) => ({
          value: status,
          label: name(`statuses.${status}`),
        })),
      },
      { name: 'note', kind: 'textarea', max: 500 },
    ],
  };
}

// Who is waiting for a sold-out pack to come back.
export function stockAlertsResource(name: Name): Resource<StockAlert> {
  const state = (row: StockAlert) => (row.notifiedAt ? 'TOLD' : 'WAITING');
  return {
    key: 'stockAlerts',
    path: '/admin/stock-alerts',
    list: 'paged',
    searchable: false,
    canCreate: false,
    canDelete: false,
    rowId: (row) => row.id,
    rowLabel: (row) => row.contact,
    initialSort: { key: 'createdAt', direction: 'desc' },
    modalSize: 'sm',
    formRow: (row) => ({ status: state(row) }),
    columns: [
      {
        key: 'product',
        cell: (row) => (
          <>
            <div className="font-medium">{row.productNameEn}</div>
            <div className="text-muted-foreground">
              {row.packLabel} · {row.sku}
            </div>
          </>
        ),
        sortValue: (row) => row.productNameEn,
      },
      { key: 'contact', cell: (row) => row.contact, sortValue: (row) => row.contact },
      {
        key: 'status',
        cell: (row) => <Badge tone={tone(state(row))}>{name(`statuses.${state(row)}`)}</Badge>,
        sortValue: (row) => state(row),
      },
      {
        key: 'createdAt',
        cell: (row) => formatDate(row.createdAt, 'en'),
        sortValue: (row) => row.createdAt,
      },
    ],
    fields: [
      {
        name: 'status',
        kind: 'select',
        required: true,
        options: ALERT_STATES.map((status) => ({
          value: status,
          label: name(`statuses.${status}`),
        })),
      },
    ],
  };
}
