'use client';

import { formatMoney, type ListedTask } from '@jouy/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { PhotoStrip } from './photo-strip';

/** One task in a list. */
export function TaskCard(props: { task: ListedTask; detail: ReactNode; children?: ReactNode }) {
  const { task, detail, children } = props;
  return (
    <li className="task-card">
      <PhotoStrip task={task} />
      <Link href={`/tasks/${task.id}`} className="task-link">
        <span className="title">{task.title}</span>
        <span className="price">{formatMoney(task.budgetAmount, task.currency)}</span>
        <span className="detail muted small">{detail}</span>
      </Link>
      {children}
    </li>
  );
}
