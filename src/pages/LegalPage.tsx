import type { ReactElement } from 'react';
import { Link } from 'react-router';
import {
  CheckIcon,
  ExternalLinkIcon,
  InfoIcon,
  PlannerIcon,
  ShieldIcon,
  TeamsIcon,
  type IconComponentProps,
} from '../components/icons';
import { useLocale } from '../i18n/LocaleProvider';

const backLinkClass =
  'mb-5 inline-flex min-h-11 items-center rounded-xl border border-line bg-canvas px-3.5 text-sm font-bold text-accent shadow-sm transition motion-safe:hover:-translate-y-px motion-safe:hover:text-ink motion-safe:active:scale-95';

const featureBadgeClass =
  'inline-flex shrink-0 items-center rounded-full border border-neon-b-deep bg-canvas px-3 py-1 text-xs font-bold text-ink';

interface FeatureCard {
  icon: (props: IconComponentProps) => ReactElement;
  titleKey: string;
  bodyKey: string;
}

const features: FeatureCard[] = [
  { icon: TeamsIcon, titleKey: 'legal.featureTeamsTitle', bodyKey: 'legal.featureTeamsBody' },
  { icon: PlannerIcon, titleKey: 'legal.featurePlannerTitle', bodyKey: 'legal.featurePlannerBody' },
];

interface TermCard {
  icon: (props: IconComponentProps) => ReactElement;
  cardClass: string;
  chipClass: string;
  titleKey: string;
  subtitleKey: string;
  itemKeys: readonly string[];
}

const termCards: TermCard[] = [
  {
    icon: CheckIcon,
    cardClass: 'app-card-gradient',
    chipClass: 'border-accent/50 bg-accent/15 text-accent',
    titleKey: 'legal.doesTitle',
    subtitleKey: 'legal.doesSubtitle',
    itemKeys: ['legal.doesItem1', 'legal.doesItem2', 'legal.doesItem3'],
  },
  {
    icon: ShieldIcon,
    cardClass: 'app-card-gradient',
    chipClass: 'border-neon-b/50 bg-neon-b/15 text-neon-b',
    titleKey: 'legal.doesntTitle',
    subtitleKey: 'legal.doesntSubtitle',
    itemKeys: [
      'legal.doesntItem1',
      'legal.doesntItem2',
      'legal.doesntItem3',
      'legal.doesntItem4',
    ],
  },
  {
    icon: InfoIcon,
    cardClass: 'app-card-gradient',
    chipClass: 'border-neon-a/50 bg-neon-a/15 text-neon-a',
    titleKey: 'legal.knowTitle',
    subtitleKey: 'legal.knowSubtitle',
    itemKeys: ['legal.knowItem1', 'legal.knowItem2', 'legal.knowItem3'],
  },
];

