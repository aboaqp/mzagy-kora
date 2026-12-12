import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { stubSystemPreference } from '../test/match-media';
import { ThemeProvider, useTheme } from './ThemeProvider';

function Harness() {
  const { theme } = useTheme();
  return <span data-testid="theme">{theme}</span>;
}

describe('ThemeProvider (dark-only)', () => {
  it('is always dark even with a stored light preference', () => {
    window.localStorage.setItem('mzagy-theme', 'light');
    stubSystemPreference(false);
    render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('mzagy-theme')).toBe('light');
  });

  it('is always dark with a light system preference and no stored theme', () => {
    stubSystemPreference(true);
    render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('mzagy-theme')).toBeNull();
  });
});
