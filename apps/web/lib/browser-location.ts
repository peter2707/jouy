export interface BrowserLocation {
  latitude: number;
  longitude: number;
  /** How far off it may be, in metres. A computer without GPS can be kilometres off. */
  accuracy: number;
}

/**
 * Asks the browser where the person is. The browser asks them for permission first. "Precise" uses
 * a phone's GPS, which is slower.
 */
export function getBrowserLocation({ precise = false } = {}): Promise<BrowserLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This browser has no location support'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude, accuracy } }) => resolve({ latitude, longitude, accuracy }),
      reject,
      { enableHighAccuracy: precise, timeout: precise ? 20_000 : 10_000 },
    );
  });
}
