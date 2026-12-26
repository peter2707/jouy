import Link from 'next/link';
import { getText } from '../lib/i18n/server';

export default async function NotFound() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t("We couldn't find this page")}</h1>
      <p className="muted">{t('The task may have been removed, or the link is wrong.')}</p>
      <Link href="/" className="button primary">
        {t('Back to tasks')}
      </Link>
    </main>
  );
}
