'use client';

import { createOfferSchema, parseMoney, type Currency } from '@jouy/shared';
import { useState, type FormEvent } from 'react';
import {
  moneyHint,
  toErrors,
  toProblems,
  type FieldProblem,
  type FormErrors,
} from '../lib/form-errors';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { Field } from './field';
import { FieldError } from './field-error';

export function OfferForm({ taskId, onSent }: { taskId: string; onSent: () => void }) {
  const { callApi } = useAuth();
  const { t } = useText();
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const currency = values.currency as Currency;
    const amount = parseMoney(values.price, currency);
    const input = createOfferSchema.safeParse({ ...values, amount });
    if (!input.success) {
      const found = toErrors(toProblems(input.error.issues));
      if (amount === null) {
        found.amount = moneyHint(currency);
      }
      setErrors(found);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const response = await callApi(`/tasks/${taskId}/offers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      if (response.ok) {
        onSent();
        return;
      }
      const problem = (await response.json()) as { message?: string; errors?: FieldProblem[] };
      setErrors(
        problem.errors
          ? toErrors(problem.errors)
          : {
              form: [403, 409].includes(response.status)
                ? problem.message
                : "We couldn't send your offer.",
            },
      );
    } catch (error) {
      console.error(error);
      setErrors({ form: "We couldn't send your offer. Please try again." });
    }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      <div className="pair">
        <Field label={t('Your price')} name="price" error={errors.amount}>
          <input id="price" name="price" inputMode="decimal" />
        </Field>
        <Field label={t('Currency')} name="currency" error={errors.currency}>
          <select id="currency" name="currency" defaultValue="USD">
            <option value="USD">{t('US dollars ($)')}</option>
            <option value="KHR">{t('Riel (៛)')}</option>
          </select>
        </Field>
      </div>
      <Field label={t('Message')} name="message" error={errors.message}>
        <textarea id="message" name="message" rows={3} maxLength={500} />
      </Field>
      <FieldError id="offer-error" message={errors.form} />
      <button type="submit" className="primary" disabled={saving}>
        {saving ? t('Sending…') : t('Send offer')}
      </button>
    </form>
  );
}
