import Link from 'next/link';
import { INFO_PAGES, type InfoPageName } from '../content';
import { getText } from '../lib/i18n/server';
import { getMaker } from '../lib/maker';

export async function SiteFooter() {
  const { t, language } = await getText();
  const maker = getMaker();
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
      <p className="muted made-by">
        © 2026 Jouy
        {maker && (
          <Link href="/about#maker">
            {t('Made by {name} · Get in touch', { name: maker.name })}
          </Link>
        )}
      </p>
    </footer>
  );
}
