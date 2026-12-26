import { z } from 'zod';
import type { Currency } from './constants';

/** An amount as stored: US dollars in cents, riel as whole riel. */
export const amountSchema = z
  .int('Enter a whole number')
  .positive('Enter an amount above 0')
  .max(2_147_483_647, 'Enter a smaller amount'); // the largest value the column holds

/**
 * Turns typed text into a stored amount: US dollars in cents, riel as whole riel. Works on the
 * text itself, because decimals such as 0.29 aren't exact as numbers. Null if it isn't an amount.
 */
export function parseMoney(text: string, currency: Currency): number | null {
  const plain = text.trim().replace(/,(?=\d{3}(\D|$))/g, '');
  const match = (currency === 'USD' ? /^(\d+)(?:\.(\d{1,2}))?$/ : /^(\d+)$/).exec(plain);
  if (!match) {
    return null;
  }
  return Number(currency === 'USD' ? match[1] + (match[2] ?? '').padEnd(2, '0') : match[1]);
}

/** 1250 USD becomes "$12.50", and 50000 KHR becomes "50,000 ៛". */
export function formatMoney(amount: number, currency: Currency): string {
  if (currency === 'KHR') {
    return `${amount.toLocaleString('en-US')} ៛`;
  }
  const dollars = Math.floor(amount / 100).toLocaleString('en-US');
  return `$${dollars}.${String(amount % 100).padStart(2, '0')}`;
}

/** A stored amount as someone would type it, for a form: 1250 USD becomes "12.50". */
export const toMoneyText = (amount: number, currency: Currency) =>
  currency === 'KHR' ? String(amount) : (amount / 100).toFixed(2);
