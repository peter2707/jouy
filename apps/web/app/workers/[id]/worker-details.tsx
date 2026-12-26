'use client';

import { travelsAnywhere, type PublicWorker } from '@jouy/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../components/auth-provider';
import { Avatar } from '../../../components/avatar';
import { CategoryIcon } from '../../../components/category-icon';
import { useText } from '../../../components/choices-provider';
import { PersonActions } from '../../../components/person-actions';
import { RatingStars } from '../../../components/stars';
import { categoryName } from '../../../lib/i18n/translate';

export function WorkerDetails({ workerId }: { workerId: string }) {
  const { callApi, profile } = useAuth();
  const { t, language } = useText();
  const [worker, setWorker] = useState<PublicWorker | 'missing' | 'failed'>();

  useEffect(() => {
    let current = true;
    const load = async () => {
      const response = await callApi(`/workers/${encodeURIComponent(workerId)}`);
      if (response.status === 404 || response.status === 400) {
        return 'missing';
      }
      if (!response.ok) {
        throw new Error(`GET /workers/:id returned ${response.status}`);
      }
      return (await response.json()) as PublicWorker;
    };
    load()
      .catch((error: unknown) => {
        console.error(error);
        return 'failed' as const;
      })
      .then((result) => {
        if (current) {
          setWorker(result);
        }
      });
    return () => {
      current = false;
    };
  }, [callApi, workerId]);

  if (!worker) {
    return <p>{t('Loading…')}</p>;
  }
  if (worker === 'missing') {
    return <h1>{t("This person hasn't set up a worker profile")}</h1>;
  }
  if (worker === 'failed') {
    return (
      <p role="alert" className="problem">
        {t('Something went wrong. Please try again.')}
      </p>
    );
  }

  return (
    <>
      <div className="person-row">
        <Avatar url={worker.photoUrl} size={96} />
        <div>
          <h1>{worker.name}</h1>
          <RatingStars {...worker} />
        </div>
      </div>
      <section className="panel">
        <h2>{t('Skills')}</h2>
        <ul className="stack">
          {worker.skills.map((skill) => (
            <li key={skill.slug} className="row">
              <CategoryIcon slug={skill.slug} /> {categoryName(skill, language)}
            </li>
          ))}
        </ul>
      </section>
      <section className="panel">
        {worker.bio && <p className="typed">{worker.bio}</p>}
        <p className="muted">
          {travelsAnywhere(worker.serviceRadiusKm)
            ? t('Travels {distance} km or more', { distance: worker.serviceRadiusKm })
            : t('Travels up to {distance} km', { distance: worker.serviceRadiusKm })}
        </p>
      </section>
      {profile?.id === workerId ? (
        <Link href="/profile">{t('Change your profile')}</Link>
      ) : (
        <PersonActions person={worker} />
      )}
    </>
  );
}
