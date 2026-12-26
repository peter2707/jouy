import type { Metadata } from 'next';
import { RequireAccount } from '../../../components/require-account';
import { getText } from '../../../lib/i18n/server';
import { WorkerDetails } from './worker-details';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('Worker profile')} · Jouy` };
}

export default async function WorkerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main>
      <RequireAccount why="Sign in to see this worker's profile.">
        <WorkerDetails workerId={id} />
      </RequireAccount>
    </main>
  );
}
