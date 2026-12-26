'use client';

import { useState } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';

export function EmailSwitch({ on }: { on: boolean }) {
  const { callApi } = useAuth();
  const { t } = useText();
  const [checked, setChecked] = useState(on);
  const [failed, setFailed] = useState(false);

  async function change(next: boolean) {
    setChecked(next);
    setFailed(false);
    try {
      const response = await callApi('/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailUpdates: next }),
      });
      if (!response.ok) {
        throw new Error(`PATCH /me returned ${response.status}`);
      }
    } catch (error) {
      console.error(error);
      setChecked(!next);
      setFailed(true);
    }
  }

  return (
    <fieldset>
      <legend>{t('Emails')}</legend>
      <label className="choice">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => change(event.target.checked)}
        />{' '}
        {t('Email me about new offers, messages and accepted offers')}
      </label>
      {failed && (
        <p role="alert" className="problem">
          {t('Something went wrong. Please try again.')}
        </p>
      )}
    </fieldset>
  );
}
