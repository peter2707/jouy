'use client';

import type { UserRole } from '@jouy/shared';
import { useState } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';
import { ROLES } from '../../lib/roles';

/** Lets people switch between posting tasks and doing them. Saves as soon as they choose. */
export function RoleForm({ role }: { role: UserRole }) {
  const { callApi, refresh } = useAuth();
  const { t } = useText();
  const [chosen, setChosen] = useState(role);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function change(next: UserRole) {
    setChosen(next);
    setFailed(false);
    setBusy(true);
    try {
      const response = await callApi('/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: next }),
      });
      if (!response.ok) {
        throw new Error(`PATCH /me returned ${response.status}`);
      }
      refresh();
    } catch (error) {
      console.error(error);
      setChosen(role);
      setFailed(true);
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
      {failed && (
        <p role="alert" className="problem">
          {t('Something went wrong. Please try again.')}
        </p>
      )}
    </fieldset>
  );
}
