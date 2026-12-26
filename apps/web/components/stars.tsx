'use client';

import type { RatingSummary } from '@jouy/shared';
import { useState } from 'react';
import type { Text } from '../lib/i18n/translate';
import { useText } from './choices-provider';
import { FieldError } from './field-error';

const STAR = 'M12 2.2l3 6.3 6.9.9-5 4.8 1.3 6.8-6.2-3.4L5.8 21l1.3-6.8-5-4.8 6.9-.9z';
const FIVE = [1, 2, 3, 4, 5];

/** Five stars with part of them filled: 4.5 fills four and a half. */
export function Stars({ rating }: { rating: number }) {
  const { t } = useText();
  return (
    <span className="stars" role="img" aria-label={t('{rating} out of 5', { rating })}>
      {FIVE.map((star) => {
        const filled = Math.max(0, Math.min(1, rating - star + 1));
        return (
          <svg key={star} viewBox="0 0 24 24" aria-hidden="true">
            <path d={STAR} className="star-empty" />
            <path
              d={STAR}
              className="star-full"
              style={{ clipPath: `inset(0 ${100 - filled * 100}% 0 0)` }}
            />
          </svg>
        );
      })}
    </span>
  );
}

/** Someone's average, as stars with the number and how many reviews it comes from. */
export function RatingStars({ averageRating, reviewCount }: RatingSummary) {
  const { t } = useText();
  if (averageRating === null) {
    return <span className="muted small">{t('no reviews yet')}</span>;
  }
  // Rounded once, so the stars, the number and the spoken text all agree.
  const rating = Math.round(averageRating * 10) / 10;
  return (
    <span className="rating">
      <Stars rating={rating} /> <strong>{rating.toFixed(1)}</strong>{' '}
      <span className="muted small">
        {reviewCount === 1 ? t('1 review') : t('{count} reviews', { count: reviewCount })}
      </span>
    </span>
  );
}

const MEANINGS: Text[] = ['Very poor', 'Poor', 'OK', 'Good', 'Excellent'];

/** Tap a star to rate. They are radio buttons underneath, so arrow keys and screen readers work. */
export function StarPicker({ error }: { error?: string }) {
  const { t } = useText();
  const [rating, setRating] = useState(0);
  const [pointed, setPointed] = useState(0);
  const shown = pointed || rating;

  return (
    <fieldset aria-describedby="rating-error">
      <legend>{t('Rating')}</legend>
      <div className="star-picker" onPointerLeave={() => setPointed(0)}>
        {FIVE.map((star) => (
          <label
            key={star}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setPointed(star)}
          >
            <input
              type="radio"
              name="rating"
              value={star}
              checked={rating === star}
              onChange={() => setRating(star)}
              aria-label={`${star} – ${t(MEANINGS[star - 1])}`}
            />
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={STAR} className={star <= shown ? 'star-full' : 'star-empty'} />
            </svg>
          </label>
        ))}
        {/* Already read out as the star's name. */}
        <span aria-hidden="true">{shown > 0 && t(MEANINGS[shown - 1])}</span>
      </div>
      <FieldError id="rating-error" message={error} />
    </fieldset>
  );
}
