import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

export type Theme = 'dark';

interface ThemeContextValue {
  theme: Theme;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// Dark-only per owner decision (2026-12-12): stored preferences and the
// system colour scheme are ignored. Light tokens stay dormant in CSS.
export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.theme = 'dark';
  }, []);

  const value = useMemo<ThemeContextValue>(() => ({ theme: 'dark' }), []);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}
