import type { ReactElement } from 'react';
import { Link } from 'react-router';
import {
  CheckIcon,
  ExternalLinkIcon,
  PlannerIcon,
  ShieldIcon,
  TeamsIcon,
  type IconComponentProps,
} from '../components/icons';
import { useLocale } from '../i18n/LocaleProvider';

const backLinkClass =
  'inline-flex min-h-11 items-center rounded-xl border border-line bg-canvas px-3.5 text-sm font-bold text-accent shadow-sm transition motion-safe:hover:-translate-y-px motion-safe:hover:text-ink motion-safe:active:scale-95';

const featureBadgeClass =
  'inline-flex shrink-0 items-center rounded-full border border-neon-b-deep bg-canvas px-3 py-1 text-xs font-bold text-ink';

interface FeatureCard {
  icon: (props: IconComponentProps) => ReactElement;
  cardClass: string;
  titleKey: string;
  bodyKey: string;
}

const features: FeatureCard[] = [
  { icon: TeamsIcon, cardClass: 'legal-tint-cyan', titleKey: 'legal.featureTeamsTitle', bodyKey: 'legal.featureTeamsBody' },
  { icon: PlannerIcon, cardClass: 'legal-tint-accent', titleKey: 'legal.featurePlannerTitle', bodyKey: 'legal.featurePlannerBody' },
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
    cardClass: 'legal-tint-accent',
    chipClass: 'border-accent/50 bg-accent/15 text-accent',
    titleKey: 'legal.doesTitle',
    subtitleKey: 'legal.doesSubtitle',
    itemKeys: ['legal.doesItem1', 'legal.doesItem2', 'legal.doesItem3'],
  },
  {
    icon: ShieldIcon,
    cardClass: 'legal-tint-violet',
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
];

export function LegalPage() {
  const { t } = useLocale();
  const email = t('legal.contactEmail');

  return (
    <div className="relative mt-4">
      <p className="absolute -top-4 start-4 z-10">
        <span className="inline-flex items-center rounded-full bg-accent-bg px-4 py-1.5 text-sm font-bold text-on-accent shadow-sm">
          {t('legal.title')}
        </span>
      </p>
      <section
        aria-labelledby="legal-title"
        className="relative w-full overflow-hidden rounded-2xl border border-line bg-surface p-4 pt-6 shadow-sm md:p-6 md:pt-7"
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
        <div className="legal-banner rounded-2xl border border-accent/40 p-4 md:p-5">
          <div className="flex justify-end">
            <Link to="/" className={backLinkClass}>
              {t('legal.back')}
            </Link>
          </div>
          <h1 id="legal-title" className="mt-2 text-3xl font-bold leading-tight md:text-4xl">
          <span className="block">{t('legal.taglineLine1')}</span>
            <span className="block text-accent">{t('legal.taglineLine2')}</span>
          </h1>
        </div>

        <h2 className="mt-6 text-2xl font-bold">{t('legal.featuresTitle')}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {features.map((feature) => {
            const FeatureIcon = feature.icon;
            return (
              <article
                key={feature.titleKey}
                className={`rounded-2xl border border-line p-4 shadow-sm ${feature.cardClass}`}
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-neon-a">
                    <FeatureIcon className="h-6 w-6" duotone />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-xl font-bold leading-snug">
                        {t(feature.titleKey)}
                      </h3>
                      <span className={featureBadgeClass}>{t('legal.badgeSoon')}</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-muted">
                      {t(feature.bodyKey)}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <h2 className="mt-6 text-2xl font-bold">{t('legal.termsTitle')}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {termCards.map((card) => {
            const TermIcon = card.icon;
            return (
              <article
                key={card.titleKey}
                className={`rounded-2xl border border-line p-4 shadow-sm ${card.cardClass}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${card.chipClass}`}
                  >
                    <TermIcon className="h-6 w-6" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold leading-snug">
                      {t(card.titleKey)}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-muted">
                      {t(card.subtitleKey)}
                    </p>
                  </div>
                </div>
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

        <div className="app-card-gradient mt-6 rounded-2xl border border-line p-5 text-center shadow-sm">
          <h2 className="text-xl font-bold leading-relaxed">
            {t('legal.decisionTitle')}
          </h2>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`mailto:${email}`}
              className="legal-deep-gradient inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2 text-sm font-bold text-white shadow-sm transition motion-safe:hover:-translate-y-px motion-safe:active:scale-95"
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

        <section id="full-terms" className="scroll-mt-24 mt-8">
          <div className="max-w-prose">
            <h2 className="text-2xl font-bold">{t('legal.independentTitle')}</h2>
            <p className="mt-3 leading-relaxed text-muted">
              {t('legal.independentBody')}
            </p>

            <h2 className="mt-5 text-2xl font-bold">{t('legal.dataTitle')}</h2>
            <p className="mt-3 leading-relaxed text-muted">{t('legal.dataBody')}</p>

            <h2 className="mt-5 text-2xl font-bold">{t('legal.contactTitle')}</h2>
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
    </div>
  );
}
