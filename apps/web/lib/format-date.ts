import type { Language } from '@jouy/shared';

const LOCALES: Record<Language, string> = { km: 'km-KH', en: 'en-GB', zh: 'zh-CN' };
const timeZone = 'Asia/Phnom_Penh';

/** Formats a date or timestamp as the day it is in Cambodia. */
export const formatDate = (value: string, language: Language) =>
  new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'long', timeZone }).format(
    new Date(value),
  );

/**
 * Runs in the browser, and some browsers have no Khmer dates and would show English ones. Khmer
 * pages get plain numbers instead, such as 25/12/2026, 18:53.
 */
export const formatDateTime = (value: string, language: Language) =>
  new Intl.DateTimeFormat(language === 'km' ? 'en-GB' : LOCALES[language], {
    dateStyle: language === 'km' ? 'short' : 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value));
