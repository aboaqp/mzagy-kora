import { Link } from 'react-router';
import { useLocale } from '../i18n/LocaleProvider';

export function LegalPage() {
  const { t } = useLocale();
  const email = t('legal.contactEmail');

  return (
    <section
      aria-labelledby="legal-title"
      className="relative max-w-prose overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <Link
        to="/"
        className="mb-5 inline-flex min-h-11 items-center rounded-xl border border-line bg-canvas px-3.5 text-sm font-bold text-accent shadow-sm transition motion-safe:hover:-translate-y-px motion-safe:hover:text-ink motion-safe:active:scale-95"
      >
        {t('legal.back')}
      </Link>
      <h1 id="legal-title" className="text-3xl font-bold leading-tight">
        {t('legal.title')}
      </h1>

      <h2 className="mt-8 border-t border-line pt-6 text-lg font-bold">
        {t('legal.independentTitle')}
      </h2>
      <p className="mt-2 leading-relaxed text-muted">{t('legal.independentBody')}</p>

      <h2 className="mt-8 border-t border-line pt-6 text-lg font-bold">{t('legal.readonlyTitle')}</h2>
      <p className="mt-2 leading-relaxed text-muted">{t('legal.readonlyBody')}</p>

      <h2 className="mt-8 border-t border-line pt-6 text-lg font-bold">{t('legal.dataTitle')}</h2>
      <p className="mt-2 leading-relaxed text-muted">{t('legal.dataBody')}</p>

      <h2 className="mt-8 border-t border-line pt-6 text-lg font-bold">{t('legal.contactTitle')}</h2>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 leading-relaxed text-muted">
        <span>{t('legal.contactBody')}</span>
        <a
          href={`mailto:${email}`}
          dir="ltr"
          className="inline-flex min-h-11 items-center rounded-lg border border-line bg-canvas px-3 py-1.5 font-semibold text-accent underline underline-offset-4 transition motion-safe:hover:-translate-y-px motion-safe:hover:text-ink motion-safe:active:scale-95"
        >
          {email}
        </a>
      </p>
    </section>
  );
}
