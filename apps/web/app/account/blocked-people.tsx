'use client';

import type { BlockedPerson } from '@jouy/shared';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';

/** Shown only to someone who has blocked anyone. */
export function BlockedPeople() {
  const { callApi } = useAuth();
  const { t, tMessage } = useText();
  const [people, setPeople] = useState<BlockedPerson[]>([]);

  const load = useCallback(async () => {
    const response = await callApi('/me/blocks');
    return response.ok ? ((await response.json()) as BlockedPerson[]) : [];
  }, [callApi]);

  useEffect(() => {
    let current = true;
    load().then((result) => current && setPeople(result), console.error);
    return () => {
      current = false;
    };
  }, [load]);

  async function unblock(id: string) {
    try {
      await callApi(`/me/blocks/${id}`, { method: 'DELETE' });
      setPeople(await load());
    } catch (error) {
      console.error(error); // the person stays in the list, so they can try again
    }
  }

  if (people.length === 0) {
    return null;
  }
  return (
    <section className="panel">
      <h2>{t('People you blocked')}</h2>
      <ul>
        {people.map((person) => (
          <li key={person.id} className="item row">
            <strong>{tMessage(person.name)}</strong>
            <button type="button" className="quiet" onClick={() => unblock(person.id)}>
              {t('Unblock')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
