import { getAdsenseClient } from '../../lib/network-ad';

export const dynamic = 'force-dynamic'; // the account is a setting, read when the server runs

/** Says who may sell ads here, so nobody else can sell fake ones in our name. */
export function GET() {
  const client = getAdsenseClient();
  return client
    ? new Response(`google.com, ${client.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`)
    : new Response('Not found', { status: 404 });
}
