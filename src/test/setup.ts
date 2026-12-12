import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { installFakeIndexedDB } from './fake-indexeddb';
import { stubSystemPreference } from './match-media';

installFakeIndexedDB();
stubSystemPreference(false);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.lang = 'ar';
  document.documentElement.dir = 'rtl';
  stubSystemPreference(false);
});
