import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { stubSystemPreference } from '../test/match-media';
import { renderApp } from '../test/render-app';

// M2 builds the dashboard (/), so it is no longer a placeholder. The
// remaining placeholder pages are planner, compare and explore.
const placeholderCases = [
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

  it('has no theme button and stays dark', () => {
    window.localStorage.setItem('mzagy-theme', 'light');
    stubSystemPreference(true);
    // Shell-only assertion on a placeholder page (the dashboard now
    // legitimately contains its own form buttons).
    renderApp('/planner');

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(
      screen.queryByRole('button', { name: 'التبديل إلى المظهر الفاتح' }),
    ).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('frames the footer legal link as a chip (no underline, border/shadow, href/name unchanged)', () => {
    renderApp('/');

    const footerLink = screen.getByRole('link', { name: 'بكل وضوح' });
    expect(footerLink).toHaveAttribute('href', '/legal');
    expect(footerLink).toHaveClass(
      'border',
      'border-line',
      'bg-surface',
      'px-4',
      'shadow-sm',
      'min-h-11',
      'text-accent',
    );
    expect(footerLink).not.toHaveClass('underline');
    expect(footerLink).not.toHaveClass('underline-offset-4');
  });
});

describe('Placeholder pages', () => {
  it('renders the title and not-built line on each placeholder page (M1 built /teams, M2 built /, the rest stay placeholders)', () => {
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
    renderApp('/planner');
    const motif = document.querySelector('svg[viewBox="0 0 200 200"]');

    expect(motif).not.toBeNull();
    expect(motif).toHaveAttribute('aria-hidden', 'true');
    expect(motif).toHaveClass('pointer-events-none', 'absolute');
  });

  it('has no button without a handler on the shell', async () => {
    const user = userEvent.setup();
    stubSystemPreference(false);
    renderApp('/planner');

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);

    const [languageButton] = buttons;
    if (!languageButton) {
      throw new Error('Expected the language button');
    }

    await user.click(languageButton);
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
