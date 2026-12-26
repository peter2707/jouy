import { getText } from '../lib/i18n/server';
import { getMaker } from '../lib/maker';

export async function MakerCard() {
  const maker = getMaker();
  if (!maker) {
    return null;
  }
  const { t } = await getText();
  return (
    <section id="maker" className="panel">
      <h2>{t('Who is behind Jouy')}</h2>
      <p>
        {t("I'm {name}. I started Jouy and run it. Write to me if you want to:", {
          name: maker.name,
        })}
      </p>
      <ul>
        <li>{t('sponsor Jouy')}</li>
        <li>{t('buy it or invest in it')}</li>
        <li>{t('work on it together')}</li>
        <li>{t('offer me a job')}</li>
      </ul>
      <div className="contact-links">
        {maker.email && (
          <a className="button primary" href={`mailto:${maker.email}?subject=Jouy`}>
            {t('Write to {email}', { email: maker.email })}
          </a>
        )}
        {maker.links.map(({ label, url }) => (
          <a key={label} className="button" href={url} target="_blank" rel="noopener">
            {label}
          </a>
        ))}
      </div>
    </section>
  );
}
