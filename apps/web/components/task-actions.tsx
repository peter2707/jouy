'use client';

import type { TaskStatus } from '@jouy/shared';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

/** The poster's buttons for changing, finishing or cancelling a task. */
export function TaskActions(props: {
  taskId: string;
  taskStatus: TaskStatus;
  onChanged: () => Promise<void>;
}) {
  const { taskId, taskStatus, onChanged } = props;
  const { callApi } = useAuth();
  const { t, tMessage } = useText();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function act(action: 'complete' | 'cancel', question: string) {
    if (!window.confirm(question)) {
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      const response = await callApi(`/tasks/${taskId}/${action}`, { method: 'POST' });
      if (response.status === 409) {
        setProblem(((await response.json()) as { message: string }).message);
      } else if (!response.ok) {
        throw new Error(`POST /tasks/:id/${action} returned ${response.status}`);
      }
      await onChanged();
    } catch (error) {
      console.error(error);
      setProblem('Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  if (!problem && taskStatus !== 'open' && taskStatus !== 'assigned') {
    return null;
  }
  return (
    <div className="row">
      {taskStatus === 'open' && (
        <Link href={`/tasks/${taskId}/edit`} className="button">
          {t('Edit task')}
        </Link>
      )}
      {taskStatus === 'assigned' && (
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => act('complete', t("Mark this task as done? You can't undo this."))}
        >
          {t('Mark as done')}
        </button>
      )}
      {(taskStatus === 'open' || taskStatus === 'assigned') && (
        <button
          type="button"
          className="danger"
          disabled={busy}
          onClick={() => act('cancel', t("Cancel this task? You can't undo this."))}
        >
          {t('Cancel task')}
        </button>
      )}
      {problem && (
        <p role="alert" className="problem">
          {tMessage(problem)}
        </p>
      )}
    </div>
  );
}
