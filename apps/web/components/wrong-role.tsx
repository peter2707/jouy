'use client';

import Link from 'next/link';
import type { Text } from '../lib/i18n/translate';
import { useText } from './choices-provider';

/** Says why something isn't for this person, and where to change that. The API refuses it too. */
export function WrongRole({ why }: { why: Text }) {
  const { t } = useText();
  return (
    <>
      <p>{t(why)}</p>
      <Link href="/account" className="button">
        {t('Your account')}
      </Link>
    </>
  );
}
