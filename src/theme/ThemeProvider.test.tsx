import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { stubSystemPreference } from '../test/match-media';
import { ThemeProvider, useTheme } from './ThemeProvider';

function Harness() {
  const { theme, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <button type="button" onClick={toggleTheme}>
        toggle
      </button>
    </div>
  );
}

describe('ThemeProvider', () => {
  it('follows a light system preference by default', () => {
    stubSystemPreference(true);
    render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('mzagy-theme')).toBeNull();
  });

  it('follows a dark system preference by default', () => {
    stubSystemPreference(false);
    render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('toggle changes the theme and persists the choice', async () => {
    const user = userEvent.setup();
    stubSystemPreference(false);
    render(
      <ThemeProvider>
        <Harness />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'toggle' }));

    expect(screen.getByTestId('theme')).toHaveTextContent('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('mzagy-theme')).toBe('light');
  });
});
