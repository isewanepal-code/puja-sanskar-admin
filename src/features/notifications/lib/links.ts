import { routes } from '@/lib/routes';
import type { Schema } from '@/lib/api';

export type Notice = Schema<'AdminNoticeResponse'>;
export type NoticeType = Notice['type'];

// Where a notice takes the person who opens it: the thing it is about, or the list it is in.
export function noticeLink(notice: Pick<Notice, 'type' | 'entityId'>): string {
  switch (notice.type) {
    case 'ORDER_PLACED':
      return routes.order(notice.entityId);
    case 'CUSTOMER_SIGNED_UP':
      return routes.customers();
    case 'LIST_REQUEST':
      return routes.listPhotos();
    case 'RETURN_REQUEST':
      return routes.returnRequests();
    case 'QUESTION':
      return routes.questions();
    case 'REVIEW':
      return routes.reviews();
    case 'CONTACT_MESSAGE':
      return routes.messages();
  }
}
