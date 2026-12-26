'use client';

import { useState } from 'react';
import { getBrowserLocation } from '../lib/browser-location';
import type { FormErrors } from '../lib/form-errors';
import type { Text } from '../lib/i18n/translate';
import { useText } from './choices-provider';
import { FieldError } from './field-error';
import { MapPin, type Point } from './map-pin';

/** A place in a form: use your location, or put a pin on the map. */
export function LocationPicker(props: {
  legend: Text;
  hint: Text;
  errors: FormErrors;
  start?: Point;
}) {
  const { legend, hint, errors, start } = props;
  const { t } = useText();
  const [point, setPoint] = useState(start);
  const [locating, setLocating] = useState<'busy' | 'failed'>();
  // The errors that were showing when the pin moved. They are about the old place, so hide them.
  const [fixed, setFixed] = useState<FormErrors>();

  function choose(place: Point) {
    setPoint(place);
    setFixed(errors);
    setLocating(undefined);
  }

  async function useMyLocation() {
    setLocating('busy');
    try {
      choose(await getBrowserLocation());
    } catch (error) {
      console.error(error);
      setLocating('failed');
    }
  }

  return (
    <fieldset aria-describedby="location-error">
      <legend>{t(legend)}</legend>
      <span className="muted small">{t(hint)}</span>
      <button type="button" onClick={useMyLocation} disabled={locating === 'busy'}>
        {locating === 'busy' ? t('Finding you…') : t('Use my location')}
      </button>
      {locating === 'failed' && (
        <p role="alert" className="problem">
          {t("We couldn't get your location. Put a pin on the map instead.")}
        </p>
      )}
      <span>{t('Or tap the map to put a pin. You can drag it.')}</span>
      <MapPin point={point} onPick={choose} />
      {point && (
        <span role="status" className="picked">
          ✓ {t('Place chosen')}
        </span>
      )}
      <input type="hidden" name="latitude" value={point?.latitude ?? ''} />
      <input type="hidden" name="longitude" value={point?.longitude ?? ''} />
      <FieldError
        id="location-error"
        message={fixed === errors ? undefined : (errors.latitude ?? errors.longitude)}
      />
    </fieldset>
  );
}

/** A hidden field's text as a number. Undefined when empty, so the form says what is missing. */
export const toNumber = (text: string) => (text ? Number(text) : undefined);
