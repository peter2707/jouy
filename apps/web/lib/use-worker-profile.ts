import type { WorkerProfile } from '@jouy/shared';
import { useEffect, useState } from 'react';
import { useAuth } from '../components/auth-provider';

/** Your own worker profile. Null if you have none, undefined until we know. */
export function useWorkerProfile(): { profile?: WorkerProfile | null; failed: boolean } {
  const { status, profile: account, callApi } = useAuth();
  const worker = status === 'ready' && account?.role !== 'poster';
  const [profile, setProfile] = useState<WorkerProfile | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!worker) {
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
  }, [worker, callApi]);

  // Nothing to show for someone who signed out, or who only posts tasks.
  return worker ? { profile, failed } : { failed: false };
}
