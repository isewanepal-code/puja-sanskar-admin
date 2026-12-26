import type { Schema } from '@/lib/api';

export type Platform = Schema<'SocialSaleDto'>['platform'];

// Where chat and phone sales come from, in the order the shop meets them most.
export const PLATFORMS = [
  'WHATSAPP',
  'MESSENGER',
  'INSTAGRAM',
  'VIBER',
  'TIKTOK',
  'PHONE',
  'OTHER',
] as const satisfies readonly Platform[];

// What a chat or phone sale needs besides the things sold.
export type SocialForm = {
  platform: Platform | '';
  fulfilment: 'DELIVERY' | 'PICKUP';
  addressLine: string;
  area: string;
  city: string;
  landmark: string;
  deliveryFee: string;
  handedOver: boolean;
  neededBy: string;
};

export const EMPTY_SOCIAL: SocialForm = {
  platform: '',
  fulfilment: 'PICKUP',
  addressLine: '',
  area: '',
  city: '',
  landmark: '',
  deliveryFee: '',
  handedOver: false,
  neededBy: '',
};
