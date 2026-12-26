'use client';

import { ANYWHERE_KM, travelsAnywhere, type NearbyTask } from '@jouy/shared';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '../lib/auth-config';
import { getBrowserLocation } from '../lib/browser-location';
import { categoryName, type Text } from '../lib/i18n/translate';
import { useWorkerProfile } from '../lib/use-worker-profile';
import { useText } from './choices-provider';
import { TaskCard } from './task-card';
import { TaskSearch, type Filters } from './task-search';

interface Place {
  title: Text;
  latitude: number;
  longitude: number;
  radiusKm: number;
}

const PHNOM_PENH: Place = {
  title: 'Open tasks near Phnom Penh',
  latitude: 11.56,
  longitude: 104.93,
  radiusKm: 10,
};

export function NearbyTasks() {
  const { t, language } = useText();
  const { profile } = useWorkerProfile();
  const [chosen, setPlace] = useState<Place>();
  // Workers start with their own area, until they ask for somewhere else.
  const workArea = useMemo<Place | undefined>(
    () =>
      profile
        ? {
            title: 'Open tasks in your work area',
            latitude: profile.latitude,
            longitude: profile.longitude,
            radiusKm: travelsAnywhere(profile.serviceRadiusKm)
              ? ANYWHERE_KM
              : profile.serviceRadiusKm,
          }
        : undefined,
    [profile],
  );
  const place = chosen ?? workArea ?? PHNOM_PENH;
  const [locationFailed, setLocationFailed] = useState(false);
  const [filters, setFilters] = useState<Filters>({ words: '' });
  const search = useMemo(() => ({ place, ...filters }), [place, filters]);
  const [result, setResult] = useState<{ search: object; tasks: NearbyTask[] | null } | null>(null);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const { latitude, longitude, radiusKm } = search.place;
      const query = new URLSearchParams({
        lat: String(latitude),
        lng: String(longitude),
        radiusKm: String(radiusKm),
        q: search.words,
      });
      if (search.category) {
        query.set('category', search.category);
      }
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
          setResult({ search, tasks });
        }
      });
    return () => {
      current = false;
    };
  }, [search]);

  async function searchNearMe() {
    setLocationFailed(false);
    try {
      const { latitude, longitude } = await getBrowserLocation();
      // About 1 km is precise enough to search, and web addresses end up in server logs.
      setPlace({
        title: 'Open tasks near you',
        latitude: Number(latitude.toFixed(2)),
        longitude: Number(longitude.toFixed(2)),
        radiusKm: 10,
      });
    } catch (error) {
      console.error(error);
      setLocationFailed(true);
    }
  }

  const loading = result?.search !== search;
  const filtered = Boolean(filters.words || filters.category);
  const tasks = result?.tasks;

  return (
    <section className="stack">
      {profile === null && (
        <div className="panel">
          <p>{t('Want more work? Tell people what you can do.')}</p>
          <Link href="/profile" className="button">
            {t('Set up your worker profile')}
          </Link>
        </div>
      )}
      <h2>{t(place.title)}</h2>
      <button type="button" onClick={searchNearMe}>
        {t('Use my location')}
      </button>
      {chosen && workArea && (
        <button type="button" onClick={() => setPlace(undefined)}>
          {t('Show my work area')}
        </button>
      )}
      <TaskSearch filters={filters} onChange={setFilters} />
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
        <p className="panel">
          {filtered
            ? t('No tasks match. Try other words, or All.')
            : place.radiusKm === ANYWHERE_KM
              ? t('No open tasks yet.')
              : t('No open tasks within {distance} km yet.', { distance: place.radiusKm })}
        </p>
      )}
      {!loading && tasks && (
        <ul className="stack">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              detail={
                <>
                  {categoryName(task.category, language)} ·{' '}
                  {task.distanceKm < 1
                    ? t('under 1 km away')
                    : t('{distance} km away', { distance: task.distanceKm })}
                </>
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
