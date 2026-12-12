import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router';
import { AppShell } from './components/AppShell';
import { createAppQueryClient } from './data/queryClient';
import { LocaleProvider } from './i18n/LocaleProvider';
import { UpdatePromptContainer } from './pwa/UpdatePromptContainer';
import { AppRoutes } from './routes';
import { ThemeProvider } from './theme/ThemeProvider';

export default function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <QueryClientProvider client={createAppQueryClient()}>
          <BrowserRouter>
            <AppShell>
              <AppRoutes />
            </AppShell>
            <UpdatePromptContainer />
          </BrowserRouter>
        </QueryClientProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}
