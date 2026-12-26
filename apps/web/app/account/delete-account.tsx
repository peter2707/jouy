'use client';

import { useState } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';

export function DeleteAccount() {
  const { callApi, deleteSignIn } = useAuth();
  const { t } = useText();
  const [sure, setSure] = useState(false);
  const [state, setState] = useState<'busy' | 'failed'>();

  async function remove() {
    setState('busy');
    try {
      const response = await callApi('/me', { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(`DELETE /me returned ${response.status}`);
      }
      deleteSignIn(); // leaves the page
    } catch (error) {
      console.error(error);
      setState('failed');
    }
  }

  return (
    <details className="more">
      <summary>{t('Delete my account')}</summary>
      <div className="stack">
        <p>
          {t(
            'This erases your name, picture, tasks, address, messages and worker profile for good.',
          )}
        </p>
        <p>
          {t(
            'Stars you gave to others stay, without your name. Jobs in progress are cancelled or opened to other workers.',
          )}
        </p>
        <label className="choice">
          <input
            type="checkbox"
            checked={sure}
            onChange={(event) => setSure(event.target.checked)}
          />{' '}
          {t("I understand that this can't be undone")}
        </label>
        <button
          type="button"
          className="danger"
          disabled={!sure || state === 'busy'}
          onClick={remove}
        >
          {t('Delete my account')}
        </button>
        {state === 'failed' && (
          <p role="alert" className="problem">
            {t('Something went wrong. Please try again.')}
          </p>
        )}
      </div>
    </details>
  );
}
