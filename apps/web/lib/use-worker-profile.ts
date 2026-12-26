import type { WorkerProfile } from '@jouy/shared';
import { useEffect, useState } from 'react';
import { useAuth } from '../components/auth-provider';

/** Your own worker profile. Null if you have none, undefined until we know. */
export function useWorkerProfile(): { profile?: WorkerProfile | null; failed: boolean } {
  const { status, callApi } = useAuth();
  const [profile, setProfile] = useState<WorkerProfile | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (status !== 'ready') {
      return;
    }
    let current = true;
    const load = async () => {
      const response = await callApi('/me/worker-profile');
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`GET /me/worker-profile returned ${response.status}`);
      }
      return (await response.json()) as WorkerProfile;
    };
    load().then(
      (result) => current && setProfile(result),
      (error: unknown) => {
        console.error(error);
        if (current) {
          setFailed(true);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [status, callApi]);

  // Someone who signs out has no profile to show.
  return status === 'ready' ? { profile, failed } : { failed: false };
}
