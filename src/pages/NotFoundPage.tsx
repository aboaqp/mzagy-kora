import { Link } from 'react-router';
import { useLocale } from '../i18n/LocaleProvider';

export function NotFoundPage() {
  const { t } = useLocale();

  return (
    <section aria-labelledby="not-found-title">
      <h1 id="not-found-title" className="text-2xl font-bold leading-snug">
        {t('notFound.title')}
      </h1>
      <p className="mt-3 leading-relaxed">{t('notFound.body')}</p>
      <Link
        to="/"
        className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-accent-bg px-4 py-2 font-bold text-on-accent"
      >
        {t('notFound.back')}
      </Link>
    </section>
  );
}
