'use client';

import { formatMoney, type NearbyTask } from '@jouy/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiUrl } from '../lib/auth-config';
import { getBrowserLocation } from '../lib/browser-location';

const PHNOM_PENH = { latitude: 11.56, longitude: 104.93, name: 'Phnom Penh' };

export function NearbyTasks() {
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
        name: 'you',
      });
    } catch (error) {
      console.error(error);
      setLocationFailed(true);
    }
  }

  const loading = result?.place !== place;
  const tasks = result?.tasks;

  return (
    <section>
      <h2>Open tasks near {place.name}</h2>
      <button type="button" onClick={searchNearMe}>
        Use my location
      </button>
      {locationFailed && <p role="alert">We couldn&apos;t get your location.</p>}
      {loading && <p role="status">Loading…</p>}
      {!loading && !tasks && (
        <p role="alert">We couldn&apos;t load tasks. Please refresh the page.</p>
      )}
      {!loading && tasks?.length === 0 && <p>No open tasks within 10 km yet.</p>}
      {!loading && tasks && (
        <ul>
          {tasks.map((task) => (
            <li key={task.id}>
              <Link href={`/tasks/${task.id}`}>{task.title}</Link> ·{' '}
              {formatMoney(task.budgetAmount, task.currency)} · {task.category.nameEn} ·{' '}
              {task.distanceKm < 1 ? 'under 1 km' : `${task.distanceKm} km`} away
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
