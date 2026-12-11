import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { UpdatePrompt } from './UpdatePrompt';

describe('UpdatePrompt', () => {
  it('calls the reload handler when Reload is clicked', async () => {
    const user = userEvent.setup();
    const onReload = vi.fn();
    const onDismiss = vi.fn();
    window.localStorage.setItem('mzagy-locale', 'en');

    render(
      <LocaleProvider>
        <UpdatePrompt onReload={onReload} onDismiss={onDismiss} />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Reload' }));

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('calls the dismiss handler when Dismiss is clicked', async () => {
    const user = userEvent.setup();
    const onReload = vi.fn();
    const onDismiss = vi.fn();
    window.localStorage.setItem('mzagy-locale', 'en');

    render(
      <LocaleProvider>
        <UpdatePrompt onReload={onReload} onDismiss={onDismiss} />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onReload).not.toHaveBeenCalled();
  });
});
