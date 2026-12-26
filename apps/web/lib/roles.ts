import type { UserRole } from '@jouy/shared';
import type { Text } from './i18n/translate';

export const ROLES: { value: UserRole; label: Text }[] = [
  { value: 'poster', label: 'I need help with tasks' },
  { value: 'worker', label: 'I want to do tasks' },
  { value: 'both', label: 'Both' },
];
