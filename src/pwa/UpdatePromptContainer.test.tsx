import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocaleProvider } from '../i18n/LocaleProvider';
import { UpdatePromptContainer } from './UpdatePromptContainer';

const mocks = vi.hoisted(() => ({
  updateServiceWorker: vi.fn(async (): Promise<void> => {}),
}));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [true],
    offlineReady: [false],
    updateServiceWorker: mocks.updateServiceWorker,
  }),
}));

describe('UpdatePromptContainer', () => {
  beforeEach(() => {
    mocks.updateServiceWorker.mockClear();
    window.localStorage.setItem('mzagy-locale', 'en');
  });

  it('reload button asks the service worker to update and reload', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider>
        <UpdatePromptContainer />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Reload' }));

    expect(mocks.updateServiceWorker).toHaveBeenCalledTimes(1);
    expect(mocks.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('dismiss button hides the prompt without reloading', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider>
        <UpdatePromptContainer />
      </LocaleProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument();
    expect(mocks.updateServiceWorker).not.toHaveBeenCalled();
  });
});
