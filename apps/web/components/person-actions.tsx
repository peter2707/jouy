'use client';

import { useState } from 'react';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { ReportForm } from './report-form';

/** Report or block someone. Closed until it is needed. */
export function PersonActions(props: {
  person: { id: string; name: string };
  onBlocked?: () => void;
}) {
  const { person, onBlocked } = props;
  const { callApi } = useAuth();
  const { t } = useText();
  const [state, setState] = useState<'busy' | 'blocked' | 'failed'>();

  async function block() {
    if (
      !window.confirm(
        t("Block {name}? You won't get offers or messages from each other.", { name: person.name }),
      )
    ) {
      return;
    }
    setState('busy');
    try {
      const response = await callApi(`/me/blocks/${person.id}`, { method: 'PUT' });
      if (!response.ok) {
        throw new Error(`PUT /me/blocks/:id returned ${response.status}`);
      }
      setState('blocked');
      onBlocked?.();
    } catch (error) {
      console.error(error);
      setState('failed');
    }
  }

  return (
    <details className="more">
      <summary>{t('Report or block')}</summary>
      <div className="stack">
        <ReportForm personId={person.id} />
        {state === 'blocked' ? (
          <p role="status" className="picked">
            ✓ {t('Blocked. You can undo this in your account.')}
          </p>
        ) : (
          <button type="button" className="danger" disabled={state === 'busy'} onClick={block}>
            {t('Block this person')}
          </button>
        )}
        {state === 'failed' && (
          <p role="alert" className="problem">
            {t('Something went wrong. Please try again.')}
          </p>
        )}
      </div>
    </details>
  );
}
