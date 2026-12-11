import { BrowserRouter } from 'react-router';
import { AppShell } from './components/AppShell';
import { LocaleProvider } from './i18n/LocaleProvider';
import { UpdatePromptContainer } from './pwa/UpdatePromptContainer';
import { AppRoutes } from './routes';
import { ThemeProvider } from './theme/ThemeProvider';

export default function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <BrowserRouter>
          <AppShell>
            <AppRoutes />
          </AppShell>
          <UpdatePromptContainer />
        </BrowserRouter>
      </ThemeProvider>
    </LocaleProvider>
  );
}
