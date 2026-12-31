/**
 * Rewarded ads. The server opens the view and gives the reward; the phone only shows the film in between.
 *
 * A film is loaded while the player is still reading the button (`prepareAds`), because on a slow line the first one takes
 * longer than anybody waits. The number of the view is fixed when a film is asked for, so the phone makes it up and tells
 * the server when the film is about to start. Ads are never personalised: no tracking, so no tracking question either.
 * Google's own test film runs until real ids are set.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { post } from '@/api/client';
import { useSession } from '@/store/session';
import { sfx } from './sfx';

type Ads = typeof import('react-native-google-mobile-ads');
type Film = ReturnType<Ads['RewardedAd']['createForAdRequest']>;
let mod: Ads | null | undefined;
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
/** A loaded film is good for an hour at the network; we let go of it a little earlier. */
const FRESH_MS = 55 * 60_000;
/** How long a player who has tapped waits for a film. */
const WAIT_MS = 30_000;
/** A step of the network's start that hangs must not hold everything up. */
const STEP_MS = 8000;
/** After a film that did not come: the next tries of the same screen. */
const AGAIN_MS = [15_000, 45_000, 120_000];

const pause = (ms: number) => new Promise<void>((x) => { setTimeout(x, ms); });
const within = <T,>(work: Promise<T>, ms: number): Promise<T | 'late'> => Promise.race([work, pause(ms).then(() => 'late' as const)]);
/** The network's short word for what went wrong ("no-fill"), never its whole message. */
const word = (e: unknown): string => {
  const info = (e as { userInfo?: { code?: unknown; message?: unknown } } | null)?.userInfo;
  // An app the network has not approved yet answers "no-fill" as well; only its message tells the two apart.
  if (typeof info?.message === 'string' && /not approved/i.test(info.message)) return 'not-approved';
  return String(info?.code ?? (e as { code?: unknown } | null)?.code ?? 'unknown').slice(0, 40);
};
const makeId = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

// ── the start: consent where the law asks for it, then the network ──

let begun = false;
let starting: Promise<string | null> | null = null;
/** Null when ads may be asked for, otherwise why not. `ask`: a player is waiting, so Google's consent form (Europe only) may come up. */
async function begin(m: Ads, ask: boolean): Promise<string | null> {
  if (begun) return null;
  if (starting) {
    const was = await starting;
    if (!was || !ask) return was;
  }
  starting = (async () => {
    try {
      // Google's test films need no consent, and the sample app they belong to would bring up a tracking question of its own.
      let free = !UNIT;
      if (!free) {
        try {
          if ((await within(m.AdsConsent.requestInfoUpdate(), STEP_MS)) === 'late') return 'start consent-late';
        } catch (e) {
          // "No form for this app" means Google can ask nobody; every other failure is tried again at the next tap.
          const text = String((e as { userInfo?: { message?: unknown } } | null)?.userInfo?.message ?? '');
          if (!/misconfiguration|account configuration|no form/i.test(text)) return `start consent-${word(e)}`;
          free = true;
        }
      }
      if (!free && !(await m.AdsConsent.getConsentInfo()).canRequestAds) {
        if (!ask) return 'start consent-needed';
        await m.AdsConsent.loadAndShowConsentFormIfRequired();
        if (!(await m.AdsConsent.getConsentInfo()).canRequestAds) return 'start consent-refused';
      }
      await m.default().setRequestConfiguration({ maxAdContentRating: m.MaxAdContentRating.PG });
      // Google: ads may be asked for even when a part of the start has not answered yet.
      await within(m.default().initialize(), STEP_MS);
      begun = true;
      return null;
    } catch (e) {
      return `start ${word(e)}`;
    }
  })();
  const why = await starting;
  starting = null;
  return why;
}

// ── one film in the hand ──

interface Held { id: string; user: string; film: Film; state: 'loading' | 'ready' | 'dead'; at: number; why: string; done: Promise<void> }
let held: Held | null = null;
let tries = 0;
let later: ReturnType<typeof setTimeout> | null = null;

function ask(m: Ads, user: string): Held {
  const id = makeId();
  const film = m.RewardedAd.createForAdRequest(UNIT ?? m.TestIds.REWARDED, { requestNonPersonalizedAdsOnly: true, serverSideVerificationOptions: { userId: user, customData: id } });
  const h: Held = { id, user, film, state: 'loading', at: Date.now(), why: '', done: Promise.resolve() };
  h.done = new Promise((resolve) => {
    const off = [
      film.addAdEventListener(m.RewardedAdEventType.LOADED, () => { h.state = 'ready'; h.at = Date.now(); tries = 0; end(); }),
      film.addAdEventListener(m.AdEventType.ERROR, (e) => { h.state = 'dead'; h.why = `load ${word(e)}`; end(); }),
    ];
    function end() { off.forEach((f) => f()); resolve(); }
  });
  film.load();
  return h;
}
const good = (h: Held | null, user: string): h is Held => !!h && h.user === user && h.state !== 'dead' && Date.now() - h.at < FRESH_MS;

