'use client';

import {
  formatMoney,
  type Offer,
  type Photo,
  type ReceivedOffer,
  type TaskStatus,
  type TaskViewer,
} from '@jouy/shared';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { Conversation } from './conversation';
import { OfferForm } from './offer-form';
import { Person } from './person';
import { PersonActions } from './person-actions';
import { PhotoEditor } from './photo-editor';
import { ReportForm } from './report-form';
import { Reviews } from './reviews';
import { TaskActions } from './task-actions';
import { TaskPlace } from './task-place';
import { useUpdates } from './updates-provider';
import { WrongRole } from './wrong-role';

type Loaded = TaskViewer & { offers: ReceivedOffer[] };

/**
 * The offers part of a task page. The poster sees every offer and can accept one, and a worker
 * sees only their own. The API enforces this too; here it only decides what to show.
 */
export function TaskOffers(props: { taskId: string; taskStatus: TaskStatus; photos: Photo[] }) {
  const { taskId, taskStatus, photos } = props;
  const { status, profile: account, signIn, callApi } = useAuth();
  const { t, tMessage } = useText();
  const { markSeen } = useUpdates();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<Loaded> => {
    const getJson = async (path: string) => {
      const response = await callApi(path);
      if (!response.ok) {
        throw new Error(`GET ${path} returned ${response.status}`);
      }
      return response.json();
    };
    const viewer = (await getJson(`/tasks/${taskId}/viewer`)) as TaskViewer;
    const offers = viewer.isPoster
      ? ((await getJson(`/tasks/${taskId}/offers`)) as ReceivedOffer[])
      : [];
    return { ...viewer, offers };
  }, [callApi, taskId]);

  const showLoadProblem = (error: unknown) => {
    console.error(error);
    setProblem("We couldn't load the offers. Please refresh the page.");
  };

  useEffect(() => {
    if (status !== 'ready') {
      return;
    }
    let current = true;
    load().then(
      (result) => current && setLoaded(result),
      (error: unknown) => current && showLoadProblem(error),
    );
    return () => {
      current = false;
    };
  }, [status, load]);

  // The poster has now seen these offers. Times compare correctly as text.
  const newestOffer = loaded?.offers
    .map((offer) => offer.createdAt)
    .sort()
    .at(-1);
  useEffect(() => {
    if (newestOffer) {
      void markSeen(taskId, newestOffer);
    }
  }, [newestOffer, markSeen, taskId]);

  // Shows the latest offers, and the latest task status from the server.
  async function reload() {
    try {
      setLoaded(await load());
    } catch (error) {
      showLoadProblem(error);
    }
    router.refresh();
  }

  async function act(offer: Offer, action: 'accept' | 'withdraw', question: string) {
    if (!window.confirm(question)) {
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      const response = await callApi(`/offers/${offer.id}/${action}`, { method: 'POST' });
      if (response.status === 409) {
        setProblem(((await response.json()) as { message: string }).message);
      } else if (!response.ok) {
        throw new Error(`POST /offers/:id/${action} returned ${response.status}`);
      }
      await reload();
    } catch (error) {
      console.error(error);
      setProblem('Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  if (status === 'signed-out' && taskStatus === 'open') {
    return (
      <section className="panel">
        <h2>{t('Make an offer')}</h2>
        <button type="button" className="primary" onClick={signIn}>
          {t('Sign in to make an offer')}
        </button>
      </section>
    );
  }
  if (status !== 'ready') {
    return null;
  }

  const alert = problem && (
    <p role="alert" className="problem">
      {tMessage(problem)}
    </p>
  );
  if (!loaded) {
    return (
      alert || (
        <p role="status" className="muted">
          {t('Loading offers…')}
        </p>
      )
    );
  }

  const { isPoster, poster, myOffer, offers } = loaded;
  // Workers can see who they would work for.
  const postedBy = (
    <section className="panel">
      <h2>{t('Posted by')}</h2>
      <Person person={poster} />
      <PersonActions person={poster} onBlocked={reload} />
      <details className="more">
        <summary>{t('Report this task')}</summary>
        <ReportForm taskId={taskId} />
      </details>
    </section>
  );
  if (isPoster) {
    return (
      <>
        {taskStatus === 'open' && (
          <PhotoEditor taskId={taskId} photos={photos} onChanged={reload} />
        )}
        <section className="panel">
          <h2>{t('Offers')}</h2>
          {alert}
          {offers.length === 0 && <p className="muted">{t('No offers yet.')}</p>}
          <ul>
            {offers.map((offer) => (
              <li key={offer.id} className="item">
                <Person
                  person={offer.worker}
                  href={offer.worker.hasProfile ? `/workers/${offer.worker.id}` : undefined}
                />
                <OfferSummary offer={offer} />
                <PersonActions person={offer.worker} onBlocked={reload} />
                {taskStatus === 'open' && offer.status === 'pending' && (
                  <button
                    type="button"
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      act(
                        offer,
                        'accept',
                        t("Accept {name}'s offer? The other offers will be declined.", {
                          name: offer.worker.name,
                        }),
                      )
                    }
                  >
                    {t('Accept')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
        <TaskActions taskId={taskId} taskStatus={taskStatus} onChanged={reload} />
        {offers.some((offer) => offer.status === 'accepted') && (
          <AfterAccepting taskId={taskId} taskStatus={taskStatus} />
        )}
      </>
    );
  }

  if (myOffer) {
    return (
      <>
        {postedBy}
        <section className="panel">
          <h2>{t('Your offer')}</h2>
          {alert}
          {loaded.changedSinceOffer && myOffer.status === 'pending' && (
            <p role="status" className="unsure">
              {t('This task has changed since your offer. Please read it again.')}
            </p>
          )}
          <OfferSummary offer={myOffer} />
          {myOffer.status === 'pending' && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() =>
                act(myOffer, 'withdraw', t("Withdraw your offer? You can't make another one here."))
              }
            >
              {t('Withdraw')}
            </button>
          )}
        </section>
        {myOffer.status === 'accepted' && (
          <AfterAccepting taskId={taskId} taskStatus={taskStatus} />
        )}
      </>
    );
  }

  if (taskStatus !== 'open') {
    return postedBy;
  }
  return (
    <>
      {postedBy}
      <section className="panel">
        <h2>{t('Make an offer')}</h2>
        {alert}
        {account?.role === 'poster' ? (
          <WrongRole why="Only workers can make an offer. To do tasks too, change how you use Jouy." />
        ) : (
          <OfferForm taskId={taskId} onSent={reload} />
        )}
      </section>
    </>
  );
}

function OfferSummary({ offer }: { offer: Offer }) {
  const { t } = useText();
  return (
    <>
      <div className="row">
        <span className="price">{formatMoney(offer.amount, offer.currency)}</span>
        <span className={`tag tag-${offer.status}`}>{t(offer.status)}</span>
      </div>
      <p className="typed">{offer.message}</p>
    </>
  );
}

/** What the poster and the accepted worker share. */
function AfterAccepting(props: { taskId: string; taskStatus: TaskStatus }) {
  return (
    <>
      {props.taskStatus === 'assigned' && <TaskPlace taskId={props.taskId} />}
      {props.taskStatus === 'completed' && <Reviews taskId={props.taskId} />}
      <Conversation taskId={props.taskId} />
    </>
  );
}
