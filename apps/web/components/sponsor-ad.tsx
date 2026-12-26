'use client';

import Link from 'next/link';
import type { Sponsor } from '../lib/sponsor';
import { useText } from './choices-provider';

/** A plain link from a local business, or an invitation while there is none. */
export function SponsorAd({ sponsor }: { sponsor: Sponsor | null }) {
  const { t } = useText();
  if (!sponsor) {
    return (
      <Link href="/sponsors">
        <ShopIcon />
        <span>
          <strong>{t('Your business could be here')}</strong>
          <span>{t('Support Jouy and be seen by people nearby')}</span>
        </span>
      </Link>
    );
  }
  return (
    <a href={sponsor.url} target="_blank" rel="sponsored noopener noreferrer">
      {sponsor.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- small, and its file is only on the server
        <img src={sponsor.image} alt="" width={64} height={64} loading="lazy" />
      ) : (
        <ShopIcon />
      )}
      <span>
        <strong>{sponsor.name}</strong>
        <span>{sponsor.text}</span>
      </span>
    </a>
  );
}

function ShopIcon() {
  return (
    <svg viewBox="0 0 64 64" width={64} height={64} aria-hidden="true">
      <rect width="64" height="64" rx="12" fill="var(--green-soft)" />
      <g fill="none" stroke="var(--green)" strokeWidth="3" strokeLinejoin="round">
        <path d="M17 30v18h30V30M14 24l4-9h28l4 9a6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0Z" />
        <path d="M27 48V37h10v11" />
      </g>
    </svg>
  );
}
