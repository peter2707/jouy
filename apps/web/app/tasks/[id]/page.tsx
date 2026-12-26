import { formatMoney } from '@jouy/shared';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CategoryIcon } from '../../../components/category-icon';
import { ShareTask } from '../../../components/share-task';
import { TaskOffers } from '../../../components/task-offers';
import { formatDate } from '../../../lib/format-date';
import { getTask } from '../../../lib/get-task';
import { getText } from '../../../lib/i18n/server';
import { categoryName } from '../../../lib/i18n/translate';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const task = (await getTask(id)) ?? notFound();
  const title = `${task.title} · Jouy`;
  const description = `${formatMoney(task.budgetAmount, task.currency)} · ${task.addressText}`;
  // What Telegram and others show with a shared link.
  return {
    title,
    description,
    openGraph: { title, description, siteName: 'Jouy', images: `/tasks/${id}/photo` },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function TaskPage({ params }: Props) {
  const task = (await getTask((await params).id)) ?? notFound();
  const { t, tMessage, language } = await getText();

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
            name: tMessage(task.poster.name),
            date: formatDate(task.createdAt, language),
          })}
        </p>
      </section>
      {task.status === 'open' && <ShareTask title={task.title} />}
      <TaskOffers taskId={task.id} taskStatus={task.status} photos={task.photos} />
    </main>
  );
}
