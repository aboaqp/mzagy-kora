import { NavIcon, type NavDestinationId } from '../components/icons';
import { useLocale } from '../i18n/LocaleProvider';

export function PlaceholderPage({ page }: { page: NavDestinationId }) {
  const { t } = useLocale();

  return (
    <section
      aria-labelledby="page-title"
      className="rounded-2xl border border-line bg-surface p-6 shadow-sm md:p-8"
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas text-accent">
        <NavIcon id={page} className="h-6 w-6" />
      </span>
      <h1 id="page-title" className="mt-5 text-3xl font-bold leading-tight">
        {t(`pages.${page}.title`)}
      </h1>
      <p className="mt-3 max-w-prose leading-relaxed text-muted">{t(`pages.${page}.description`)}</p>
      <p className="mt-6 inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-semibold text-muted">
        {t(`pages.${page}.placeholder`)}
      </p>
    </section>
  );
}
