'use client';

import { MAX_PHOTOS, type Photo, type TaskPhotoUpload } from '@jouy/shared';
import Image from 'next/image';
import { useRef, useState, type ChangeEvent } from 'react';
import { shrinkPhoto } from '../lib/shrink-photo';
import { sendPhoto } from '../lib/upload-photo';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

/** Lets the poster add and remove photos while their task is open. */
export function PhotoEditor(props: {
  taskId: string;
  photos: Photo[];
  onChanged: () => Promise<void>;
}) {
  const { taskId, photos, onChanged } = props;
  const { callApi } = useAuth();
  const { t, tMessage } = useText();
  const picker = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const room = MAX_PHOTOS - photos.length;

  async function upload(file: File) {
    let photo: { full: Blob; small: Blob };
    try {
      photo = await shrinkPhoto(file);
    } catch (error) {
      console.error(error);
      throw new PhotoProblem(
        t("We couldn't read {file}. Try a JPEG or PNG photo.", { file: file.name }),
      );
    }
    const started = await callApi(`/tasks/${taskId}/photos/upload-url`, { method: 'POST' });
    await check(started);
    const { photoId, uploadUrl, smallUploadUrl } = (await started.json()) as TaskPhotoUpload;

    await Promise.all([
      sendPhoto(uploadUrl, photo.full).then(check),
      sendPhoto(smallUploadUrl, photo.small).then(check),
    ]);

    const added = await callApi(`/tasks/${taskId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoId }),
    });
    await check(added);
  }

  async function run(change: () => Promise<void>) {
    setBusy(true);
    setProblem('');
    try {
      await change();
    } catch (error) {
      console.error(error);
      setProblem(
        error instanceof PhotoProblem ? error.message : 'Something went wrong. Please try again.',
      );
    }
    // Even after a problem, because earlier photos may have been saved.
    await onChanged();
    setBusy(false);
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ''; // so the same photo can be chosen again
    void run(async () => {
      for (const file of files.slice(0, room)) {
        await upload(file);
      }
      if (files.length > room) {
        throw new PhotoProblem(t('A task can have up to {max} photos.', { max: MAX_PHOTOS }));
      }
    });
  }

  function remove(photo: Photo) {
    void run(async () => {
      await check(await callApi(`/tasks/${taskId}/photos/${photo.id}`, { method: 'DELETE' }));
    });
  }

  return (
    <section className="panel">
      <h2>{t('Your photos')}</h2>
      {room > 0 && (
        <>
          <p className="muted">
            {t('Add photos (up to {room} more). Everyone can see them.', { room })}
          </p>
          {/* The browser's own file button ignores our language, so ours opens it instead. */}
          <button type="button" disabled={busy} onClick={() => picker.current?.click()}>
            {t('Choose photos')}
          </button>
          <input
            ref={picker}
            type="file"
            accept="image/*"
            multiple
            hidden
            disabled={busy}
            onChange={choose}
          />
        </>
      )}
      {busy && (
        <p role="status" className="muted">
          {t('Saving…')}
        </p>
      )}
      {problem && (
        <p role="alert" className="problem">
          {tMessage(problem)}
        </p>
      )}
      <div className="row">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            className="quiet danger row"
            disabled={busy}
            onClick={() => remove(photo)}
          >
            <Image
              src={photo.smallUrl}
              alt=""
              width={40}
              height={40}
              unoptimized
              className="thumb"
            />
            {t('Remove photo {number}', { number: index + 1 })}
          </button>
        ))}
      </div>
    </section>
  );
}

/** A problem with a message that is fit to show. */
class PhotoProblem extends Error {}

async function check(response: Response) {
  if (response.status === 409) {
    throw new PhotoProblem(((await response.json()) as { message: string }).message);
  }
  if (!response.ok) {
    throw new Error(`Saving the photo returned ${response.status}`);
  }
}
