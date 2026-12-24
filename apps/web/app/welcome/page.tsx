import type { Metadata } from 'next';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Welcome to Jouy' };

export default function WelcomePage() {
  return (
    <main>
      <h1>Welcome to Jouy</h1>
      <RegisterForm />
    </main>
  );
}
