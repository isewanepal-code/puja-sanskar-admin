import { getTranslations } from 'next-intl/server';

import { Icon } from '@/components/icons';
import { navigation } from '@/config/navigation';
import { can, type Permission } from '@/config/permissions';
import { Link } from '@/i18n/navigation';

// Which menu pages give a report, by what the report is about. Names, links and who may
// open each come from the menu itself.
const GROUPS = {
  sales: ['analysis', 'salesBook', 'reports', 'orders', 'bills', 'customerReturns', 'customers'],
  money: ['profitAndLoss', 'dayBook', 'receivables', 'vat', 'expenses', 'money'],
  buying: [
    'purchaseBook',
    'supplierStatement',
    'buying',
    'supplierPayments',
    'purchaseReturns',
    'suppliers',
  ],
  stock: ['stock', 'flowWork', 'losses', 'items', 'kits', 'pujaList'],
  website: ['searchTerms', 'stockAlerts', 'listPhotos', 'messages'],
} as const;

export async function ReportIndex({ permissions }: { permissions: readonly string[] }) {
  const t = await getTranslations('reports.index');
  const panel = (await getTranslations('panel')) as unknown as (key: string) => string;
  const sections = navigation.flatMap((group) => group.sections);
  return (
    <div className="grid gap-8">
      <p className="text-sm text-muted-foreground">{t('how')}</p>
      {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((group) => {
        const open = GROUPS[group]
          .map((key) => sections.find((section) => section.key === key))
          .filter((section) => section !== undefined)
          .filter(
            (section) => !section.permission || can(permissions, section.permission as Permission),
          );
        if (open.length === 0) return null;
        return (
          <section key={group} className="grid gap-3">
            <h2 className="text-base font-semibold">{t(group)}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {open.map((section) => (
                <Link
                  key={section.key}
                  href={section.href}
                  className="panel flex items-start gap-3 transition-colors hover:border-primary"
                >
                  <Icon name={section.icon} size={20} className="mt-0.5 shrink-0 text-primary" />
                  <span className="grid gap-0.5">
                    <span className="font-medium">{panel(`sections.${section.key}`)}</span>
                    <span className="text-xs text-muted-foreground">
                      {panel(`sectionHelp.${section.key}`)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