/** Called by every screen with an ad button when it opens. Quiet: nothing is shown and nothing is said. */
export async function prepareAds(user: string | undefined): Promise<void> {
  const m = load();
  if (!m || !user || good(held, user)) return;
  if (later) { clearTimeout(later); later = null; }
  if (await begin(m, false)) return;
  if (good(held, user)) return;
  const h = (held = ask(m, user));
  await h.done;
  if (h.state === 'dead' && held === h && tries < AGAIN_MS.length) later = setTimeout(() => { later = null; void prepareAds(user); }, AGAIN_MS[tries++]);
}
/** Only the network's start, without a film: from the garage, so that the first film comes quickly later. */
export function warmAds(): void {
  const m = load();
  if (m) void begin(m, false);
}

/** Plays the film. True when it was watched to the reward. */
function play(m: Ads, h: Held): Promise<boolean | string> {
  return new Promise((resolve) => {
    let earned = false;
    const off = [
      h.film.addAdEventListener(m.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }),
      h.film.addAdEventListener(m.AdEventType.CLOSED, () => end(earned)),
      h.film.addAdEventListener(m.AdEventType.ERROR, (e) => end(`show ${word(e)}`)),
    ];
    function end(v: boolean | string) { off.forEach((f) => f()); resolve(v); }
    h.film.show().catch((e: unknown) => end(`show ${word(e)}`));
  });
}

export type AdResult = { ok: true } | { ok: false; text: string };
export type Place = { placement: 'skip'; league: string; job: string } | { placement: 'race'; league: string } | { placement: 'jeton' } | { placement: 'league' };

/** The tap that is waiting for its film. One at a time, whatever button it came from. */
let tap: { over: boolean } | null = null;
/** The player has left the screen: a film that comes later must not jump at them. */
export function dropAd(): void { if (tap) tap.over = true; }

const NONE = 'Şu an reklam gelmedi. Hakkın duruyor, biraz sonra yeniden dene.';

export async function watchAd(place: Place, user: string): Promise<AdResult> {
  if (tap) return { ok: false, text: '' };
  const me = (tap = { over: false });
  try {
    const m = load();
    let id = makeId();
    if (m) {
      const failed = (why: string): AdResult => {
        void post('/ads/fail', { placement: place.placement, fault: why });
        return { ok: false, text: why.includes('consent') ? 'Reklam izni verilmedi. Hakkın duruyor.' : NONE };
      };
      const why = await begin(m, true);
      if (why) return failed(why);
      const until = Date.now() + WAIT_MS;
      let h: Held | null = good(held, user) ? held : (held = ask(m, user));
      while (h.state === 'loading' && Date.now() < until && !me.over) await Promise.race([h.done, pause(400)]);
      if (me.over) return { ok: false, text: '' };
      if (h.state !== 'ready') return failed(h.state === 'dead' ? h.why : 'load late');
      const open = await post<{ id: string }>('/ads/start', { ...place, id: h.id });
      if (!open.ok) return { ok: false, text: open.text };
      if (me.over) return { ok: false, text: '' };
      id = open.data.id;
      held = null;
      sfx.hush(true);
      const seen = await play(m, h);
      sfx.hush(false);
      h = null;
      void prepareAds(user);
      if (typeof seen === 'string') return failed(seen);
      if (!seen) return { ok: false, text: 'Reklamı sonuna kadar izlemedin. Hakkın duruyor.' };
    } else {
      if (!__DEV__) return { ok: false, text: 'Reklamlar yalnız telefonda izlenebiliyor.' };
      const open = await post<{ id: string }>('/ads/start', { ...place, id });
      if (!open.ok) return { ok: false, text: open.text };
    }
    // The network tells the server by itself; it may take a moment.
    for (let i = 0; i < 8; i++) {
      const r = await post<{ done: boolean }>('/ads/claim', { id });
      if (r.ok && r.data.done) return { ok: true };
      await pause(700 + i * 400);
    }
    return { ok: false, text: 'Ödül birkaç dakika içinde hesabına geçer.' };
  } finally {
    if (tap === me) tap = null;
  }
}

/** Whether the law of the player's country gives them a page to change their answer about ads. */
export async function adChoices(): Promise<boolean> {
  const m = load();
  if (!m || !UNIT) return false;
  try {
    if ((await within(m.AdsConsent.requestInfoUpdate(), STEP_MS)) === 'late') return false;
    return (await m.AdsConsent.getConsentInfo()).privacyOptionsRequirementStatus === m.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    return false;
  }
}
export async function openAdChoices(): Promise<void> {
  await load()?.AdsConsent.showPrivacyOptionsForm().catch(() => undefined);
}

/** For a screen with an ad button: loads the film while the button is being read, and lets go of a waiting tap when the screen goes. */
export function useAdReady(offered: boolean): void {
  const user = useSession((s) => s.home?.profile.id);
  useEffect(() => {
    if (!offered) return;
    void prepareAds(user);
    return dropAd;
  }, [offered, user]);
}
