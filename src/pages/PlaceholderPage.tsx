import { useLocale } from '../i18n/LocaleProvider';
import type { NavDestinationId } from '../components/NavIcon';

export function PlaceholderPage({ page }: { page: NavDestinationId }) {
  const { t } = useLocale();

  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title" className="text-2xl font-bold leading-snug">
        {t(`pages.${page}.title`)}
      </h1>
      <p className="mt-3 max-w-prose text-base leading-relaxed">{t(`pages.${page}.description`)}</p>
      <p className="mt-5 inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-muted">
        {t(`pages.${page}.placeholder`)}
      </p>
    </section>
  );
}
