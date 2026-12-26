'use client';

import { registerSchema } from '@jouy/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useChoices, useText } from '../../components/choices-provider';
import { Field } from '../../components/field';
import { FieldError } from '../../components/field-error';
import { ROLES } from '../../lib/roles';

type Errors = Partial<Record<string, string>>;

export function RegisterForm() {
  const { status, suggestedName, callApi, refresh } = useAuth();
  const choices = useChoices();
  const { t } = useText();
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Nothing to fill in once the account exists.
  useEffect(() => {
    if (status === 'ready') {
      router.replace('/');
    }
  }, [status, router]);

  if (status === 'loading' || status === 'ready') {
    return <p>{t('Loading…')}</p>;
  }
  if (status !== 'unregistered') {
    return <p>{t('Sign in first to set up your account.')}</p>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = registerSchema.safeParse({
      ...Object.fromEntries(new FormData(event.currentTarget)),
      ...choices,
    });
    if (!input.success) {
      setErrors(
        Object.fromEntries(input.error.issues.map((issue) => [issue.path[0], issue.message])),
      );
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const response = await callApi('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      if (!response.ok) {
        throw new Error(`POST /auth/register returned ${response.status}`);
      }
      refresh();
    } catch (error) {
      console.error(error);
      setErrors({ form: "We couldn't create your account. Please try again." });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      <Field label={t('Your name')} name="name" error={errors.name}>
        <input id="name" name="name" autoComplete="name" defaultValue={suggestedName} />
      </Field>
      <fieldset aria-describedby="role-error">
        <legend>{t('How will you use Jouy?')}</legend>
        {ROLES.map((role) => (
          <label key={role.value} className="choice">
            <input type="radio" name="role" value={role.value} /> {t(role.label)}
          </label>
        ))}
        <FieldError id="role-error" message={errors.role} />
      </fieldset>
      <p className="muted small">
        {t('By creating an account you agree to these pages:')}{' '}
        <Link href="/terms">{t('Terms of use')}</Link>, <Link href="/privacy">{t('Privacy')}</Link>,{' '}
        <Link href="/safety">{t('Safety and rules')}</Link>
      </p>
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" className="primary" disabled={saving}>
        {saving ? t('Creating…') : t('Create account')}
      </button>
    </form>
  );
}
