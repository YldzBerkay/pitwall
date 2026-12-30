import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { span } from '@pitwall/shared';
import { serverNow } from '@/store/session';

/** The server's time, renewed every `ms`; rests while the app is away. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      setNow(serverNow());
      timer ??= setInterval(() => setNow(serverNow()), ms);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, [ms]);
  return now;
}
const two = (n: number): string => String(n).padStart(2, '0');
/** "2:41" hours and minutes above an hour, "41:07" minutes and seconds below. */
export function clock(left: number): string {
  const s = Math.max(0, Math.ceil(left / 1000));
  const h = Math.floor(s / 3600);
  return h > 0 ? `${h}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}
export { span };
/** For the pit board: "1 sa 40 dk", and seconds only in the last hour. */
export function long(left: number): string {
  const s = Math.max(0, Math.ceil(left / 1000));
  const h = Math.floor(s / 3600);
  if (h >= 24) return `${Math.floor(h / 24)} gün ${h % 24} sa`;
  return h > 0 ? `${h} sa ${two(Math.floor((s % 3600) / 60))} dk` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}
export const hhmm = (at: number): string => {
  const d = new Date(at);
  return `${two(d.getHours())}.${two(d.getMinutes())}`;
};
/** "bu akşam 21.00", "yarın 21.00", or how far away it is. */
export function when(at: number, now = serverNow()): string {
  const [a, b] = [new Date(at), new Date(now)];
  const days = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()) / 86_400_000);
  if (at < now) return 'şu an';
  if (days === 0) return `${a.getHours() >= 17 ? 'bu akşam' : 'bugün'} ${hhmm(at)}`;
  return days === 1 ? `yarın ${hhmm(at)}` : `${span(at - now)} sonra`;
}
