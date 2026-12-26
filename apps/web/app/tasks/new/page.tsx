import type { Metadata } from 'next';
import { RequireAccount } from '../../../components/require-account';
import { RequirePoster } from '../../../components/require-poster';
import { getText } from '../../../lib/i18n/server';
import { TaskForm } from '../../../components/task-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('Post a task')} · Jouy` };
}

export default async function NewTaskPage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Post a task')}</h1>
      <RequireAccount why="Sign in to post a task. You'll come straight back here.">
        <RequirePoster>
          <TaskForm />
        </RequirePoster>
      </RequireAccount>
    </main>
  );
}
