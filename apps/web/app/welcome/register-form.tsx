'use client';

import { registerSchema, type UserRole } from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useChoices, useText } from '../../components/choices-provider';
import { FieldError } from '../../components/field-error';
import type { Text } from '../../lib/i18n/translate';

const ROLES: { value: UserRole; label: Text }[] = [
  { value: 'poster', label: 'I need help with tasks' },
  { value: 'worker', label: 'I want to do tasks' },
  { value: 'both', label: 'Both' },
];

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
    <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 16, maxWidth: 360 }}>
      <label>
        {t('Your name')}
        <input
          name="name"
          autoComplete="name"
          defaultValue={suggestedName}
          aria-invalid={Boolean(errors.name)}
          aria-describedby="name-error"
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <FieldError id="name-error" message={errors.name} />
      <fieldset aria-describedby="role-error">
        <legend>{t('How will you use Jouy?')}</legend>
        {ROLES.map((role) => (
          <label key={role.value} style={{ display: 'block' }}>
            <input type="radio" name="role" value={role.value} /> {t(role.label)}
          </label>
        ))}
        <FieldError id="role-error" message={errors.role} />
      </fieldset>
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" disabled={saving}>
        {saving ? t('Creating…') : t('Create account')}
      </button>
    </form>
  );
}
