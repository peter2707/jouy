import { formatMoney, type TaskDetail } from '@jouy/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { TaskOffers } from '../../../components/task-offers';
import { apiUrl } from '../../../lib/auth-config';
import { formatDate } from '../../../lib/format-date';
import { getText } from '../../../lib/i18n/server';
import { categoryName } from '../../../lib/i18n/translate';

type Props = { params: Promise<{ id: string }> };

// Runs on the server. cache() shares one API call between the title and the page.
const getTask = cache(async (id: string): Promise<TaskDetail> => {
  const url = `${process.env.API_URL ?? apiUrl}/tasks/${encodeURIComponent(id)}`;
  const response = await fetch(url, { cache: 'no-store' });
  if (response.status === 404 || response.status === 400) {
    notFound();
  }
  if (!response.ok) {
    throw new Error(`GET /tasks/:id returned ${response.status}`);
  }
  return (await response.json()) as TaskDetail;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const task = await getTask((await params).id);
  return { title: `${task.title} · Jouy` };
}

export default async function TaskPage({ params }: Props) {
  const task = await getTask((await params).id);
  const { t, language } = await getText();

  return (
    <main>
      <h1>{task.title}</h1>
      <p>
        <strong>{formatMoney(task.budgetAmount, task.currency)}</strong> ·{' '}
        {categoryName(task.category, language)} · {t(task.status)}
      </p>
      {task.description && <p style={{ whiteSpace: 'pre-wrap' }}>{task.description}</p>}
      {task.photos.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {task.photos.map((photo, index) => (
            // Links expire after an hour, so Next.js can't optimise and cache these.
            <Image
              key={photo.id}
              src={photo.url}
              alt={t('Photo {number} of the task', { number: index + 1 })}
              width={240}
              height={180}
              unoptimized
              style={{ objectFit: 'cover' }}
            />
          ))}
        </div>
      )}
      <p>{t('Area: {area}', { area: task.addressText })}</p>
      {task.dueDate && <p>{t('Due: {date}', { date: formatDate(task.dueDate, language) })}</p>}
      <p>
        {t('Posted by {name} on {date}', {
          name: task.poster.name,
          date: formatDate(task.createdAt, language),
        })}
      </p>
      <TaskOffers taskId={task.id} taskStatus={task.status} photos={task.photos} />
      <p>
        <Link href="/">{t('Back to tasks')}</Link>
      </p>
    </main>
  );
}
