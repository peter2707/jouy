'use client';

import type { MyTask } from '@jouy/shared';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../components/auth-provider';
import { useText } from '../../components/choices-provider';
import { TaskCard } from '../../components/task-card';
import { Count, useUpdates } from '../../components/updates-provider';
import { categoryName } from '../../lib/i18n/translate';

/** The tasks you have posted, with ways to change or delete them. The API enforces the rules. */
export function MyTasks() {
  const { callApi } = useAuth();
  const { updates } = useUpdates();
  const { t, tMessage, language } = useText();
  const [tasks, setTasks] = useState<MyTask[]>();
  const [problem, setProblem] = useState('');
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await callApi('/me/tasks');
    if (!response.ok) {
      throw new Error(`GET /me/tasks returned ${response.status}`);
    }
    return (await response.json()) as MyTask[];
  }, [callApi]);

  useEffect(() => {
    let current = true;
    load().then(
      (result) => current && setTasks(result),
      (error: unknown) => {
        console.error(error);
        if (current) {
          setProblem("We couldn't load tasks. Please refresh the page.");
        }
      },
    );
    return () => {
      current = false;
    };
  }, [load, updates.tasks]); // again when there is more news, to match the bar above

  async function remove(task: MyTask) {
    const question = t(
      "Delete “{title}” for good? Its photos and offers go too. You can't undo this.",
      { title: task.title },
    );
    if (!window.confirm(question)) {
      return;
    }
    setBusy(true);
    setProblem('');
    setDeleted(false);
    let gone = false;
    try {
      const response = await callApi(`/tasks/${task.id}`, { method: 'DELETE' });
      if (response.status === 409) {
        setProblem(((await response.json()) as { message: string }).message);
      } else if (!response.ok && response.status !== 404) {
        throw new Error(`DELETE /tasks/:id returned ${response.status}`);
      } else {
        gone = true; // 404 means it was already gone
      }
      setTasks(await load());
      setDeleted(gone);
    } catch (error) {
      console.error(error);
      setProblem('Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  return (
    <>
      {deleted && (
        <div role="status" className="banner">
          <strong>✓ {t('The task is deleted.')}</strong>
        </div>
      )}
      {problem && (
        <p role="alert" className="problem">
          {tMessage(problem)}
        </p>
      )}
      {!tasks && !problem && <p className="muted">{t('Loading…')}</p>}
      {tasks?.length === 0 && <p className="panel">{t("You haven't posted any tasks yet.")}</p>}
      <ul className="stack">
        {tasks?.map((task) => (
          <TaskCard key={task.id} task={task} detail={categoryName(task.category, language)}>
            <div className="row">
              <span className={`tag tag-${task.status}`}>{t(task.status)}</span>
              {task.pendingOffers > 0 && (
                <strong>{t('Offers waiting: {count}', { count: task.pendingOffers })}</strong>
              )}
            </div>
            {!task.canDelete && (
              <Link href={`/tasks/${task.id}#messages`} className="button primary">
                {t('Messages')} <Count value={task.unreadMessages} />
              </Link>
            )}
            {(task.status === 'open' || task.canDelete) && (
              <div className="row">
                {task.status === 'open' && (
                  <Link href={`/tasks/${task.id}/edit`} className="button">
                    {t('Edit')}
                  </Link>
                )}
                {task.canDelete && (
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => remove(task)}
                  >
                    {t('Delete')}
                  </button>
                )}
              </div>
            )}
          </TaskCard>
        ))}
      </ul>
    </>
  );
}
