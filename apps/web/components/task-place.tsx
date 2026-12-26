'use client';

import type { TaskPlace as Place } from '@jouy/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

/** The full address, for the poster and the accepted worker. The API refuses everyone else. */
export function TaskPlace({ taskId }: { taskId: string }) {
  const { callApi } = useAuth();
  const { t } = useText();
  const [place, setPlace] = useState<Place>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const response = await callApi(`/tasks/${taskId}/place`);
      if (!response.ok) {
        throw new Error(`GET /tasks/:id/place returned ${response.status}`);
      }
      return (await response.json()) as Place;
    };
    load().then(
      (result) => current && setPlace(result),
      (error: unknown) => {
        console.error(error);
        if (current) {
          setFailed(true);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [callApi, taskId]);

  return (
    <section className="panel">
      <h2>{t('Address')}</h2>
      {failed && (
        <p role="alert" className="problem">
          {t("We couldn't load the address. Please refresh the page.")}
        </p>
      )}
      {!place && !failed && <p className="muted">{t('Loading…')}</p>}
      {place && (
        <>
          {place.address && <p className="typed">{place.address}</p>}
          <a
            className="button"
            href={`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`}
            target="_blank"
            rel="noreferrer"
          >
            {t('Open in Google Maps')}
          </a>
          <p className="muted small">{t('Only the two of you can see this address.')}</p>
          <p className="unsure">
            {t('Pay after the work is done, never before.')}{' '}
            <Link href="/safety">{t('Safety and rules')}</Link>
          </p>
        </>
      )}
    </section>
  );
}
