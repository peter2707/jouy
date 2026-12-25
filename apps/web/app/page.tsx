import Link from 'next/link';
import { NearbyTasks } from '../components/nearby-tasks';
import { getText } from '../lib/i18n/server';

export default async function HomePage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Get your task done by someone nearby')}</h1>
      <p>{t('Post a task, compare offers from local workers, and pick the one you like.')}</p>
      <p>
        <Link href="/tasks/new">{t('Post a task')}</Link>
      </p>
      <NearbyTasks />
    </main>
  );
}
