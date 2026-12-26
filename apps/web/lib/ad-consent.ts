import { useSyncExternalStore } from 'react';

export type AdConsent = 'yes' | 'no' | 'unanswered';

const COOKIE = 'jouy-ads';
const SIX_MONTHS = 182 * 24 * 60 * 60;
const CHANGED = 'jouy-ads-changed';

function read(): AdConsent {
  const answer = document.cookie.match(/(?:^|; )jouy-ads=(yes|no)(?:;|$)/)?.[1];
  return (answer as AdConsent | undefined) ?? 'unanswered';
}

function subscribe(listener: () => void) {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}

/** Null on the server and in the first moment, when the answer isn't known. */
export const useAdConsent = () => useSyncExternalStore(subscribe, read, () => null);

export function saveAdConsent(answer: 'yes' | 'no') {
  const before = read();
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE}=${answer}; Path=/; Max-Age=${SIX_MONTHS}; SameSite=Lax${secure}`;
  if (before === 'yes' && answer === 'no') {
    window.location.reload(); // the only way to stop Google's code once it runs
  } else {
    window.dispatchEvent(new Event(CHANGED));
  }
}
