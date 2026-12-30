/**
 * Rewarded ads. The server opens the view and gives the reward; the phone only
 * shows the film in between. Google's own test unit runs until real ids are set.
 */
import { Platform } from 'react-native';
import { post } from '@/api/client';

type Ads = typeof import('react-native-google-mobile-ads');
let mod: Ads | null | undefined;
let started = false;
function load(): Ads | null {
  if (mod !== undefined) return mod;
  if (Platform.OS === 'web') return (mod = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a binary built without it must still start
    mod = require('react-native-google-mobile-ads') as Ads;
  } catch {
    mod = null;
  }
  return mod;
}

const UNIT = Platform.select({ ios: process.env.EXPO_PUBLIC_AD_IOS, android: process.env.EXPO_PUBLIC_AD_ANDROID });

/** Loads and shows one film. True when it was watched to the reward. */
function film(m: Ads, viewId: string, userId: string): Promise<boolean> {
  return new Promise((resolve) => {
    let earned = false;
    let over = false;
    const ad = m.RewardedAd.createForAdRequest(UNIT ?? m.TestIds.REWARDED, { requestNonPersonalizedAdsOnly: true, serverSideVerificationOptions: { userId, customData: viewId } });
    const off: (() => void)[] = [];
    const end = (v: boolean) => {
      if (over) return;
      over = true;
      clearTimeout(slow);
      off.forEach((f) => f());
      resolve(v);
    };
    // Only the loading may take too long; somebody who is watching is never cut off.
    const slow = setTimeout(() => end(false), 20_000);
    off.push(
      ad.addAdEventListener(m.RewardedAdEventType.LOADED, () => {
        clearTimeout(slow);
        ad.show().catch(() => end(false));
      }),
      ad.addAdEventListener(m.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }),
      ad.addAdEventListener(m.AdEventType.CLOSED, () => end(earned)),
      ad.addAdEventListener(m.AdEventType.ERROR, () => end(false)),
    );
    ad.load();
  });
}

export type AdResult = { ok: true } | { ok: false; text: string };
export type Place = { placement: 'skip'; league: string; job: string } | { placement: 'race'; league: string } | { placement: 'jeton' } | { placement: 'league' };

export async function watchAd(place: Place, userId: string): Promise<AdResult> {
  const open = await post<{ id: string }>('/ads/start', place);
  if (!open.ok) return { ok: false, text: open.text };
  const m = load();
  if (m) {
    if (!started) {
      started = true;
      await m.default().initialize().catch(() => undefined);
    }
    if (!(await film(m, open.data.id, userId))) return { ok: false, text: 'Reklam açılamadı ya da yarıda kaldı. Hakkın duruyor.' };
  } else if (!__DEV__) return { ok: false, text: 'Reklamlar yalnız telefonda izlenebiliyor.' };
  // The network tells the server by itself; it may take a moment.
  for (let i = 0; i < 8; i++) {
    const r = await post<{ done: boolean }>('/ads/claim', { id: open.data.id });
    if (r.ok && r.data.done) return { ok: true };
    await new Promise((x) => { setTimeout(x, 700 + i * 400); });
  }
  return { ok: false, text: 'Ödül yolda. Birkaç dakika içinde hesabına geçer.' };
}
