import { request, type Schema } from '@/lib/api';
import { createWithFreeCode } from '@/features/kits';

import type { Puja } from '../types';

type Requirement = Schema<'AdminRequirementResponse'>;

// A puja made again under a new name, with its samagri list, kept off the website until it is checked.
export async function clonePuja(id: string, suffix: { ne: string; en: string }) {
  const [source, requirements] = await Promise.all([
    request<Puja>('GET', `/admin/pujas/${id}`),
    request<Requirement[]>('GET', `/admin/pujas/${id}/requirements`),
  ]);
  const copy = await createWithFreeCode(
    `${source.code}_COPY`,
    (code) =>
      request<Puja>('POST', '/admin/pujas', {
        body: {
          code,
          nameNe: `${source.nameNe} ${suffix.ne}`.slice(0, 160),
          nameEn: `${source.nameEn} ${suffix.en}`.slice(0, 160),
          nameRomanized: source.nameRomanized,
          aliases: source.aliases,
          type: source.type,
          traditions: source.traditions,
          summaryNe: source.summaryNe,
          summaryEn: source.summaryEn,
          descriptionNe: source.descriptionNe,
          descriptionEn: source.descriptionEn,
          detailsNe: source.detailsNe,
          detailsEn: source.detailsEn,
          imageUrl: source.imageUrl,
          mantraId: source.mantraId,
          groupId: source.groupId,
          metaTitle: source.metaTitle,
          metaDescription: source.metaDescription,
          isActive: false,
        },
      }),
    32,
  );
  for (const line of requirements) {
    await request('POST', `/admin/pujas/${copy.id}/requirements`, {
      body: {
        materialId: line.material.id,
        unitId: line.quantity.unit?.id ?? null,
        quantityType: line.quantity.type,
        quantityValue: line.quantity.value,
        requiredLevel: line.requiredLevel,
        specification: line.specification,
        notes: line.notes,
        sourceId: line.source?.id ?? null,
      },
    });
  }
  return copy;
}
