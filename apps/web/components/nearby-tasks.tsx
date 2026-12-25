'use client';

import { formatMoney, type NearbyTask } from '@jouy/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiUrl } from '../lib/auth-config';
import { getBrowserLocation } from '../lib/browser-location';
import { categoryName } from '../lib/i18n/translate';
import { CategoryIcon } from './category-icon';
import { useText } from './choices-provider';

const PHNOM_PENH = { latitude: 11.56, longitude: 104.93 };

export function NearbyTasks() {
  const { t, language } = useText();
  const [place, setPlace] = useState(PHNOM_PENH);
  const [locationFailed, setLocationFailed] = useState(false);
  const [result, setResult] = useState<{ place: object; tasks: NearbyTask[] | null } | null>(null);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const query = new URLSearchParams({
        lat: String(place.latitude),
        lng: String(place.longitude),
      });
      const response = await fetch(`${apiUrl}/tasks?${query}`);
      if (!response.ok) {
        throw new Error(`GET /tasks returned ${response.status}`);
      }
      return (await response.json()) as NearbyTask[];
    };
    load()
      .catch((error: unknown) => {
        console.error(error);
        return null;
      })
      .then((tasks) => {
        if (current) {
          setResult({ place, tasks });
        }
      });
    return () => {
      current = false;
    };
  }, [place]);

  async function searchNearMe() {
    setLocationFailed(false);
    try {
      const { latitude, longitude } = await getBrowserLocation();
      // About 1 km is precise enough to search, and web addresses end up in server logs.
      setPlace({
        latitude: Number(latitude.toFixed(2)),
        longitude: Number(longitude.toFixed(2)),
      });
    } catch (error) {
      console.error(error);
      setLocationFailed(true);
    }
  }

  const loading = result?.place !== place;
  const tasks = result?.tasks;

  return (
    <section className="stack">
      <h2>{place === PHNOM_PENH ? t('Open tasks near Phnom Penh') : t('Open tasks near you')}</h2>
      <button type="button" onClick={searchNearMe}>
        {t('Use my location')}
      </button>
      {locationFailed && (
        <p role="alert" className="problem">
          {t("We couldn't get your location.")}
        </p>
      )}
      {loading && (
        <p role="status" className="muted">
          {t('Loading…')}
        </p>
      )}
      {!loading && !tasks && (
        <p role="alert" className="problem">
          {t("We couldn't load tasks. Please refresh the page.")}
        </p>
      )}
      {!loading && tasks?.length === 0 && (
        <p className="panel">{t('No open tasks within 10 km yet.')}</p>
      )}
      {!loading && tasks && (
        <ul className="stack">
          {tasks.map((task) => (
            <li key={task.id}>
              <Link href={`/tasks/${task.id}`} className="task-card">
                <CategoryIcon slug={task.category.slug} />
                <span className="title">{task.title}</span>
                <span className="price">{formatMoney(task.budgetAmount, task.currency)}</span>
                <span className="detail muted small">
                  {categoryName(task.category, language)} ·{' '}
                  {task.distanceKm < 1
                    ? t('under 1 km away')
                    : t('{distance} km away', { distance: task.distanceKm })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
