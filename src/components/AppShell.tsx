import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useLocale } from '../i18n/LocaleProvider';
import { useTheme } from '../theme/ThemeProvider';
import { MoonIcon, NavIcon, SunIcon, type NavDestinationId } from './icons';

interface Destination {
  id: NavDestinationId;
  path: string;
}

const destinations: Destination[] = [
  { id: 'dashboard', path: '/' },
  { id: 'teams', path: '/teams' },
  { id: 'planner', path: '/planner' },
  { id: 'compare', path: '/compare' },
  { id: 'explore', path: '/explore' },
];

const buttonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-sm transition motion-safe:hover:-translate-y-px motion-safe:hover:border-accent motion-safe:hover:text-accent motion-safe:active:scale-95';

export function AppShell({ children }: { children: ReactNode }) {
  const { locale, toggleLocale, t } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const themeActionLabel = theme === 'dark' ? t('actions.switchToLight') : t('actions.switchToDark');
  const languageActionLabel = locale === 'ar' ? t('actions.english') : t('actions.arabic');

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-canvas text-ink md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-accent-bg focus:px-4 focus:font-bold focus:text-on-accent"
      >
        {t('app.skipToContent')}
      </a>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -end-28 -top-28 h-80 w-80 rounded-full bg-neon-a/20 blur-3xl" />
        <div className="absolute -bottom-32 -start-20 h-96 w-96 rounded-full bg-neon-b/15 blur-3xl" />
        <div className="absolute start-1/3 top-1/2 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
      </div>

      <aside className="bg-surface md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:border-e md:border-line">
        <div className="hidden items-center gap-3 border-b border-line px-5 pb-4 pt-6 md:flex">
          <img src="/logo.svg" alt="" width="40" height="40" className="h-10 w-10 shrink-0" />
          <div className="min-w-0">
            <p className="text-base font-bold leading-tight">{t('app.name')}</p>
            {t('app.name') !== t('app.nameLatin') && (
              <p className="text-xs font-semibold text-muted" dir="ltr">
                {t('app.nameLatin')}
              </p>
            )}
          </div>
        </div>

        <nav
          aria-label={t('nav.primary')}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.12)] md:static md:mt-3 md:border-t-0 md:bg-transparent md:pb-0 md:shadow-none"
        >
          <ul className="grid grid-cols-5 gap-1 px-2 py-2 md:flex md:flex-col md:gap-1 md:px-3 md:py-0">
            {destinations.map((destination) => (
              <li key={destination.id}>
                <NavLink
                  to={destination.path}
                  className={({ isActive }) =>
                    [
                      'flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-semibold transition motion-safe:active:scale-[0.98]',
                      'md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:py-2 md:text-sm',
                      isActive
                        ? 'bg-accent-bg font-bold text-on-accent shadow-sm'
                        : 'text-ink motion-safe:hover:bg-canvas',
                    ].join(' ')
                  }
                >
                  {({ isActive }) => (
                    <>
                      <NavIcon id={destination.id} className="h-6 w-6 shrink-0" duotone={isActive} />
                      <span className="text-center text-[10px] font-semibold leading-tight min-[420px]:text-xs md:text-sm [overflow-wrap:anywhere]">
                        {t(`nav.${destination.id}`)}
                      </span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-canvas shadow-sm">
          <div className="mx-auto flex min-h-16 w-full max-w-3xl flex-wrap items-center gap-2 px-4 py-2 md:px-6">
            <div className="flex items-center gap-2 md:hidden">
              <img src="/logo.svg" alt="" width="36" height="36" className="h-9 w-9 shrink-0" />
              <p className="text-base font-bold">{t('app.name')}</p>
            </div>
            <div className="ms-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={themeActionLabel}
                className={`${buttonClass} min-w-11`}
              >
                {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
              </button>
              <button type="button" onClick={toggleLocale} className={buttonClass}>
                {languageActionLabel}
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 pb-32 md:px-6 md:pb-12"
        >
          <div key={pathname} className="page-enter">
            {children}
          </div>

          <footer className="mt-16 border-t border-line pt-6 text-sm text-muted">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>{t('app.foundation')}</p>
              <Link
                to="/legal"
                className="inline-flex min-h-11 items-center rounded-xl px-3 font-semibold text-accent underline underline-offset-4 transition-colors motion-safe:hover:bg-surface motion-safe:hover:text-ink"
              >
                {t('nav.legal')}
              </Link>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
