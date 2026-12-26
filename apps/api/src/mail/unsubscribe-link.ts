import { createHmac, timingSafeEqual } from 'node:crypto';

const siteUrl = () => (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const taskUrl = (taskId: string, part = '') => `${siteUrl()}/tasks/${taskId}${part}`;

/** Works without signing in. The signature stops anyone from unsubscribing other people. */
export const unsubscribeUrl = (userId: string) =>
  `${siteUrl()}/unsubscribe?${new URLSearchParams({ person: userId, signature: sign(userId) })}`;

export function isSigned(userId: string, signature: string): boolean {
  const expected = Buffer.from(sign(userId));
  const given = Buffer.from(signature);
  // Takes the same time however much is right, so it can't be guessed letter by letter.
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function sign(userId: string): string {
  const secret = process.env.EMAIL_SECRET;
  if (!secret) {
    throw new Error('Set EMAIL_SECRET to send emails');
  }
  return createHmac('sha256', secret).update(`unsubscribe:${userId}`).digest('base64url');
}
