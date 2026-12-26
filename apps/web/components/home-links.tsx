'use client';

import Link from 'next/link';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { Count, useUpdates } from './updates-provider';

/** The home page's buttons. Which ones depends on how someone uses Jouy. */
export function HomeLinks() {
  const { profile } = useAuth();
  const { t } = useText();
  return (
    <>
      {profile?.role !== 'worker' && (
        <Link href="/tasks/new" className="button primary">
          {t('Post a task')}
        </Link>
      )}
      <div className="side-by-side">
        <MyLinks />
      </div>
    </>
  );
}

/** My tasks and My jobs, for the home and account pages. */
export function MyLinks() {
  const { profile } = useAuth();
  const { updates } = useUpdates();
  const { t } = useText();
  if (!profile) {
    return null;
  }
  return (
    <>
      {profile.role !== 'worker' && (
        <Link href="/my-tasks" className="button">
          {t('My tasks')} <Count value={updates.tasks} />
        </Link>
      )}
      {profile.role !== 'poster' && (
        <Link href="/my-jobs" className="button">
          {t('My jobs')} <Count value={updates.jobs} />
        </Link>
      )}
    </>
  );
}
