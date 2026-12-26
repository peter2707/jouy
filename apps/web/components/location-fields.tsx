'use client';

import { useRef, useState } from 'react';
import { getBrowserLocation } from '../lib/browser-location';
import type { FormErrors } from '../lib/form-errors';
import type { Text } from '../lib/i18n/translate';
import { useText } from './choices-provider';
import { Field } from './field';

/** A place in a form: one button fills it in, or people type it. */
export function LocationFields(props: {
  legend: Text;
  hint: Text;
  errors: FormErrors;
  start?: { latitude: number; longitude: number };
}) {
  const { legend, hint, errors, start } = props;
  const { t } = useText();
  const latitude = useRef<HTMLInputElement>(null);
  const longitude = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  // The errors that were showing when the button filled the fields in, so they can be hidden.
  const [fixed, setFixed] = useState<FormErrors | null>(null);
  const shown = fixed === errors ? {} : errors;

  async function fill() {
    setFailed(false);
    try {
      const place = await getBrowserLocation();
      latitude.current!.value = place.latitude.toFixed(5);
      longitude.current!.value = place.longitude.toFixed(5);
      setFixed(errors);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }

  return (
    <fieldset>
      <legend>{t(legend)}</legend>
      <span className="muted small">{t(hint)}</span>
      <button type="button" onClick={fill}>
        {t('Use my location')}
      </button>
      {failed && (
        <p role="alert" className="problem">
          {t("We couldn't get your location. Type it instead.")}
        </p>
      )}
      <div className="pair">
        <Field label={t('Latitude')} name="latitude" error={shown.latitude}>
          <input
            ref={latitude}
            id="latitude"
            name="latitude"
            inputMode="decimal"
            defaultValue={start?.latitude}
          />
        </Field>
        <Field label={t('Longitude')} name="longitude" error={shown.longitude}>
          <input
            ref={longitude}
            id="longitude"
            name="longitude"
            inputMode="decimal"
            defaultValue={start?.longitude}
          />
        </Field>
      </div>
    </fieldset>
  );
}

/** Typed text as a number. Undefined when empty, so the form says what is missing. */
export const toNumber = (text: string) => (text.trim() ? Number(text) : undefined);
