import type { Language } from '@jouy/shared';

export interface NetworkAd {
  client: string;
  slot: string;
}

/** Server only. Our Google AdSense account, from settings, or undefined while there is none. */
export function getAdsenseClient(): string | undefined {
  const client = process.env.ADSENSE_CLIENT;
  return client && /^ca-pub-\d{16}$/.test(client) ? client : undefined;
}

/** Google doesn't allow its ads on pages that are mainly in Khmer. */
export function getNetworkAd(language: Language): NetworkAd | null {
  const client = getAdsenseClient();
  const slot = process.env.ADSENSE_SLOT;
  return client && slot && /^\d+$/.test(slot) && language !== 'km' ? { client, slot } : null;
}
