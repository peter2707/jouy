import type { Metadata } from 'next';
import { getText } from '../../lib/i18n/server';
import { RegisterForm } from './register-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getText();
  return { title: t('Welcome to Jouy') };
}

export default async function WelcomePage() {
  const { t } = await getText();
  return (
    <main>
      <h1>{t('Welcome to Jouy')}</h1>
      <RegisterForm />
    </main>
  );
}
