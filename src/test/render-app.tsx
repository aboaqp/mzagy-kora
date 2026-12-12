import { QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { AppShell } from '../components/AppShell';
import { createAppQueryClient } from '../data/queryClient';
import { LocaleProvider } from '../i18n/LocaleProvider';
import type { Locale } from '../i18n/translations';
import { AppRoutes } from '../routes';
import { ThemeProvider } from '../theme/ThemeProvider';

export function renderApp(initialPath = '/', locale?: Locale): RenderResult {
  if (locale) {
    window.localStorage.setItem('mzagy-locale', locale);
  }
  const ui: ReactElement = (
    <LocaleProvider>
      <ThemeProvider>
        <QueryClientProvider client={createAppQueryClient()}>
          <MemoryRouter initialEntries={[initialPath]}>
            <AppShell>
              <AppRoutes />
            </AppShell>
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
  return render(ui);
}
