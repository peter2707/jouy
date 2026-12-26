'use client';

import type { Updates } from '@jouy/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './auth-provider';
import { useText } from './choices-provider';

const REFRESH_MS = 30_000;
const NOTHING: Updates = { tasks: 0, jobs: 0 };

interface UpdatesContextValue {
  updates: Updates;
  /** Says how far this person has read on a task. Null means there was nothing to read yet. */
  markSeen: (taskId: string, at: string | null) => Promise<void>;
}

const UpdatesContext = createContext<UpdatesContextValue>({
  updates: NOTHING,
  markSeen: () => Promise.resolve(),
});

export const useUpdates = () => useContext(UpdatesContext);

/** Checks for news on every page change, and every 30 seconds while the page is on screen. */
export function UpdatesProvider({ children }: { children: ReactNode }) {
  const { status, callApi } = useAuth();
  const pathname = usePathname();
  const [updates, setUpdates] = useState(NOTHING);

  const load = useCallback(async () => {
    try {
      const response = await callApi('/me/updates');
      if (response.ok) {
        setUpdates((await response.json()) as Updates);
      }
    } catch (error) {
      console.error(error); // the next check may work, and nothing on the page depends on it
    }
  }, [callApi]);

  useEffect(() => {
    if (status !== 'ready') {
      return;
    }
    const check = () => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    };
    const first = setTimeout(check, 0);
    const timer = setInterval(check, REFRESH_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [status, load, pathname]);

  const markSeen = useCallback(
    async (taskId: string, at: string | null) => {
      try {
        await callApi(`/tasks/${taskId}/seen`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ at }),
        });
      } catch (error) {
        console.error(error);
      }
      await load();
    },
    [callApi, load],
  );

  const value = useMemo(
    () => ({ updates: status === 'ready' ? updates : NOTHING, markSeen }),
    [status, updates, markSeen],
  );
  return <UpdatesContext.Provider value={value}>{children}</UpdatesContext.Provider>;
}

/** Under the header on every page, when something is waiting. */
export function UpdatesBar() {
  const { updates } = useUpdates();
  const { t } = useText();
  return (
    <div role="status" className="updates-bar">
      {updates.jobs > 0 && (
        <Link href="/my-jobs">
          <span>{t('News on your jobs')}</span> <Count value={updates.jobs} />
        </Link>
      )}
      {updates.tasks > 0 && (
        <Link href="/my-tasks">
          <span>{t('News on your tasks')}</span> <Count value={updates.tasks} />
        </Link>
      )}
    </div>
  );
}

/** A number in a red circle. Shows nothing for zero. */
export function Count({ value }: { value: number }) {
  return value > 0 ? <span className="count">{value}</span> : null;
}
