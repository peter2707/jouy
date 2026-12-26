'use client';

import { useState, useSyncExternalStore } from 'react';
import { useText } from './choices-provider';

const never = () => () => undefined;

/** Sends a link to a task: through the phone's own share menu, Telegram, or by copying it. */
export function ShareTask({ title }: { title: string }) {
  const { t } = useText();
  const [copied, setCopied] = useState<boolean>();
  // Only the browser knows these, so the server leaves them out.
  const url = useSyncExternalStore(
    never,
    () => window.location.href.split('#')[0],
    () => '',
  );
  const canShare = useSyncExternalStore(
    never,
    () => 'share' in navigator,
    () => false,
  );

  async function share() {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      // Closing the menu without choosing also ends up here, which is fine.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        console.error(error);
      }
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch (error) {
      console.error(error);
      setCopied(false);
    }
  }

  return (
    <section className="panel">
      <h2>{t('Share this task')}</h2>
      <div className="row">
        {canShare && (
          <button type="button" onClick={share}>
            {t('Share')}
          </button>
        )}
        <a
          className="button"
          href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`}
          target="_blank"
          rel="noreferrer"
        >
          Telegram
        </a>
        <button type="button" onClick={copy}>
          {t('Copy link')}
        </button>
      </div>
      {copied !== undefined && (
        <p role="status" className={copied ? 'picked' : 'problem'}>
          {copied ? `✓ ${t('Link copied')}` : t("We couldn't copy the link.")}
        </p>
      )}
    </section>
  );
}
