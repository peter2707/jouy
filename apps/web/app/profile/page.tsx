import type { Metadata } from 'next';
import { RequireAccount } from '../../components/require-account';
import { getText } from '../../lib/i18n/server';
import { ProfileForm } from './profile-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: `${t('Your worker profile')} · Jouy` };
}

export default async function ProfilePage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Your worker profile')}</h1>
      <p className="muted">{t('People see this when you make an offer.')}</p>
      <RequireAccount why="Sign in to set up your worker profile.">
        <ProfileForm />
      </RequireAccount>
    </main>
  );
}
