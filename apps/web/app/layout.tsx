import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { AdPlace } from '../components/ad-place';
import { AuthProvider } from '../components/auth-provider';
import { ChoicesProvider } from '../components/choices-provider';
import { FirstVisit } from '../components/first-visit';
import { SiteFooter } from '../components/site-footer';
import { SiteHeader } from '../components/site-header';
import { UpdatesBar, UpdatesProvider } from '../components/updates-provider';
import { LANGUAGE_TAGS } from '../lib/i18n/choices';
import { getChoices, getText } from '../lib/i18n/server';
import { getAdsenseClient, getNetworkAd } from '../lib/network-ad';
import { getSponsor } from '../lib/sponsor';

// Colours the phone's address bar to match the top of the page.
export const viewport: Viewport = { themeColor: '#0b6b4b' };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  const description = t('Post a task and get offers from people nearby.');
  const adsense = getAdsenseClient();
  return {
    // Shared links need full addresses, so the server must know its own.
    metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
    title: 'Jouy',
    description,
    openGraph: { title: 'Jouy', description, siteName: 'Jouy', images: '/og.png' },
    // Proves to Google that this site is ours. It loads nothing.
    other: adsense ? { 'google-adsense-account': adsense } : {},
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { language, country } = await getChoices();

  return (
    <html lang={LANGUAGE_TAGS[language ?? 'en']}>
      <body>
        {language && country ? (
          <ChoicesProvider value={{ language, country }}>
            <AuthProvider>
              <UpdatesProvider>
                <SiteHeader />
                <UpdatesBar />
                {children}
                {process.env.ADS !== 'off' && (
                  <AdPlace sponsor={getSponsor(language)} networkAd={getNetworkAd(language)} />
                )}
                <SiteFooter />
              </UpdatesProvider>
            </AuthProvider>
          </ChoicesProvider>
        ) : (
          <FirstVisit savedLanguage={language} />
        )}
      </body>
    </html>
  );
}
