import type { Metadata } from 'next';
import { RequireAccount } from '../../components/require-account';
import { getText } from '../../lib/i18n/server';
import { MyJobs } from './my-jobs';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('My jobs')} · Jouy` };
}

export default async function MyJobsPage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('My jobs')}</h1>
      <RequireAccount why="Sign in to see your jobs.">
        <MyJobs />
      </RequireAccount>
    </main>
  );
}
