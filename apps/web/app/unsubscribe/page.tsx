import type { Metadata } from 'next';
import { getText } from '../../lib/i18n/server';
import { Unsubscribe } from './unsubscribe';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('Stop emails')} · Jouy`, robots: { index: false } };
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; signature?: string }>;
}) {
  const { person = '', signature = '' } = await searchParams;
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Stop emails')}</h1>
      <Unsubscribe person={person} signature={signature} />
    </main>
  );
}
