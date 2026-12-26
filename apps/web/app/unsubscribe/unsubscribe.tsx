'use client';

import { useState } from 'react';
import { useText } from '../../components/choices-provider';
import { apiUrl } from '../../lib/auth-config';

/** A button, because some email apps open every link in advance, and that must change nothing. */
export function Unsubscribe({ person, signature }: { person: string; signature: string }) {
  const { t } = useText();
  const [state, setState] = useState<'busy' | 'done' | 'failed'>();

  async function stop() {
    setState('busy');
    try {
      const response = await fetch(`${apiUrl}/unsubscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ person, signature }),
      });
      setState(response.ok ? 'done' : 'failed');
    } catch (error) {
      console.error(error);
      setState('failed');
    }
  }

  if (state === 'done') {
    return (
      <p role="status" className="banner">
        ✓ {t("We won't email you about news any more. You can turn it on again in your account.")}
      </p>
    );
  }
  return (
    <>
      <p>{t('You will still see news when you open Jouy.')}</p>
      <button type="button" className="primary" disabled={state === 'busy'} onClick={stop}>
        {t('Stop emails')}
      </button>
      {state === 'failed' && (
        <p role="alert" className="problem">
          {t("This didn't work. You can also turn emails off in your account.")}
        </p>
      )}
    </>
  );
}
