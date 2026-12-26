import { formatMoney, type TaskDetail } from '@jouy/shared';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { CategoryIcon } from '../../../components/category-icon';
import { TaskOffers } from '../../../components/task-offers';
import { apiUrl } from '../../../lib/auth-config';
import { formatDate } from '../../../lib/format-date';
import { getText } from '../../../lib/i18n/server';
import { categoryName } from '../../../lib/i18n/translate';

type Props = { params: Promise<{ id: string }> };

// Runs on the server. cache() shares one API call between the title and the page.
const getTask = cache(async (id: string): Promise<TaskDetail> => {
  const url = `${process.env.API_URL ?? apiUrl}/tasks/${encodeURIComponent(id)}`;
  // So the API's limits count this visitor, and not our own server for everyone.
  const forwardedFor = (await headers()).get('x-forwarded-for');
  const response = await fetch(url, {
    cache: 'no-store',
    headers: forwardedFor ? { 'x-forwarded-for': forwardedFor } : {},
  });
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
      <Link href="/">← {t('Back to tasks')}</Link>
      <h1>{task.title}</h1>
      <div className="row">
        <strong className="price task-price">
          {formatMoney(task.budgetAmount, task.currency)}
        </strong>
        <span className={`tag tag-${task.status}`}>{t(task.status)}</span>
      </div>
      <div className="row">
        <CategoryIcon slug={task.category.slug} />
        <span>{categoryName(task.category, language)}</span>
      </div>
      {task.photos.length > 0 && (
        <div className="photos">
          {task.photos.map((photo, index) => (
            // Opens the full photo. Links expire after an hour, so Next.js can't cache these.
            <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer">
              <Image
                src={photo.smallUrl}
                alt={t('Photo {number} of the task', { number: index + 1 })}
                width={280}
                height={210}
                unoptimized
              />
            </a>
          ))}
        </div>
      )}
      <section className="panel">
        {task.description && <p className="typed">{task.description}</p>}
        <p>{t('Area: {area}', { area: task.addressText })}</p>
        {task.dueDate && <p>{t('Due: {date}', { date: formatDate(task.dueDate, language) })}</p>}
        <p className="muted small">
          {t('Posted by {name} on {date}', {
            name: task.poster.name,
            date: formatDate(task.createdAt, language),
          })}
        </p>
      </section>
      <TaskOffers taskId={task.id} taskStatus={task.status} photos={task.photos} />
    </main>
  );
}
