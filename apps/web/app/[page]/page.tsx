import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdConsentSettings } from '../../components/ad-consent';
import { MakerCard } from '../../components/maker-card';
import { INFO_PAGES, type InfoPageName } from '../../content';
import { getText } from '../../lib/i18n/server';
import { getAdsenseClient } from '../../lib/network-ad';

/** Where people look for someone to talk to. */
const PAGES_WITH_MAKER = ['about', 'contact', 'work-with-us', 'sponsors'];

type Props = { params: Promise<{ page: string }> };

async function getPage({ params }: Props) {
  const { page } = await params;
  const { language } = await getText();
  return Object.hasOwn(INFO_PAGES, page) ? INFO_PAGES[page as InfoPageName][language] : notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { title, intro } = await getPage(props);
  return { title: `${title} · Jouy`, description: intro };
}

/** Help, privacy and the other pages of plain text. Their words are in the content folder. */
export default async function InfoPage(props: Props) {
  const page = await getPage(props);
  const { page: address } = await props.params;
  const { t } = await getText();
  // A setting, so nobody's address is in the public code.
  const email = process.env.CONTACT_EMAIL;

  return (
    <main className="info">
      <h1>{page.title}</h1>
      <p className="lead">{page.intro}</p>
      {page.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.text?.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {section.list && (
            <ul>
              {section.list.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {section.links?.map(({ label, url }) => (
            <p key={url}>
              <a href={url} target="_blank" rel="noopener">
                {label}
              </a>
            </p>
          ))}
        </section>
      ))}
      {page.questions && (
        <section>
          <h2>{t('Questions')}</h2>
          {page.questions.map(({ question, answer }) => (
            <details key={question} className="question">
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      )}
      {page.contactSubject &&
        (email ? (
          <a
            className="button primary"
            href={`mailto:${email}?subject=${encodeURIComponent(page.contactSubject)}`}
          >
            {t('Write to {email}', { email })}
          </a>
        ) : (
          <p className="panel">{t("Our email address isn't set up yet.")}</p>
        ))}
      {address === 'cookies' && getAdsenseClient() && <AdConsentSettings />}
      {PAGES_WITH_MAKER.includes(address) && <MakerCard />}
    </main>
  );
}
