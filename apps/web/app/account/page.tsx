import type { Metadata } from 'next';
import { RequireAccount } from '../../components/require-account';
import { getText } from '../../lib/i18n/server';
import { Account } from './account';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('Your account')} · Jouy` };
}

export default async function AccountPage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Your account')}</h1>
      <RequireAccount why="Sign in to see your account.">
        <Account />
      </RequireAccount>
    </main>
  );
}
