/**
 * A simple brake: so many times within so long, for each key. It lives in the
 * memory of one server, which is enough to stop a script from filling the
 * database with guests; it is no accounting.
 */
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
