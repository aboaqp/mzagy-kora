import { useLocale } from '../i18n/LocaleProvider';

interface UpdatePromptProps {
  onReload: () => void;
  onDismiss: () => void;
}

export function UpdatePrompt({ onReload, onDismiss }: UpdatePromptProps) {
  const { t } = useLocale();

  return (
    <section
      aria-label={t('update.title')}
      className="app-card-gradient fixed inset-x-4 bottom-24 z-50 mx-auto w-auto max-w-md rounded-xl border border-line p-4 text-ink shadow-2xl md:bottom-6 md:start-6 md:end-auto md:ms-0"
    >
      <h2 className="text-base font-bold">{t('update.title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('update.body')}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onReload}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent-bg px-4 py-2 text-sm font-bold text-on-accent transition-colors"
        >
          {t('update.reload')}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors motion-safe:hover:border-accent"
        >
          {t('update.dismiss')}
        </button>
      </div>
    </section>
  );
}
