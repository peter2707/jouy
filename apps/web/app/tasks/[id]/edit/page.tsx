import type { Metadata } from 'next';
import { RequireAccount } from '../../../../components/require-account';
import { getText } from '../../../../lib/i18n/server';
import { EditTask } from './edit-task';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('Edit task')} · Jouy` };
}

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Edit task')}</h1>
      <RequireAccount why="Sign in to change your task.">
        <EditTask taskId={id} />
      </RequireAccount>
    </main>
  );
}
