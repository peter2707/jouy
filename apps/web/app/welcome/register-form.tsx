'use client';

import { registerSchema } from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../components/auth-provider';

const ROLES = [
  { value: 'poster', label: 'I need help with tasks' },
  { value: 'worker', label: 'I want to do tasks' },
  { value: 'both', label: 'Both' },
];
const LANGUAGES = [
  { value: 'km', label: 'ខ្មែរ' },
  { value: 'en', label: 'English' },
];

type Errors = Partial<Record<string, string>>;

export function RegisterForm() {
  const { status, suggestedName, callApi, refresh } = useAuth();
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
    return <p>Loading…</p>;
  }
  if (status !== 'unregistered') {
    return <p>Sign in first to set up your account.</p>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = registerSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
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
        Your name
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
      <Choices legend="How will you use Jouy?" name="role" options={ROLES} error={errors.role} />
      <Choices legend="Language" name="language" options={LANGUAGES} error={errors.language} />
      <FieldError id="form-error" message={errors.form} />
      <button type="submit" disabled={saving}>
        {saving ? 'Creating…' : 'Create account'}
      </button>
    </form>
  );
}

function Choices(props: {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
  error?: string;
}) {
  return (
    <fieldset aria-describedby={`${props.name}-error`}>
      <legend>{props.legend}</legend>
      {props.options.map((option) => (
        <label key={option.value} style={{ display: 'block' }}>
          <input type="radio" name={props.name} value={option.value} /> {option.label}
        </label>
      ))}
      <FieldError id={`${props.name}-error`} message={props.error} />
    </fieldset>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <span id={id} role="alert" style={{ color: '#b00020' }}>
      {message}
    </span>
  );
}
