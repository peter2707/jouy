'use client';

import { REPORT_REASONS, createReportSchema, type ReportReason } from '@jouy/shared';
import { useId, useState, type FormEvent } from 'react';
import type { Text } from '../lib/i18n/translate';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { FieldError } from './field-error';

export const REASONS: Record<ReportReason, Text> = {
  scam: 'A scam, or asks for money first',
  unsafe: 'Unsafe or illegal',
  rude: 'Rude or threatening',
  fake: 'Fake or misleading',
  other: 'Something else',
};

/** Tells the people who run Jouy about a task or a person. Give it one of the two. */
export function ReportForm({ taskId, personId }: { taskId?: string; personId?: string }) {
  const { callApi } = useAuth();
  const { t } = useText();
  const id = useId(); // several of these can be on one page
  const [error, setError] = useState<string>();
  const [state, setState] = useState<'busy' | 'sent'>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const input = createReportSchema.safeParse({ ...values, taskId, personId });
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }
    setError(undefined);
    setState('busy');
    try {
      const response = await callApi('/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      if (!response.ok) {
        throw new Error(`POST /reports returned ${response.status}`);
      }
      setState('sent');
    } catch (problem) {
      console.error(problem);
      setError('Something went wrong. Please try again.');
      setState(undefined);
    }
  }

  if (state === 'sent') {
    return (
      <p role="status" className="picked">
        ✓ {t('Thank you. We will look at your report.')}
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="stack">
      <fieldset aria-describedby={`${id}-error`}>
        <legend>{t("What's wrong?")}</legend>
        {REPORT_REASONS.map((reason) => (
          <label key={reason} className="choice">
            <input type="radio" name="reason" value={reason} /> {t(REASONS[reason])}
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor={`${id}-details`}>{t('What happened? (optional)')}</label>
        <textarea id={`${id}-details`} name="details" rows={3} maxLength={1000} />
      </div>
      <p className="muted small">{t("They won't know that you reported this.")}</p>
      <FieldError id={`${id}-error`} message={error} />
      <button type="submit" disabled={state === 'busy'}>
        {t('Send report')}
      </button>
    </form>
  );
}
