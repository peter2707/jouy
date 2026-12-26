'use client';

import { useState } from 'react';
import { getBrowserLocation, type BrowserLocation } from '../lib/browser-location';
import type { FormErrors } from '../lib/form-errors';
import type { Text } from '../lib/i18n/translate';
import { useText } from './choices-provider';
import { FieldError } from './field-error';
import { MapPin, type Point } from './map-pin';

/** Further off than this, and the pin may be on the wrong street. */
const SURE_METRES = 50;

/** A place in a form: put a pin on the map, or let the device find you. */
export function LocationPicker(props: {
  legend: Text;
  hint: Text;
  errors: FormErrors;
  start?: Point;
}) {
  const { legend, hint, errors, start } = props;
  const { t } = useText();
  const [point, setPoint] = useState(start);
  // Set when the pin came from the device, until the person moves it.
  const [located, setLocated] = useState<BrowserLocation>();
  const [locating, setLocating] = useState<'busy' | 'failed'>();
  // The errors that were showing when the pin moved. They are about the old place, so hide them.
  const [fixed, setFixed] = useState<FormErrors>();

  function choose(place: Point) {
    setPoint(place);
    setLocated(undefined);
    setFixed(errors);
    setLocating(undefined);
  }

  async function locate() {
    setLocating('busy');
    try {
      const place = await getBrowserLocation({ precise: true });
      choose({ latitude: place.latitude, longitude: place.longitude });
      setLocated(place);
    } catch (error) {
      console.error(error);
      setLocating('failed');
    }
  }

  return (
    <fieldset aria-describedby="location-error">
      <legend>{t(legend)}</legend>
      <span className="muted small">{t(hint)}</span>
      <span>{t('Tap the map to put a pin, or press Locate me. You can drag the pin.')}</span>
      <div className="map-box">
        <MapPin
          point={point}
          zoom={located && (located.accuracy > SURE_METRES ? 14 : 17)}
          onPick={choose}
        />
        <button type="button" className="locate" onClick={locate} disabled={locating === 'busy'}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="12" r="2" fill="currentColor" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" strokeWidth="2" />
          </svg>
          {locating === 'busy' ? t('Finding you…') : t('Locate me')}
        </button>
      </div>
      {locating === 'failed' && (
        <p role="alert" className="problem">
          {t("We couldn't get your location. Put a pin on the map instead.")}
        </p>
      )}
      {located && (
        <p role="status" className={located.accuracy > SURE_METRES ? 'unsure' : 'muted'}>
          {located.accuracy > SURE_METRES
            ? t("Your device isn't sure exactly where you are. Drag the pin to the right place.")
            : t('Check the pin, and drag it if it is not quite right.')}
        </p>
      )}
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
