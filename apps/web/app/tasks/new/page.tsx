import type { Metadata } from 'next';
import { getText } from '../../../lib/i18n/server';
import { TaskForm } from './task-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('Post a task')} · Jouy` };
}

export default async function NewTaskPage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Post a task')}</h1>
      <TaskForm />
    </main>
  );
}
