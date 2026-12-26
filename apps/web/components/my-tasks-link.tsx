'use client';

import Link from 'next/link';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

export function MyTasksLink() {
  const { status } = useAuth();
  const { t } = useText();
  return status === 'ready' ? (
    <Link href="/my-tasks" className="button">
      {t('My tasks')}
    </Link>
  ) : null;
}
