const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Asia/Phnom_Penh' });

/** Formats a date or timestamp as the day it is in Cambodia. */
export const formatDate = (value: string) => format.format(new Date(value));
