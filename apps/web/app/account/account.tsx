'use client';

import Link from 'next/link';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';
import { MyLinks } from '../../components/home-links';
import { BlockedPeople } from './blocked-people';
import { DeleteAccount } from './delete-account';
import { EmailSwitch } from './email-switch';
import { ProfilePhoto } from './profile-photo';
import { RoleForm } from './role-form';

/** For everyone, whether they post tasks, do them, or both. */
export function Account() {
  const { profile, signOut } = useAuth();
  const { t } = useText();
  if (!profile) {
    return null;
  }
  return (
    <>
      <ProfilePhoto profile={profile} />
      <div className="stack">
        <MyLinks />
        {profile.role !== 'poster' && (
          <Link href="/profile" className="button">
            {t('Your worker profile')}
          </Link>
        )}
      </div>
      <RoleForm key={profile.role} role={profile.role} />
      <EmailSwitch key={String(profile.emailUpdates)} on={profile.emailUpdates} />
      <BlockedPeople />
      {profile.isAdmin && (
        <Link href="/admin/reports" className="button">
          {t('Reports')}
        </Link>
      )}
      <button type="button" onClick={signOut}>
        {t('Sign out')}
      </button>
      <DeleteAccount />
    </>
  );
}
