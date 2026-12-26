'use client';

import type { TaskDetail, TaskPlace, TaskViewer } from '@jouy/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../../components/auth-provider';
import { useText } from '../../../../components/choices-provider';
import { TaskForm } from '../../../../components/task-form';
import type { Text } from '../../../../lib/i18n/translate';

/** Loads your open task into the form. The API refuses anyone else's changes. */
export function EditTask({ taskId }: { taskId: string }) {
  const { callApi } = useAuth();
  const { t } = useText();
  const [start, setStart] = useState<TaskDetail & TaskPlace>();
  const [problem, setProblem] = useState<Text>();

  useEffect(() => {
    let current = true;
    const path = `/tasks/${encodeURIComponent(taskId)}`;
    const load = async () => {
      const viewer = await callApi(`${path}/viewer`);
      if (viewer.status === 404 || viewer.status === 400) {
        return "We couldn't find this page";
      }
      if (viewer.ok && !((await viewer.json()) as TaskViewer).isPoster) {
        return 'Only the person who posted this task can change it';
      }
      const [task, place] = await Promise.all([callApi(path), callApi(`${path}/place`)]);
      if (!viewer.ok || !task.ok || !place.ok) {
        throw new Error(`Loading the task returned ${[viewer, task, place].map((r) => r.status)}`);
      }
      const detail = (await task.json()) as TaskDetail;
      return detail.status === 'open'
        ? { ...detail, ...((await place.json()) as TaskPlace) }
        : 'Only an open task can be changed';
    };
    load()
      .catch((error: unknown) => {
        console.error(error);
        return 'Something went wrong. Please try again.' as const;
      })
      .then((result) => {
        if (!current) {
          return;
        }
        if (typeof result === 'string') {
          setProblem(result);
        } else {
          setStart(result);
        }
      });
    return () => {
      current = false;
    };
  }, [callApi, taskId]);

  if (problem) {
    return (
      <>
        <p role="alert" className="problem">
          {t(problem)}
        </p>
        <Link href="/my-tasks">{t('My tasks')}</Link>
      </>
    );
  }
  return start ? <TaskForm start={start} /> : <p className="muted">{t('Loading…')}</p>;
}
