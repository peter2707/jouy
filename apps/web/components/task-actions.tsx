'use client';

import type { TaskStatus } from '@jouy/shared';
import { useState } from 'react';
import { useAuth } from './auth-provider';

/** The poster's buttons for finishing or cancelling a task. */
export function TaskActions(props: {
  taskId: string;
  taskStatus: TaskStatus;
  onChanged: () => Promise<void>;
}) {
  const { taskId, taskStatus, onChanged } = props;
  const { callApi } = useAuth();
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

  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {taskStatus === 'assigned' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => act('complete', "Mark this task as done? You can't undo this.")}
        >
          Mark as done
        </button>
      )}
      {(taskStatus === 'open' || taskStatus === 'assigned') && (
        <button
          type="button"
          disabled={busy}
          onClick={() => act('cancel', "Cancel this task? You can't undo this.")}
        >
          Cancel task
        </button>
      )}
      {problem && (
        <p role="alert" style={{ color: '#b00020' }}>
          {problem}
        </p>
      )}
    </div>
  );
}
