import { useLocale } from '../i18n/LocaleProvider';

export function LegalPage() {
  const { t } = useLocale();
  const email = t('legal.contactEmail');

  return (
    <section aria-labelledby="legal-title" className="max-w-prose">
      <h1 id="legal-title" className="text-2xl font-bold leading-snug">
        {t('legal.title')}
      </h1>

      <h2 className="mt-8 text-lg font-bold">{t('legal.independentTitle')}</h2>
      <p className="mt-2 leading-relaxed">{t('legal.independentBody')}</p>

      <h2 className="mt-8 text-lg font-bold">{t('legal.readonlyTitle')}</h2>
      <p className="mt-2 leading-relaxed">{t('legal.readonlyBody')}</p>

      <h2 className="mt-8 text-lg font-bold">{t('legal.dataTitle')}</h2>
      <p className="mt-2 leading-relaxed">{t('legal.dataBody')}</p>

      <h2 className="mt-8 text-lg font-bold">{t('legal.contactTitle')}</h2>
      <p className="mt-2 leading-relaxed">
        {t('legal.contactBody')}{' '}
        <a
          href={`mailto:${email}`}
          dir="ltr"
          className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
        >
          {email}
        </a>
      </p>
    </section>
  );
}
