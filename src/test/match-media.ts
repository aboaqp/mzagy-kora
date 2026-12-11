export function stubSystemPreference(prefersLight: boolean): void {
  const implementation = (query: string): MediaQueryList =>
    ({
      matches: query.includes('light') ? prefersLight : !prefersLight,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: implementation,
  });
}
