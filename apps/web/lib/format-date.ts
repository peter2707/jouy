import type { Language } from '@jouy/shared';

const LOCALES: Record<Language, string> = { km: 'km-KH', en: 'en-GB', zh: 'zh-CN' };
const timeZone = 'Asia/Phnom_Penh';

/** Formats a date or timestamp as the day it is in Cambodia. */
export const formatDate = (value: string, language: Language) =>
  new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'long', timeZone }).format(
    new Date(value),
  );

export const formatDateTime = (value: string, language: Language) =>
  new Intl.DateTimeFormat(LOCALES[language], {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value));