export function LegalPage() {
  const { locale, t } = useLocale();
  const email = t('legal.contactEmail');
  const lastUpdated = new Intl.DateTimeFormat(
    locale === 'ar' ? 'ar-EG' : 'en-GB',
    { dateStyle: 'medium' },
  ).format(new Date(2026, 11, 12, 12));

  return (
    <section
      aria-labelledby="legal-title"
      className="relative w-full overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-sm md:p-8"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-neon-a via-accent to-neon-b"
      />
      <div
        aria-hidden="true"
        className="legal-glow -end-24 -top-24 h-64 w-64 opacity-20"
        style={{ backgroundColor: 'var(--neon-b)' }}
      />
      <div
        aria-hidden="true"
        className="legal-glow -bottom-24 -start-24 h-64 w-64 opacity-15"
        style={{ backgroundColor: 'var(--neon-a)' }}
      />
      <div className="relative">
        <Link to="/" className={backLinkClass}>
          {t('legal.back')}
        </Link>

        <p>
          <span className="inline-flex min-h-11 items-center rounded-full border border-line bg-canvas px-4 py-2 text-sm font-bold text-accent">
            {t('legal.title')}
          </span>
        </p>
        <h1 id="legal-title" className="mt-4 text-3xl font-bold leading-tight md:text-4xl">
          <span className="block">{t('legal.taglineLine1')}</span>
          <span className="block text-accent">{t('legal.taglineLine2')}</span>
        </h1>
        <p className="mt-3 text-sm text-muted">
          {t('legal.lastUpdated')} {lastUpdated}
        </p>

        <h2 className="mt-10 text-2xl font-bold">{t('legal.featuresTitle')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {features.map((feature) => {
            const FeatureIcon = feature.icon;
            return (
              <article
                key={feature.titleKey}
                className="app-card-gradient rounded-2xl border border-line p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-neon-a">
                    <FeatureIcon className="h-6 w-6" duotone />
                  </span>
                  <span className={featureBadgeClass}>{t('legal.badgeSoon')}</span>
                </div>
                <h3 className="mt-4 text-xl font-bold leading-snug">
                  {t(feature.titleKey)}
                </h3>
                <p className="mt-2 leading-relaxed text-muted">
                  {t(feature.bodyKey)}
                </p>
              </article>
            );
          })}
        </div>

        <h2 className="mt-10 text-2xl font-bold">{t('legal.termsTitle')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {termCards.map((card) => {
            const TermIcon = card.icon;
            return (
              <article
                key={card.titleKey}
                className={`rounded-2xl border border-line p-5 shadow-sm ${card.cardClass}`}
              >
                <span
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border ${card.chipClass}`}
                >
                  <TermIcon className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-lg font-bold leading-snug">
                  {t(card.titleKey)}
                </h3>
                <p className="mt-1 text-sm font-semibold text-muted">
                  {t(card.subtitleKey)}
                </p>
                <ul className="mt-3 flex flex-col gap-2">
                  {card.itemKeys.map((itemKey) => (
                    <li key={itemKey} className="flex gap-2 leading-relaxed">
                      <span
                        aria-hidden="true"
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current"
                      />
                      <span>{t(itemKey)}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <div className="app-card-gradient mt-10 rounded-2xl border border-line p-6 text-center shadow-sm">
          <h2 className="text-xl font-bold leading-relaxed">
            {t('legal.decisionTitle')}
          </h2>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`mailto:${email}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent-bg px-5 py-2 text-sm font-bold text-on-accent shadow-sm transition motion-safe:hover:-translate-y-px motion-safe:active:scale-95"
            >
              {t('legal.contactUs')}
            </a>
            <a
              href="https://fantasy.premierleague.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-2 text-sm font-bold text-ink shadow-sm transition motion-safe:hover:-translate-y-px motion-safe:hover:border-accent motion-safe:active:scale-95"
            >
              {t('legal.officialSite')}
              <ExternalLinkIcon className="h-5 w-5 shrink-0" />
            </a>
          </div>
          <p className="mt-4">
            <a
              href="#full-terms"
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-accent underline underline-offset-4 transition-colors motion-safe:hover:text-ink"
            >
              {t('legal.fullTerms')}
            </a>
          </p>
        </div>

        <section id="full-terms" className="scroll-mt-24 mt-12">
          <div className="max-w-prose">
            <h2 className="text-2xl font-bold">{t('legal.independentTitle')}</h2>
            <p className="mt-3 leading-relaxed text-muted">
              {t('legal.independentBody')}
            </p>

            <h2 className="mt-8 text-2xl font-bold">{t('legal.readonlyTitle')}</h2>
            <p className="mt-3 leading-relaxed text-muted">
              {t('legal.readonlyBody')}
            </p>

            <h2 className="mt-8 text-2xl font-bold">{t('legal.dataTitle')}</h2>
            <p className="mt-3 leading-relaxed text-muted">{t('legal.dataBody')}</p>

            <h2 className="mt-8 text-2xl font-bold">{t('legal.contactTitle')}</h2>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 leading-relaxed text-muted">
              <span>{t('legal.contactBody')}</span>
              <a
                href={`mailto:${email}`}
                dir="ltr"
                className="inline-flex min-h-11 items-center rounded-lg border border-line bg-canvas px-3 py-1.5 font-semibold text-accent underline underline-offset-4 transition motion-safe:hover:-translate-y-px motion-safe:hover:text-ink motion-safe:active:scale-95 [overflow-wrap:anywhere]"
              >
                {email}
              </a>
            </p>
          </div>
        </section>
      </div>
    </section>
  );
}
