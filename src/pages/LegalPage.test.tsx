import { cleanup, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test/render-app';

const forbidden = /\b(account|login|password)\b/i;

describe('Legal page', () => {
  it('states unofficial status, non-affiliation, read-only access, and the D-25b contact in English', () => {
    renderApp('/legal', 'en');

    const text = document.body.textContent ?? '';
    expect(screen.getByRole('heading', { name: 'Legal notice' })).toBeInTheDocument();
    expect(text).toContain('independent and unofficial');
    expect(text).toContain(
      'not affiliated with Fantasy Premier League or the Premier League',
    );
    expect(text).toContain('Read-only with respect to FPL');
    expect(text).toContain('167242025+Mlesh7l@users.noreply.github.com');
    expect(text).toContain('stay on this device');
    expect(text).not.toMatch(forbidden);

    const emailLink = screen.getByRole('link', {
      name: '167242025+Mlesh7l@users.noreply.github.com',
    });
    expect(emailLink).toHaveAttribute(
      'href',
      'mailto:167242025+Mlesh7l@users.noreply.github.com',
    );

    const backLink = screen.getByRole('link', { name: 'Back to Dashboard' });
    expect(backLink).toHaveAttribute('href', '/');
    expect(backLink).toHaveClass('min-h-11');
    const heading = screen.getByRole('heading', { name: 'Legal notice' });
    expect(
      backLink.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows the same legal content in Arabic with the contact address', () => {
    renderApp('/legal', 'ar');

    const text = document.body.textContent ?? '';
    expect(screen.getByRole('heading', { name: 'النص القانوني' })).toBeInTheDocument();
    expect(text).toContain('مستقل وغير رسمي');
    expect(text).toContain('Fantasy Premier League');
    expect(text).toContain('167242025+Mlesh7l@users.noreply.github.com');
    expect(screen.getByRole('link', { name: 'العودة إلى لوحة التحكم' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('contains no forbidden wording on any English placeholder page', () => {
    for (const path of ['/', '/teams', '/planner', '/compare', '/explore', '/legal']) {
      window.localStorage.clear();
      const { unmount } = renderApp(path, 'en');
      expect(document.body.textContent ?? '', path).not.toMatch(forbidden);
      unmount();
      cleanup();
    }
  });
});
