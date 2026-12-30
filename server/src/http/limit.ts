/**
 * A simple brake: so many times within so long, for each key. It lives in the
 * memory of one server, which is enough to stop a script from filling the
 * database with guests; it is no accounting.
 */
import { createHmac, randomBytes } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

/** Made anew at every start and never written down: without it the marks below mean nothing. */
const salt = randomBytes(32);
/**
 * PRIVACY CONTRACT: the second and last use of a client address. It becomes a
 * short keyed mark at once, the mark lives in memory for the time of the
 * brake, and neither is stored, logged or returned. The nearest proxy's entry
 * is taken: the entries before it are whatever the caller has written there.
 */
export function markOf(req: Pick<IncomingMessage, 'headers' | 'socket'>): string {
  const list = String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  return createHmac('sha256', salt).update(list.at(-1) ?? req.socket.remoteAddress ?? '').digest('base64url').slice(0, 16);
}

export function limiter(times: number, windowMs: number): (key: string, now?: number) => boolean {
  const seen = new Map<string, number[]>();
  return (key, now = Date.now()) => {
    const list = (seen.get(key) ?? []).filter((at) => now - at < windowMs);
    const ok = list.length < times;
    if (ok) list.push(now);
    seen.set(key, list);
    if (seen.size > 20_000) for (const [k, v] of seen) if (!v.some((at) => now - at < windowMs)) seen.delete(k);
    return ok;
  };
}
