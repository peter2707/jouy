'use client';

import type { UserRole } from '@jouy/shared';
import { useState } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';
import { ROLES } from '../../lib/roles';

/** Lets people switch between posting tasks and doing them. Saves as soon as they choose. */
export function RoleForm({ role }: { role: UserRole }) {
  const { callApi, refresh } = useAuth();
  const { t, tMessage } = useText();
  const [chosen, setChosen] = useState(role);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function change(next: UserRole) {
    setChosen(next);
    setProblem('');
    setBusy(true);
    try {
      const response = await callApi('/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: next }),
      });
      if (response.status === 409) {
        setProblem(((await response.json()) as { message: string }).message);
        setChosen(role);
        setBusy(false);
        return;
      }
      if (!response.ok) {
        throw new Error(`PATCH /me returned ${response.status}`);
      }
      refresh();
    } catch (error) {
      console.error(error);
      setChosen(role);
      setProblem('Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  return (
    <fieldset disabled={busy}>
      <legend>{t('How will you use Jouy?')}</legend>
      {ROLES.map(({ value, label }) => (
        <label key={value} className="choice">
          <input
            type="radio"
            name="role"
            value={value}
            checked={chosen === value}
            onChange={() => change(value)}
          />{' '}
          {t(label)}
        </label>
      ))}
      <p className="muted small">
        {t('If you only need help, your worker profile is hidden. Nothing is deleted.')}
      </p>
      {problem && (
        <p role="alert" className="problem">
          {tMessage(problem)}
        </p>
      )}
    </fieldset>
  );
}
