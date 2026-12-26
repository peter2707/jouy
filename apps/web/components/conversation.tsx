'use client';

import { createMessageSchema, type Message } from '@jouy/shared';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { formatDateTime } from '../lib/format-date';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';
import { Field } from './field';
import { useUpdates } from './updates-provider';

const REFRESH_MS = 10_000;

/** Messages between the poster and the accepted worker. Checks for new ones every 10 seconds. */
export function Conversation({ taskId }: { taskId: string }) {
  const { callApi } = useAuth();
  const { markSeen } = useUpdates();
  const section = useRef<HTMLElement>(null);
  const { t, tMessage, language } = useText();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await callApi(`/tasks/${taskId}/messages`);
      if (!response.ok) {
        throw new Error(`GET /tasks/:id/messages returned ${response.status}`);
      }
      setMessages((await response.json()) as Message[]);
      setLoadFailed(false);
    } catch (problem) {
      console.error(problem);
      setLoadFailed(true);
    }
  }, [callApi, taskId]);

  // What is on screen now has been seen. Null, before any message, still counts as a first look.
  const newest = messages && (messages.at(-1)?.createdAt ?? null);
  const loaded = messages !== null;
  useEffect(() => {
    if (loaded) {
      void markSeen(taskId, newest);
    }
  }, [loaded, newest, markSeen, taskId]);

  // My jobs and My tasks link straight here, but this part appears after the page has loaded.
  useEffect(() => {
    if (loaded && window.location.hash === '#messages') {
      section.current?.scrollIntoView();
    }
  }, [loaded]);

  useEffect(() => {
    const refresh = () => {
      // A tab in the background doesn't need new messages, and the requests cost money.
      if (document.visibilityState === 'visible') {
        void load();
      }
    };
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = createMessageSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }
    setError(undefined);
    setSending(true);
    try {
      const response = await callApi(`/tasks/${taskId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input.data),
      });
      if (response.status === 403) {
        setError(((await response.json()) as { message: string }).message);
        setSending(false);
        return;
      }
      if (!response.ok) {
        throw new Error(`POST /tasks/:id/messages returned ${response.status}`);
      }
      form.reset();
      await load();
    } catch (problem) {
      console.error(problem);
      setError("We couldn't send your message. Please try again.");
    }
    setSending(false);
  }

  return (
    <section ref={section} id="messages" className="panel">
      <h2>{t('Messages')}</h2>
      {loadFailed && (
        <p role="alert" className="problem">
          {t("We couldn't load new messages. Trying again soon.")}
        </p>
      )}
      {!messages && !loadFailed && (
        <p role="status" className="muted">
          {t('Loading messages…')}
        </p>
      )}
      {messages?.length === 0 && <p className="muted">{t('No messages yet.')}</p>}
      <ul className="chat" aria-label={t('Messages')} aria-live="polite">
        {messages?.map((message) => (
          <li key={message.id} className={message.mine ? 'bubble bubble-mine' : 'bubble'}>
            <strong>{message.mine ? t('You') : tMessage(message.sender.name)}</strong>{' '}
            <small className="muted">{formatDateTime(message.createdAt, language)}</small>
            {message.body ? (
              <div className="typed">{message.body}</div>
            ) : (
              <em className="muted">{t('Deleted message')}</em>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={submit} noValidate className="stack">
        <Field label={t('New message')} name="body" error={error}>
          <textarea id="body" name="body" rows={2} maxLength={1000} />
        </Field>
        <button type="submit" className="primary" disabled={sending}>
          {sending ? t('Sending…') : t('Send')}
        </button>
      </form>
    </section>
  );
}
