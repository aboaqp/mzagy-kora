import { NavIcon, type NavDestinationId } from '../components/icons';
import { useLocale } from '../i18n/LocaleProvider';

export function PlaceholderPage({ page }: { page: NavDestinationId }) {
  const { t } = useLocale();

  return (
    <section
      aria-labelledby="page-title"
      className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas text-neon-a">
        <NavIcon id={page} className="h-6 w-6" duotone />
      </span>
      <h1 id="page-title" className="mt-5 text-3xl font-bold leading-tight">
        {t(`pages.${page}.title`)}
      </h1>
      <p className="mt-3 max-w-prose leading-relaxed text-muted">{t(`pages.${page}.description`)}</p>
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        className="mx-auto mt-6 block h-20 w-20 text-neon-a opacity-35"
      >
        <circle cx="100" cy="100" r="82" strokeWidth="7" />
        <circle cx="100" cy="100" r="10" fill="currentColor" stroke="none" />
      </svg>
      <p className="mt-6 inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-semibold text-muted">
        {t(`pages.${page}.placeholder`)}
      </p>
    </section>
  );
}
