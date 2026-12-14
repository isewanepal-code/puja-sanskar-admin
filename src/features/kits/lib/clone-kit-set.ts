import { codeOf, createWithFreeCode } from '../components/kit-package';
import { packagesFromSet, type Kit } from './kit-set';
import { createSet, type SetShared } from './kit-set-save';

// A whole kit (every package it has) made again under a new name, to be changed from there.
export function cloneKitSet(set: Kit[], suffix: { ne: string; en: string }) {
  const lead = set[0]!;
  const shared: SetShared = {
    pujaId: lead.puja?.id ?? '',
    nameNe: `${lead.nameNe} ${suffix.ne}`.slice(0, 160),
    nameEn: `${lead.nameEn} ${suffix.en}`.slice(0, 160),
    nameRomanized: '',
    aliases: '',
    description: lead.description ?? '',
    images: JSON.stringify(
      lead.images.map(({ url, altText }) => ({ url, altText: altText ?? null })),
    ),
  };
  const packages = packagesFromSet(set);
  return createWithFreeCode(codeOf(shared.nameEn), (code) => createSet(code, shared, packages));
}
