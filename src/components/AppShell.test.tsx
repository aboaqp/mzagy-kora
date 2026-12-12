import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { stubSystemPreference } from '../test/match-media';
import { renderApp } from '../test/render-app';

const placeholderCases = [
  { path: '/', title: 'لوحة التحكم', placeholder: 'هذه الميزة لم تُبنَ بعد.' },
  { path: '/teams', title: 'الفرق', placeholder: 'هذه الميزة لم تُبنَ بعد.' },
  { path: '/planner', title: 'المخطط', placeholder: 'هذه الميزة لم تُبنَ بعد.' },
  { path: '/compare', title: 'المقارنة', placeholder: 'هذه الميزة لم تُبنَ بعد.' },
  { path: '/explore', title: 'استكشاف', placeholder: 'هذه الميزة لم تُبنَ بعد.' },
] as const;

describe('AppShell navigation', () => {
  it('renders all five destinations and marks the current one with aria-current', async () => {
    const user = userEvent.setup();
    renderApp('/');

    const navigation = screen.getByRole('navigation', { name: 'التنقل الرئيسي' });
    const links = within(navigation).getAllByRole('link');
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'لوحة التحكم',
      'الفرق',
      'المخطط',
      'المقارنة',
      'استكشاف',
    ]);

    const dashboard = within(navigation).getByRole('link', { name: /لوحة التحكم/ });
    const teams = within(navigation).getByRole('link', { name: /الفرق/ });
    const dashboardLabel = within(dashboard).getByText('لوحة التحكم');
    expect(dashboardLabel).not.toHaveClass('sr-only');
    expect(dashboardLabel).toHaveClass(
      'text-center',
      'text-[10px]',
      'min-[420px]:text-xs',
      'md:text-sm',
    );
    expect(dashboard).toHaveAttribute('aria-current', 'page');
    expect(teams).not.toHaveAttribute('aria-current');

    await user.click(teams);

    expect(screen.getByRole('heading', { name: 'الفرق' })).toBeInTheDocument();
    expect(within(navigation).getByRole('link', { name: /الفرق/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(navigation).getByRole('link', { name: /لوحة التحكم/ })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('tabs through the navigation and activates a destination with Enter', async () => {
    const user = userEvent.setup();
    renderApp('/');

    await user.tab();
    expect(screen.getByRole('link', { name: 'تخطي إلى المحتوى الرئيسي' })).toHaveFocus();

    await user.tab();
    const navigation = screen.getByRole('navigation', { name: 'التنقل الرئيسي' });
    const dashboard = within(navigation).getByRole('link', { name: /لوحة التحكم/ });
    expect(dashboard).toHaveFocus();

    await user.tab();
    const teams = within(navigation).getByRole('link', { name: /الفرق/ });
    expect(teams).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(screen.getByRole('heading', { name: 'الفرق' })).toBeInTheDocument();
    expect(teams).toHaveAttribute('aria-current', 'page');
  });

  it('switches language from the header and updates lang and dir', async () => {
    const user = userEvent.setup();
    renderApp('/');

    expect(
      within(screen.getByRole('complementary')).getAllByText('MZAGY KORA'),
    ).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(
      within(screen.getByRole('complementary')).getAllByText('MZAGY KORA'),
    ).toHaveLength(1);
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('toggles the theme from the header and persists it', async () => {
    const user = userEvent.setup();
    stubSystemPreference(false);
    renderApp('/');

    expect(document.documentElement.dataset.theme).toBe('dark');
    const themeButton = screen.getByRole('button', { name: 'التبديل إلى المظهر الفاتح' });
    expect(themeButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(themeButton).toHaveClass('min-w-11');
    await user.click(themeButton);

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('mzagy-theme')).toBe('light');
  });
});

describe('Placeholder pages', () => {
  it('renders the title and not-built line on each of the five pages', () => {
    for (const { path, title, placeholder } of placeholderCases) {
      window.localStorage.clear();
      const { unmount } = renderApp(path);

      expect(screen.getByRole('heading', { name: title }), path).toBeInTheDocument();
      expect(screen.getByText(placeholder), path).toBeInTheDocument();
      unmount();
      cleanup();
    }
  });

  it('renders the decorative corner motif', () => {
    renderApp('/');
    const motif = document.querySelector('svg[viewBox="0 0 200 200"]');

    expect(motif).not.toBeNull();
    expect(motif).toHaveAttribute('aria-hidden', 'true');
    expect(motif).toHaveClass('pointer-events-none', 'absolute');
  });

  it('has no button without a handler on the shell', async () => {
    const user = userEvent.setup();
    stubSystemPreference(false);
    renderApp('/');

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);

    const [themeButton, languageButton] = buttons;
    if (!themeButton || !languageButton) {
      throw new Error('Expected theme and language buttons');
    }

    await user.click(themeButton);
    expect(document.documentElement.dataset.theme).toBe('light');

    await user.click(languageButton);
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });
});
