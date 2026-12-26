import type { Metadata } from 'next';
import { RequireAccount } from '../../../components/require-account';
import { getText } from '../../../lib/i18n/server';
import { Reports } from './reports';

export const metadata: Metadata = { title: 'Reports · Jouy', robots: { index: false } };

export default async function ReportsPage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Reports')}</h1>
      <RequireAccount why="Sign in to see your account.">
        <Reports />
      </RequireAccount>
    </main>
  );
}
