import type { Metadata } from 'next';
import Link from 'next/link';
import { RequireAccount } from '../../components/require-account';
import { RequirePoster } from '../../components/require-poster';
import { getText } from '../../lib/i18n/server';
import { MyTasks } from './my-tasks';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('My tasks')} · Jouy` };
}

export default async function MyTasksPage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('My tasks')}</h1>
      <RequireAccount why="Sign in to see your tasks.">
        <RequirePoster>
          <MyTasks />
          <Link href="/tasks/new" className="button">
            {t('Post a task')}
          </Link>
        </RequirePoster>
      </RequireAccount>
    </main>
  );
}
