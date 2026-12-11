import { Link } from 'react-router';
import { useLocale } from '../i18n/LocaleProvider';

export function NotFoundPage() {
  const { t } = useLocale();

  return (
    <section
      aria-labelledby="not-found-title"
      className="rounded-2xl border border-line bg-surface p-6 shadow-sm md:p-8"
    >
      <p aria-hidden="true" className="text-5xl font-bold leading-none text-accent">
        404
      </p>
      <h1 id="not-found-title" className="mt-4 text-3xl font-bold leading-tight">
        {t('notFound.title')}
      </h1>
      <p className="mt-3 max-w-prose leading-relaxed text-muted">{t('notFound.body')}</p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-accent-bg px-4 py-2 font-bold text-on-accent shadow-sm"
      >
        {t('notFound.back')}
      </Link>
    </section>
  );
}
