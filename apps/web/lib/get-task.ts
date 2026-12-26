import type { TaskDetail } from '@jouy/shared';
import { headers } from 'next/headers';
import { cache } from 'react';
import { apiUrl } from './auth-config';

/** Server only. Null if there is no such task. cache() shares one API call within a request. */
export const getTask = cache(async (id: string): Promise<TaskDetail | null> => {
  const url = `${process.env.API_URL ?? apiUrl}/tasks/${encodeURIComponent(id)}`;
  // So the API's limits count this visitor, and not our own server for everyone.
  const forwardedFor = (await headers()).get('x-forwarded-for');
  const response = await fetch(url, {
    cache: 'no-store',
    headers: forwardedFor ? { 'x-forwarded-for': forwardedFor } : {},
  });
  if (response.status === 404 || response.status === 400) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GET /tasks/:id returned ${response.status}`);
  }
  return (await response.json()) as TaskDetail;
});
