'use client';

import { createReviewSchema, type Review } from '@jouy/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toErrors, toProblems, type FormErrors } from '../lib/form-errors';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { Field } from './field';
import { FieldError } from './field-error';
import { StarPicker, Stars } from './stars';

/** Reviews of a completed task, with a form until you have written yours. */
export function Reviews({ taskId }: { taskId: string }) {
  const { callApi } = useAuth();
  const { t, tMessage } = useText();
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const response = await callApi(`/tasks/${taskId}/reviews`);
    if (!response.ok) {
      throw new Error(`GET /tasks/:id/reviews returned ${response.status}`);
    }
    return (await response.json()) as Review[];
  }, [callApi, taskId]);

  useEffect(() => {
    let current = true;
    load().then(
      (result) => current && setReviews(result),
      (error: unknown) => {
        console.error(error);
        if (current) {
          setLoadFailed(true);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const input = createReviewSchema.safeParse({ ...values, rating: Number(values.rating) });
    if (!input.success) {
      setErrors(toErrors(toProblems(input.error.issues)));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const response = await callApi(`/tasks/${taskId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      // 409 means it was already saved, so showing the list is right either way.
      if (!response.ok && response.status !== 409) {
        throw new Error(`POST /tasks/:id/reviews returned ${response.status}`);
      }
      setReviews(await load());
    } catch (error) {
      console.error(error);
      setErrors({ form: "We couldn't save your review. Please try again." });
    }
    setSaving(false);
  }

  return (
    <section className="panel">
      <h2>{t('Reviews')}</h2>
      {loadFailed && (
        <p role="alert" className="problem">
          {t("We couldn't load the reviews. Please refresh the page.")}
        </p>
      )}
      {!reviews && !loadFailed && (
        <p role="status" className="muted">
          {t('Loading reviews…')}
        </p>
      )}
      <ul aria-label={t('Reviews')}>
        {reviews?.map((review) => (
          <li key={review.id} className="item">
            <div>
              <strong>{review.mine ? t('You') : tMessage(review.reviewer.name)}</strong>{' '}
              <Stars rating={review.rating} />
            </div>
            <div className="typed">{review.comment}</div>
          </li>
        ))}
      </ul>
      {reviews && !reviews.some((review) => review.mine) && (
        <form onSubmit={submit} noValidate className="stack">
          <StarPicker error={errors.rating} />
          <Field label={t('Comment')} name="comment" error={errors.comment}>
            <textarea id="comment" name="comment" rows={3} maxLength={1000} />
          </Field>
          <FieldError id="review-error" message={errors.form} />
          <button type="submit" className="primary" disabled={saving}>
            {saving ? t('Saving…') : t('Leave review')}
          </button>
        </form>
      )}
    </section>
  );
}
