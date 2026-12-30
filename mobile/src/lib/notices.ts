/**
 * Reminders, planned on the phone itself: the league's hours and the end of
 * every job are known, so no push server is needed. The plan is made anew each
 * time the league arrives; nothing old is left behind.
 */
import { Platform } from 'react-native';
import { FACILITY_LABEL, PART_LABEL, teamInfo, trackOf } from '@pitwall/shared';
import type { Job, LeagueView } from '@pitwall/shared';
import { useSession } from '@/store/session';

type Module = typeof import('expo-notifications');
let mod: Module | null | undefined;
function load(): Module | null {
  if (mod !== undefined) return mod;
  if (Platform.OS === 'web') return (mod = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a binary built without it must still start
    mod = require('expo-notifications') as Module;
    mod.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
  } catch {
    mod = null;
  }
  return mod;
}

/** Asked once, after the first job has been started: then the player knows what it is good for. */
export async function askForNotices(): Promise<boolean> {
  const m = load();
  if (!m) return false;
  const now = await m.getPermissionsAsync();
  if (now.granted) return true;
  return now.canAskAgain ? (await m.requestPermissionsAsync()).granted : false;
}

const words = (j: Job): string =>
  j.kind === 'part' ? `${PART_LABEL[j.part!]} hazır, gel tak.` : j.kind === 'build' ? `${FACILITY_LABEL[j.facility!]} inşaatı bitti.` : j.kind === 'spy' ? 'Adamımız döndü. Anlatacakları var.' : j.kind === 'crew' ? 'Pit ekibi çalışmayı bitirdi.' : j.kind === 'test' ? 'Gizli test bitti, araba döndü.' : j.kind === 'practice' ? 'Araçlar pistten döndü, veriler hazır.' : j.kind === 'engine' ? 'Yeni motor takıldı.' : j.kind === 'paint' ? 'Boya kurudu, araban hazır.' : 'Antrenman bitti.';

let last = '';
export async function planNotices(v: LeagueView): Promise<void> {
  const m = load();
  const { settings, drift } = useSession.getState();
  if (!m) return;
  const list: { at: number; title: string; body: string }[] = [];
  const team = teamInfo(v.me.key).short;
  const r = v.rounds[v.round - 1];
  if (settings.notify && v.phase === 'racing') {
    // Jobs that end close together are one message.
    const ends = v.me.jobs.filter((j) => j.kind !== 'repair').sort((a, b) => a.endsAt - b.endsAt);
    for (const j of ends) if (!list.some((x) => Math.abs(x.at - j.endsAt) < 45 * 60_000)) list.push({ at: j.endsAt, title: `${team} garajı`, body: words(j) });
    const { country } = trackOf(r.track);
    if (v.step === 0 && !v.me.plan.own) list.push({ at: r.qualiAt - 45 * 60_000, title: 'Plan hâlâ boş', body: `${country} sıralaması 45 dakika sonra. Selin seni bekliyor.` });
    if (v.step <= 1) list.push({ at: r.raceAt - 5 * 60_000, title: `${country} Yarışı başlıyor`, body: 'Beş dakika sonra ışıklar sönüyor.' });
    if (v.step <= 2) list.push({ at: r.endAt + 60_000, title: 'Bülten hazır', body: `${country} bitti. ${team} ne yaptı?` });
  }
  const key = JSON.stringify([v.id, list]);
  if (key === last) return;
  last = key;
  try {
    if (!(await m.getPermissionsAsync()).granted) return;
    const old = await m.getAllScheduledNotificationsAsync();
    await Promise.all(old.filter((n) => n.content.data?.league === v.id).map((n) => m.cancelScheduledNotificationAsync(n.identifier)));
    for (const x of list) {
      const at = x.at - drift;
      if (at < Date.now() + 60_000) continue;
      await m.scheduleNotificationAsync({ content: { title: x.title, body: x.body, data: { league: v.id } }, trigger: { type: m.SchedulableTriggerInputTypes.DATE, date: new Date(at) } });
    }
  } catch {
    // Reminders are a courtesy; the game goes on without them.
  }
}
