'use client';

import { useEffect, useRef } from 'react';
import type { NetworkAd } from '../lib/network-ad';

type AdQueue = object[] & { requestNonPersonalizedAds?: number };

/** Loads Google's code, so use it only after someone said yes. */
export function GoogleAd({ client, slot, onFail }: NetworkAd & { onFail: () => void }) {
  const place = useRef<HTMLModElement>(null);

  useEffect(() => {
    if (!place.current || place.current.dataset.asked) {
      return; // one request for each place
    }
    place.current.dataset.asked = 'true';
    const page = window as Window & { adsbygoogle?: AdQueue };
    const queue: AdQueue = (page.adsbygoogle ??= []);
    // Ads that fit the page, not what Google knows about the person.
    queue.requestNonPersonalizedAds = 1;
    queue.push({});
    if (!document.getElementById('google-ads')) {
      const script = document.createElement('script');
      script.id = 'google-ads';
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      script.onerror = () => {
        script.remove();
        onFail();
      };
      document.head.append(script);
    }
  }, [client, onFail]);

  return <ins ref={place} className="adsbygoogle" data-ad-client={client} data-ad-slot={slot} />;
}
