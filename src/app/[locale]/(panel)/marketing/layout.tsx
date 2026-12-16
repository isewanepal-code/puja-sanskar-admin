import { MarketingHeader } from '@/features/marketing';
import { resolveLocale } from '@/i18n/server';

export default async function MarketingLayout({
  children,
  params,
}: LayoutProps<'/[locale]/marketing'>) {
  await resolveLocale(params);

  return (
    <div className="grid grid-cols-1 gap-6">
      <MarketingHeader />
      {children}
    </div>
  );
}
