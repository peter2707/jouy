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
import { Conversation } from './conversation';
import { OfferForm } from './offer-form';
import { PhotoEditor } from './photo-editor';
import { Reviews } from './reviews';
import { TaskActions } from './task-actions';

type Loaded = TaskViewer & { offers: ReceivedOffer[] };

/**
 * The offers part of a task page. The poster sees every offer and can accept one, and a worker
 * sees only their own. The API enforces this too; here it only decides what to show.
 */
export function TaskOffers(props: { taskId: string; taskStatus: TaskStatus; photos: Photo[] }) {
  const { taskId, taskStatus, photos } = props;
  const { status, signIn, callApi } = useAuth();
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
      <section>
        <h2>Make an offer</h2>
        <button type="button" onClick={signIn}>
          Sign in to make an offer
        </button>
      </section>
    );
  }
  if (status !== 'ready') {
    return null;
  }

  const alert = problem && (
    <p role="alert" style={{ color: '#b00020' }}>
      {problem}
    </p>
  );
  if (!loaded) {
    return alert || <p role="status">Loading offers…</p>;
  }

  const { isPoster, myOffer, offers } = loaded;
  if (isPoster) {
    return (
      <section>
        {taskStatus === 'open' && (
          <PhotoEditor taskId={taskId} photos={photos} onChanged={reload} />
        )}
        <h2>Offers</h2>
        {alert}
        {offers.length === 0 && <p>No offers yet.</p>}
        <ul>
          {offers.map((offer) => (
            <li key={offer.id}>
              <strong>{offer.worker.name}</strong> ({ratingText(offer.worker)}) ·{' '}
              <OfferSummary offer={offer} />{' '}
              {taskStatus === 'open' && offer.status === 'pending' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    act(
                      offer,
                      'accept',
                      `Accept ${offer.worker.name}'s offer? The other offers will be declined.`,
                    )
                  }
                >
                  Accept
                </button>
              )}
            </li>
          ))}
        </ul>
        <TaskActions taskId={taskId} taskStatus={taskStatus} onChanged={reload} />
        {offers.some((offer) => offer.status === 'accepted') && (
          <AfterAccepting taskId={taskId} taskStatus={taskStatus} />
        )}
      </section>
    );
  }

  if (myOffer) {
    return (
      <section>
        <h2>Your offer</h2>
        {alert}
        <p>
          <OfferSummary offer={myOffer} />
        </p>
        {myOffer.status === 'pending' && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              act(myOffer, 'withdraw', "Withdraw your offer? You can't make another one here.")
            }
          >
            Withdraw
          </button>
        )}
        {myOffer.status === 'accepted' && (
          <AfterAccepting taskId={taskId} taskStatus={taskStatus} />
        )}
      </section>
    );
  }

  if (taskStatus !== 'open') {
    return null;
  }
  return (
    <section>
      <h2>Make an offer</h2>
      {alert}
      <OfferForm taskId={taskId} onSent={reload} />
    </section>
  );
}

function OfferSummary({ offer }: { offer: Offer }) {
  return (
    <>
      {formatMoney(offer.amount, offer.currency)} · {offer.message} · {offer.status}
    </>
  );
}

/** What the poster and the accepted worker share. */
function AfterAccepting(props: { taskId: string; taskStatus: TaskStatus }) {
  return (
    <>
      {props.taskStatus === 'completed' && <Reviews taskId={props.taskId} />}
      <Conversation taskId={props.taskId} />
    </>
  );
}

function ratingText({ averageRating, reviewCount }: ReceivedOffer['worker']) {
  if (averageRating === null) {
    return 'no reviews yet';
  }
  return `${averageRating.toFixed(1)} out of 5, ${reviewCount} review${reviewCount === 1 ? '' : 's'}`;
}
