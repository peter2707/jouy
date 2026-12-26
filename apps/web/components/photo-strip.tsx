'use client';

import type { ListedTask } from '@jouy/shared';
import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { CategoryIcon } from './category-icon';
import { useText } from './choices-provider';

/** A task's photos to swipe through, or a picture of its category if it has none. */
export function PhotoStrip({ task }: { task: ListedTask }) {
  const { photos, category } = task;
  const { t } = useText();
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const href = `/tasks/${task.id}`;

  // The title below is the real link. These repeat it for fingers and mice, so Tab skips them.
  if (photos.length === 0) {
    return (
      <Link href={href} tabIndex={-1} aria-hidden="true" className="no-photo">
        <CategoryIcon slug={category.slug} />
      </Link>
    );
  }

  const go = (step: number) =>
    strip.current?.scrollBy({ left: step * strip.current.clientWidth, behavior: 'smooth' });

  return (
    <div className="strip-box">
      <div
        ref={strip}
        className="strip"
        onScroll={({ currentTarget: el }) => setIndex(Math.round(el.scrollLeft / el.clientWidth))}
      >
        {photos.map((photo, i) => (
          <Link key={photo.id} href={href} tabIndex={-1}>
            {/* Links expire after an hour, so Next.js can't optimise and cache these. */}
            <Image
              src={photo.smallUrl}
              alt={t('Photo {number} of the task', { number: i + 1 })}
              fill
              unoptimized
            />
          </Link>
        ))}
      </div>
      <CategoryIcon slug={category.slug} />
      {photos.length > 1 && (
        <>
          <span className="strip-count" aria-hidden="true">
            {index + 1} / {photos.length}
          </span>
          {index > 0 && (
            <button
              type="button"
              className="strip-back"
              aria-label={t('Previous photo')}
              onClick={() => go(-1)}
            >
              ‹
            </button>
          )}
          {index < photos.length - 1 && (
            <button
              type="button"
              className="strip-next"
              aria-label={t('Next photo')}
              onClick={() => go(1)}
            >
              ›
            </button>
          )}
        </>
      )}
    </div>
  );
}
