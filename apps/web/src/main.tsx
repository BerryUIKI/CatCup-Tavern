import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { matchLocale } from './i18n/locales';
import { ApiError } from './lib/api';
import './styles.css';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            retry: (failureCount, error) => {
                if (error instanceof ApiError && error.status < 500) {
                    return false;
                }
                return failureCount < 1;
            },
            refetchOnWindowFocus: false,
            staleTime: 15_000,
        },
    },
});

const rootElement = document.getElementById('root');
if (!rootElement) {
    throw new Error('Root element not found');
}

// Before a profile exists there is no saved language to read, so the sign-in
// screen opens in the browser's own preference. `LocaleSync` replaces it with
// `ui.language` as soon as settings resolve, which is also what makes a saved
// choice survive a browser set to something else.
const initialLocale = matchLocale(navigator.languages ?? [navigator.language]);

createRoot(rootElement).render(
    <StrictMode>
        <I18nProvider initialLocale={initialLocale}>
            <QueryClientProvider client={queryClient}>
                <App />
            </QueryClientProvider>
        </I18nProvider>
    </StrictMode>,
);
