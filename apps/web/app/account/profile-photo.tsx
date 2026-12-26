'use client';

import type { PhotoUpload } from '@jouy/shared';
import { useRef, useState, type ChangeEvent } from 'react';
import { useAuth, type Profile } from '../../components/auth-provider';
import { Avatar } from '../../components/avatar';
import { useText } from '../../components/choices-provider';
import type { Text } from '../../lib/i18n/translate';
import { squarePhoto } from '../../lib/shrink-photo';
import { sendPhoto } from '../../lib/upload-photo';

export function ProfilePhoto({ profile }: { profile: Profile }) {
  const { callApi, refresh } = useAuth();
  const { t } = useText();
  const picker = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<Text>();
  const [busy, setBusy] = useState(false);

  async function run(change: () => Promise<Text | undefined>) {
    setBusy(true);
    setProblem(undefined);
    try {
      setProblem(await change());
      refresh();
    } catch (error) {
      console.error(error);
      setProblem('Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // so the same photo can be chosen again
    if (!file) {
      return;
    }
    void run(async () => {
      let photo: Blob;
      try {
        photo = await squarePhoto(file);
      } catch (error) {
        console.error(error);
        return "We couldn't read this photo. Try a JPEG or PNG photo.";
      }
      const started = await must(callApi('/me/photo/upload-url', { method: 'POST' }));
      const { photoId, uploadUrl } = (await started.json()) as PhotoUpload;
      await must(sendPhoto(uploadUrl, photo));
      await must(
        callApi('/me/photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoId }),
        }),
      );
    });
  }

  function remove() {
    void run(async () => {
      await must(callApi('/me/photo', { method: 'DELETE' }));
      return undefined;
    });
  }

  return (
    <section className="panel account-photo">
      <Avatar url={profile.photoUrl} size={112} />
      <h2>{profile.name}</h2>
      <p className="muted small">{t('Signed-in people can see your picture and name.')}</p>
      <div className="row">
        {/* The browser's own file button ignores our language, so ours opens it instead. */}
        <button type="button" disabled={busy} onClick={() => picker.current?.click()}>
          {busy ? t('Saving…') : profile.photoUrl ? t('Change picture') : t('Add a picture')}
        </button>
        {profile.photoUrl && (
          <button type="button" className="danger" disabled={busy} onClick={remove}>
            {t('Remove picture')}
          </button>
        )}
      </div>
      <input ref={picker} type="file" accept="image/*" hidden disabled={busy} onChange={choose} />
      {problem && (
        <p role="alert" className="problem">
          {t(problem)}
        </p>
      )}
    </section>
  );
}

async function must(request: Promise<Response>): Promise<Response> {
  const response = await request;
  if (!response.ok) {
    throw new Error(`Saving the picture returned ${response.status}`);
  }
  return response;
}
