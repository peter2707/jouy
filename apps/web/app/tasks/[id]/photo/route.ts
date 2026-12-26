import { getTask } from '../../../../lib/get-task';

/**
 * The picture that Telegram and others show with a shared link. Photo links expire after an hour, so
 * the preview points here, and this sends them on to a fresh one.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const task = await getTask((await params).id);
  const headers = { Location: task?.photos[0]?.smallUrl ?? '/og.png', 'Cache-Control': 'no-store' };
  return new Response(null, { status: 302, headers });
}
