'use client';

import { formatMoney, type MyJob } from '@jouy/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';
import { Person } from '../../components/person';
import { TaskCard } from '../../components/task-card';
import { Count, useUpdates } from '../../components/updates-provider';
import { WrongRole } from '../../components/wrong-role';
import { categoryName } from '../../lib/i18n/translate';

/** Every task you have made an offer on, and the way back to its messages. */
export function MyJobs() {
  const { callApi, profile } = useAuth();
  const { updates } = useUpdates();
  const { t, language } = useText();
  const [jobs, setJobs] = useState<MyJob[]>();
  const [failed, setFailed] = useState(false);

  // Loads again when there is more news, so the list matches the bar above it.
  useEffect(() => {
    let current = true;
    const load = async () => {
      const response = await callApi('/me/jobs');
      if (!response.ok) {
        throw new Error(`GET /me/jobs returned ${response.status}`);
      }
      return (await response.json()) as MyJob[];
    };
    load().then(
      (result) => {
        if (current) {
          setJobs(result);
          setFailed(false);
        }
      },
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
  }, [callApi, updates.jobs]);

  if (!jobs) {
    return failed ? (
      <p role="alert" className="problem">
        {t("We couldn't load your jobs. Please refresh the page.")}
      </p>
    ) : (
      <p className="muted">{t('Loading…')}</p>
    );
  }
  if (jobs.length === 0) {
    return profile?.role === 'poster' ? (
      <WrongRole why="This page is for workers. To do tasks too, change how you use Jouy." />
    ) : (
      <>
        <p className="panel">{t("You haven't made any offers yet.")}</p>
        <Link href="/" className="button primary">
          {t('Find tasks')}
        </Link>
      </>
    );
  }

  return (
    <ul className="stack">
      {jobs.map((job) => {
        const accepted = job.offer.status === 'accepted';
        return (
          <TaskCard key={job.id} task={job} detail={categoryName(job.category, language)}>
            {job.justAccepted && (
              <p className="banner">
                <strong>
                  {t('Your offer was accepted! Open it for the address and messages.')}
                </strong>
              </p>
            )}
            <div className="row">
              <span className={`tag tag-${accepted ? job.status : job.offer.status}`}>
                {accepted
                  ? t(job.status === 'assigned' ? 'your job' : job.status)
                  : t(job.offer.status)}
              </span>
              <span>
                {t('Your offer: {price}', {
                  price: formatMoney(job.offer.amount, job.offer.currency),
                })}
              </span>
            </div>
            <Person person={job.poster} />
            {accepted && (
              <Link href={`/tasks/${job.id}#messages`} className="button primary">
                {t('Messages')} <Count value={job.unreadMessages} />
              </Link>
            )}
          </TaskCard>
        );
      })}
    </ul>
  );
}
