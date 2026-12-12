import { NavIcon, type NavDestinationId } from '../components/icons';
import { useLocale } from '../i18n/LocaleProvider';

export function PlaceholderPage({ page }: { page: NavDestinationId }) {
  const { t } = useLocale();

  return (
    <section
      aria-labelledby="page-title"
      className="app-card-gradient relative overflow-hidden rounded-2xl border border-line p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        className="pointer-events-none absolute -bottom-20 -end-20 h-64 w-64 text-neon-a opacity-25"
      >
        <circle cx="100" cy="100" r="86" strokeWidth="1.5" />
        <path d="M100 14v172" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="5" fill="currentColor" stroke="none" />
      </svg>
      <div className="relative">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas text-neon-a">
          <NavIcon id={page} className="h-6 w-6" duotone />
        </span>
        <h1 id="page-title" className="mt-5 text-3xl font-bold leading-tight">
          {t(`pages.${page}.title`)}
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted">{t(`pages.${page}.description`)}</p>
        <p className="mt-6 inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-semibold text-muted">
          {t(`pages.${page}.placeholder`)}
        </p>
      </div>
    </section>
  );
}
