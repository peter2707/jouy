import type { MetadataRoute } from 'next';

/** Lets people add Jouy to their phone's home screen, where it opens like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Jouy',
    short_name: 'Jouy',
    description: 'រកអ្នកជួយធ្វើការងាររបស់អ្នក',
    lang: 'km',
    start_url: '/',
    display: 'standalone',
    background_color: '#f3f6f4',
    theme_color: '#0b6b4b',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
