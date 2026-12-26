'use client';

import Link from 'next/link';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

/** The home page's buttons for people who need help. Hidden from people who only do tasks. */
export function PosterLinks() {
  const { status, profile } = useAuth();
  const { t } = useText();
  if (profile?.role === 'worker') {
    return null;
  }
  return (
    <>
      <Link href="/tasks/new" className="button primary">
        {t('Post a task')}
      </Link>
      {status === 'ready' && (
        <Link href="/my-tasks" className="button">
          {t('My tasks')}
        </Link>
      )}
    </>
  );
}
