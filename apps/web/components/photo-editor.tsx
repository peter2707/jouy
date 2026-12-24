'use client';

import { MAX_PHOTOS, type Photo, type PhotoUpload } from '@jouy/shared';
import { useState, type ChangeEvent } from 'react';
import { shrinkPhoto } from '../lib/shrink-photo';
import { useAuth } from './auth-provider';

/** Lets the poster add and remove photos while their task is open. */
export function PhotoEditor(props: {
  taskId: string;
  photos: Photo[];
  onChanged: () => Promise<void>;
}) {
  const { taskId, photos, onChanged } = props;
  const { callApi } = useAuth();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const room = MAX_PHOTOS - photos.length;

  async function upload(file: File) {
    let photo: Blob;
    try {
      photo = await shrinkPhoto(file);
    } catch (error) {
      console.error(error);
      throw new PhotoProblem(`We couldn't read ${file.name}. Try a JPEG or PNG photo.`);
    }
    const started = await callApi(`/tasks/${taskId}/photos/upload-url`, { method: 'POST' });
    await check(started);
    const { photoId, uploadUrl } = (await started.json()) as PhotoUpload;

    // Straight to storage. The link itself is the permission, so no token is sent.
    const sent = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'image/jpeg' },
      body: photo,
    });
    await check(sent);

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
        throw new PhotoProblem(`A task can have up to ${MAX_PHOTOS} photos.`);
      }
    });
  }

  function remove(photo: Photo) {
    void run(async () => {
      await check(await callApi(`/tasks/${taskId}/photos/${photo.id}`, { method: 'DELETE' }));
    });
  }

  return (
    <section>
      <h2>Your photos</h2>
      {room > 0 && (
        <label>
          Add photos (up to {room} more). Everyone can see them.
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={busy}
            onChange={choose}
            style={{ display: 'block' }}
          />
        </label>
      )}
      {busy && <p role="status">Saving…</p>}
      {problem && (
        <p role="alert" style={{ color: '#b00020' }}>
          {problem}
        </p>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        {photos.map((photo, index) => (
          <button key={photo.id} type="button" disabled={busy} onClick={() => remove(photo)}>
            Remove photo {index + 1}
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
