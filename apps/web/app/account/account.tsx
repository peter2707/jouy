'use client';

import Link from 'next/link';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';
import { ProfilePhoto } from './profile-photo';
import { RoleForm } from './role-form';

/** For everyone, whether they post tasks, do them, or both. */
export function Account() {
  const { profile } = useAuth();
  const { t } = useText();
  if (!profile) {
    return null;
  }
  return (
    <>
      <ProfilePhoto profile={profile} />
      <div className="stack">
        {profile.role !== 'worker' && (
          <Link href="/my-tasks" className="button">
            {t('My tasks')}
          </Link>
        )}
        {profile.role !== 'poster' && (
          <Link href="/profile" className="button">
            {t('Your worker profile')}
          </Link>
        )}
      </div>
      <RoleForm key={profile.role} role={profile.role} />
    </>
  );
}
