import Link from 'next/link';
import { MyTasksLink } from '../components/my-tasks-link';
import { NearbyTasks } from '../components/nearby-tasks';
import { ProfileSaved } from '../components/profile-saved';
import { getText } from '../lib/i18n/server';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { t } = await getText();
  return (
    <main>
      {(await searchParams).saved === 'profile' && <ProfileSaved />}
      <h1>{t('Get your task done by someone nearby')}</h1>
      <p className="muted">
        {t('Post a task, compare offers from local workers, and pick the one you like.')}
      </p>
      <Link href="/tasks/new" className="button primary">
        {t('Post a task')}
      </Link>
      <MyTasksLink />
      <NearbyTasks />
    </main>
  );
}
