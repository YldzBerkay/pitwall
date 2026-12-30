/** Talks to the server. One shape for every answer, so a screen has one thing to check. */
import { Platform } from 'react-native';
import Constants from 'expo-constants';

export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; error: string; text: string };

const TIMEOUT_MS = 12_000;
/** A question can be asked twice: the first try gives up early, because a phone that has just changed networks waits for a road that is gone. */
const QUICK_MS = 4_500;

/** Where the server is: `EXPO_PUBLIC_API` in a real build, otherwise the machine that runs Metro. */
export const API: string = (() => {
  const set = process.env.EXPO_PUBLIC_API;
  if (set) return set.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (Platform.OS === 'web' && typeof location !== 'undefined') return `${location.protocol}//${location.hostname}:8787`;
  return `http://${host ?? 'localhost'}:8787`;
})();

const PLAIN: Record<string, string> = {
  network: 'Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.',
  timeout: 'Sunucu geç cevap veriyor. Birazdan yeniden dene.',
  unauthorized: 'Oturumun kapanmış. Yeniden giriş yap.',
  internal_error: 'Bir şeyler ters gitti. Birazdan yeniden dene.',
  email_taken: 'Bu e-posta ile bir hesap var. Giriş yapmayı dene.',
  invalid_credentials: 'E-posta ya da şifre yanlış.',
  invalid_email: 'E-posta adresi eksik görünüyor.',
  password_too_short: 'Şifre en az 8 karakter olmalı.',
  nickname_blocked: 'Bu ad kullanılamıyor. Başka bir ad dene.',
  nickname_too_short: 'Ad en az 3 harf olmalı.',
  nickname_too_long: 'Ad en çok 16 harf olabilir.',
  nickname_invalid_chars: 'Adda yalnız harf, rakam ve tek boşluk olabilir.',
};

let token: string | null = null;
let onLost: () => void = () => undefined;
export const useToken = (t: string | null): void => { token = t; };
export const whenSignedOut = (fn: () => void): void => { onLost = fn; };

export async function call<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown): Promise<Answer<T>> {
  if (method !== 'GET') return once<T>(method, path, body, TIMEOUT_MS);
  const first = await once<T>(method, path, body, QUICK_MS);
  return first.ok || first.status ? first : once<T>(method, path, body, TIMEOUT_MS);
}
async function once<T>(method: string, path: string, body: unknown, ms: number): Promise<Answer<T>> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  const sent = token;
  try {
    const res = await fetch(API + path, {
      method, signal: stop.signal, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(sent ? { authorization: `Bearer ${sent}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.ok) return { ok: true, data: data as T };
    const error = typeof data.error === 'string' ? data.error : 'internal_error';
    if (res.status === 401 && sent && sent === token) onLost();
    return { ok: false, status: res.status, error, text: typeof data.text === 'string' ? data.text : PLAIN[error] ?? PLAIN.internal_error };
  } catch (e) {
    const error = e instanceof Error && e.name === 'AbortError' ? 'timeout' : 'network';
    return { ok: false, status: 0, error, text: PLAIN[error] };
  } finally {
    clearTimeout(timer);
  }
}
export const get = <T>(path: string) => call<T>('GET', path);
export const post = <T>(path: string, body: unknown = {}) => call<T>('POST', path, body);
