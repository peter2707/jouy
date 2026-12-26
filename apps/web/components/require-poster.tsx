'use client';

import type { ReactNode } from 'react';
import { useAuth } from './auth-provider';
import { WrongRole } from './wrong-role';

/** For pages about posting tasks. Use inside RequireAccount. */
export function RequirePoster({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  return profile?.role === 'worker' ? (
    <WrongRole why="This page is for people who need help. To post tasks too, change how you use Jouy." />
  ) : (
    children
  );
}
