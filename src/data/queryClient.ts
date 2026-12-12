import { QueryClient } from '@tanstack/react-query';

// No automatic query retries: the proxy already applies the D-31 retry
// policy upstream, and local reads fail fast so the UI can offer its own
// explicit retry control.
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}
