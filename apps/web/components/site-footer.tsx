import Link from 'next/link';
import { INFO_PAGES, type InfoPageName } from '../content';
import { getText } from '../lib/i18n/server';

export async function SiteFooter() {
  const { t, language } = await getText();
  return (
    <footer className="site-footer">
      {process.env.TEST_NOTICE === 'on' && (
        <p className="unsure">
          {t('Jouy is being tested. Please use made-up names and addresses.')}
        </p>
      )}
      <nav aria-label={t('About Jouy and help')}>
        <ul>
          {(Object.keys(INFO_PAGES) as InfoPageName[]).map((page) => (
            <li key={page}>
              <Link href={`/${page}`}>{INFO_PAGES[page][language].title}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="muted small">© 2026 Jouy</p>
    </footer>
  );
}
