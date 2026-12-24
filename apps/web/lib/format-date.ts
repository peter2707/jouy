const timeZone = 'Asia/Phnom_Penh';
const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone });
const dayAndTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone,
});

/** Formats a date or timestamp as the day it is in Cambodia. */
export const formatDate = (value: string) => day.format(new Date(value));

export const formatDateTime = (value: string) => dayAndTime.format(new Date(value));
