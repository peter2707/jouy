import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthProvider } from '../components/auth-provider';
import { ChoicesProvider } from '../components/choices-provider';
import { FirstVisit } from '../components/first-visit';
import { SiteHeader } from '../components/site-header';
import { LANGUAGE_TAGS } from '../lib/i18n/choices';
import { getChoices, getText } from '../lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: 'Jouy', description: t('Post a task and get offers from people nearby.') };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { language, country } = await getChoices();

  return (
    <html lang={LANGUAGE_TAGS[language ?? 'en']}>
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, padding: 24 }}>
        {language && country ? (
          <ChoicesProvider value={{ language, country }}>
            <AuthProvider>
              <SiteHeader />
              {children}
            </AuthProvider>
          </ChoicesProvider>
        ) : (
          <FirstVisit savedLanguage={language} />
        )}
      </body>
    </html>
  );
}
