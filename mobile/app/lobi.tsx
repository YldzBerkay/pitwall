/**
 * The lobby: a walk along the pit lane at night. First the garages you hold,
 * then the teams that want you, each with somebody at the door, and at the end
 * an empty one for a league of your own. Open without an account too; the name
 * is asked for under the contract.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SlidersHorizontal } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CALLS, millions, num, offersOf, seasonGoal, strengthOf, teamInfo } from '@pitwall/shared';
import type { Offer, OpenLeague } from '@pitwall/shared';
import { get } from '@/api/client';
import type { Card, Peek } from '@/api/types';
import { ENGINEER_NAME } from '@/lib/next';
import { PitScene } from '@/scene/pit';
import type { PitGarage } from '@/scene/pit';
import { Contract } from '@/screens/contract';
import { useLeague } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, onNight } from '@/theme';
import { useLayout } from '@/ui/layout';
import { Shade } from '@/ui/shade';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { EVEN, T } from '@/ui/text';
import { span, useNow, when } from '@/ui/time';
import { Field } from './basla';

const WHITE = '#FFFFFF';
const zone = () => -new Date().getTimezoneOffset();

/** One stop on the lane: the garage in the picture, and what is said in front of it. */
interface Stop { garage: PitGarage; label: string; sub: string; /** something here waits for the player */ waits?: boolean; say: string; facts: string; button: string; go: () => void; offer?: Offer }

const nextOf = (c: Card, now: number): string => (c.phase === 'break' ? 'Kış arasındayız, yeni sezon yakında.' : c.step === 2 ? 'Yarış şu an sürüyor.' : `${c.step === 0 ? 'Sıralama' : 'Yarış'} ${span((c.step === 0 ? c.qualiAt : c.raceAt) - now)} sonra.`);
const wordOf = (c: Card): string => {
  if (c.step === 2) return 'Yarış başladı, pit duvarına gel.';
  if (c.parcels > 0) return c.parcels === 1 ? 'Bir iş bitti, açmak için seni bekliyoruz.' : `${c.parcels} iş bitti, açmak için seni bekliyoruz.`;
  if (c.phase === 'break') return 'Pistler sessiz, defterler açık.';
  if (!c.planned && c.step === 0) return 'Yarış planı masada, imzanı bekliyor.';
  return 'Her şey yolunda, garaj sıcak.';
};

/** The lane as a map: one mark per garage, in the team's colour, the one you stand at painted thick. */
function Lane({ stops, at, onGo, width }: { stops: Stop[]; at: number; onGo: (i: number) => void; width: number }) {
  const scroll = useRef<ScrollView>(null);
  const cell = Math.max(74, (width - 32) / Math.max(1, stops.length));
  useEffect(() => { scroll.current?.scrollTo({ x: Math.max(0, cell * (at - 1.4)), animated: true }); }, [at, cell]);
  const mine = stops.filter((s) => s.garage.kind === 'mine').length;
  const wants = stops.findIndex((s) => s.offer);
  const caption = (i: number) => (i === 0 && mine ? (mine > 1 ? 'Takımların' : 'Takımın') : i === wants ? 'Seni istiyorlar' : '');
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ flexGrow: 0, marginHorizontal: -20 }} contentContainerStyle={{ paddingLeft: 20, paddingRight: 12 }}>
      {stops.map((s, i) => {
        const on = i === at;
        const c = s.garage.team ? onNight(s.garage.team, C.lane) : '#8C979C';
        return (
          <Tap key={s.garage.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${s.label}, ${s.sub}`} onPress={() => onGo(i)} style={{ width: cell, height: 74 }}>
            <View style={{ height: 19 }}><T c={C.laneInk3} numberOfLines={1} style={{ position: 'absolute', left: 0, top: 0, width: 130, fontFamily: F.lean, fontSize: 15.5, lineHeight: 18 }}>{caption(i)}</T></View>
            <View style={{ height: 11, justifyContent: 'center', marginRight: 4 }}><View style={{ height: on ? 8 : 3, backgroundColor: c }} /></View>
            <T c={on ? WHITE : C.laneInk3} numberOfLines={1} style={{ fontFamily: F.big, fontSize: 18.5, lineHeight: 23 }}>{s.label}</T>
            <T c={s.waits ? C.wait : on ? WHITE : C.laneInk3} numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 15.5, lineHeight: 18 }}>{s.sub}</T>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

export default function Lobby() {
  const router = useRouter();
  const l = useLayout();
  const now = useNow(30_000);
  const { token, home, current, refresh, open, dropped } = useSession();
  const view = useLeague((s) => s.view);
  const [list, setList] = useState<OpenLeague[] | null>(null);
  const [peeks, setPeeks] = useState<Record<string, Peek>>({});
  const [ask, setAsk] = useState(false);
  const [code, setCode] = useState('');
  const [here, setHere] = useState<string | null>(null);
  const [paper, setPaper] = useState<Offer | null>(null);
  const load = useCallback(() => { void get<{ leagues: OpenLeague[] }>(`/league/open?utcOffset=${zone()}`).then((r) => setList((old) => (r.ok ? r.data.leagues : old ?? []))); }, []);
  useFocusEffect(useCallback(() => {
    load();
    if (useSession.getState().token) void useSession.getState().refresh();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, [load]));
  useEffect(() => { if (token && !home) void refresh(); }, [token, home, refresh]);
  const day = Math.floor((serverNow() + zone() * 60_000) / 86_400_000);
  const mine = useMemo(() => home?.leagues ?? [], [home?.leagues]);
  const free = home ? home.slots - mine.length : 1;
  // The offers hold still while the lobby is open: a league that fills up in the meantime says so when it is signed.
  const [offers, setOffers] = useState<Offer[] | null>(null);
  if (!offers && list && (!token || home)) {
    const [strong, mid, weak] = offersOf(list.filter((x) => !mine.some((q) => q.name === x.name)), day);
    setOffers([mid, weak, strong]);
  }
  useEffect(() => {
    for (const o of offers ?? []) if (o.league && !peeks[o.league.code]) { const k = o.league.code; void get<Peek>(`/league/peek?code=${k}`).then((r) => { if (r.ok) setPeeks((p) => ({ ...p, [k]: r.data })); }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per offer
  }, [offers]);

  const enter = async (id: string) => {
    open(id);
    await useLeague.getState().load(id);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/garaj');
  };
  const known = offers !== null;
  const stops: Stop[] = !known ? [] : [
    ...mine.map((c): Stop => {
      const t = teamInfo(c.team);
      const car = view?.id === c.id ? view.me.car : undefined;
      return {
        garage: { key: c.id, team: c.team, kind: 'mine', sign: t.name, car }, label: t.short, sub: c.parcels > 0 ? `${c.parcels} iş bitti` : `${c.position}. sırada`, waits: c.parcels > 0,
        say: `${ENGINEER_NAME}: \u201C${wordOf(c)}\u201D`, facts: `${c.name} liginde ${c.position}. sıradasın. ${nextOf(c, now)}`, button: 'Garaja gir', go: () => void enter(c.id),
      };
    }),
    ...(free > 0 ? offers ?? [] : []).map((o): Stop => {
      const t = teamInfo(o.team);
      const goal = seasonGoal(t.expected);
      const seat = o.league ? peeks[o.league.code]?.teams.find((x) => x.key === o.team) : undefined;
      return {
        garage: { key: `teklif-${o.team}`, team: o.team, kind: strengthOf(t.expected), sign: t.short }, label: t.short, sub: goal === 1 ? 'hedef şampiyonluk' : `hedef ilk ${goal}`, offer: o,
        say: `\u201C${CALLS[o.team]}\u201D`, facts: `Araba 11 takım içinde ${t.expected === 11 ? 'sonuncu' : `${t.expected}. sırada`}, kasada ${millions(seat?.money ?? t.money)} var. ${o.league ? `İlk yarış ${when(o.league.raceAt, now)}.` : 'Lig yeni açılıyor.'}`, button: 'Sözleşmeye bak', go: () => setPaper(o),
      };
    }),
    ...(home && free > 0 ? [((): Stop => {
      const price = home.prices.league;
      const can = home.profile.jeton >= price;
      return {
        garage: { key: 'bos', team: null, kind: 'empty', sign: 'Senin ligin' }, label: 'Boş', sub: 'lig kur', say: 'Bu garaj boş. Kendi ligini kur, arkadaşlarını çağır.',
        facts: `Yarış saatini sen seçersin. ${num(price)} jeton gerekiyor, sende ${num(home.profile.jeton)} var.`, button: can ? 'Ligi kur' : 'Jeton kazan', go: () => router.push(can ? '/lig-kur' : '/magaza'),
      };
    })()] : []),
    ...(home && free <= 0 && home.slots < home.maxSlots ? [{
      garage: { key: 'kilit', team: null, kind: 'locked' as const, sign: '' }, label: 'Kapalı', sub: `${num(home.prices.slot)} jeton`, say: `Garajların dolu. ${home.slots + 1}. garaj ${num(home.prices.slot)} jeton.`,
      facts: `Bir takım daha yönetebilirsin. Sende ${num(home.profile.jeton)} jeton var.`, button: home.profile.jeton >= home.prices.slot ? 'Garajı aç' : 'Jeton kazan', go: () => router.push('/magaza'),
    }] : []),
  ];
  const start = Math.max(0, stops.findIndex((s) => s.garage.key === current));
  const found = stops.findIndex((s) => s.garage.key === here);
  const at = found >= 0 ? found : start;
  const s = stops[at];
  // The words change every minute, the garages do not: the scene is only told when they do.
  const plan = JSON.stringify(stops.map((x) => x.garage));
  const garages = useMemo(() => JSON.parse(plan) as PitGarage[], [plan]);

  const edge = 20;
  const side = l.wide ? Math.round(Math.min(330, l.width * 0.4)) : 0;
  const width = l.wide ? side + 18 : l.width;
  const top = Math.max(l.top, l.wide ? 10 : 20);
  const link = (label: string, go: () => void, off?: boolean) => <Tap accessibilityLabel={label} disabled={off} onPress={go} style={{ minHeight: 46, paddingHorizontal: 9, justifyContent: 'center', opacity: off ? 0.5 : 1 }}><T c={WHITE} style={{ fontFamily: F.big, fontSize: 18.5, lineHeight: 23 }}>{label}</T></Tap>;
  return (
    <View style={{ flex: 1, backgroundColor: C.lane }}>
      <StatusBar style="light" hidden={l.wide} />
      <PitScene garages={garages} at={at} left={l.wide ? (side + l.left) / l.width : 0} onAt={(i) => stops[i] && setHere(stops[i].garage.key)} />
      {l.wide ? <Shade from="left" size={side + l.left + 90} color={C.lane} stops={[[0, 0.94], [0.66, 0.8], [1, 0]]} /> : <Shade from="bottom" size={Math.min(360, l.height * 0.43)} color="#101416" />}

      <View style={{ position: 'absolute', left: l.left + edge, right: l.right + 8, top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pointerEvents: 'box-none' }}>
        {home ? (
          <Tap accessibilityLabel={`${home.profile.nicknameBase}, ${home.profile.jeton} jeton. Kariyerini aç`} onPress={() => router.push('/kariyer')} style={{ minHeight: 46, justifyContent: 'center', maxWidth: l.wide ? 220 : l.width * 0.4 }}>
            <T c={WHITE} numberOfLines={1} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 24 }}>{home.profile.nicknameBase}</T>
            <T c={C.laneInk2} style={{ fontFamily: F.lean, fontSize: 16.5, lineHeight: 20 }}>{num(home.profile.jeton)} jeton</T>
          </Tap>
        ) : <T c={WHITE} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 26 }}>Pit yolu</T>}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {link('Kodla katıl', () => setAsk(true), free <= 0)}
          {link('Ligler', () => router.push('/ligler'), free <= 0)}
          {home && <Tap accessibilityLabel="Ayarlar" onPress={() => router.push('/ayarlar')} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><SlidersHorizontal size={22} color={WHITE} strokeWidth={2.4} /></Tap>}
        </View>
      </View>

      <View style={{ position: 'absolute', left: l.left + edge, width: width - edge * (l.wide ? 1 : 2), bottom: Math.max(l.bottom - 8, 12), pointerEvents: 'box-none' }}>
        {s ? (
          <>
            <Animated.View key={s.garage.key} entering={FadeIn.duration(260)} style={{ pointerEvents: 'box-none' }}>
              <View style={{ pointerEvents: 'none', minHeight: l.wide ? 0 : 108, justifyContent: 'flex-end' }}>
                {dropped && at === 0 && !mine.length && <T c={C.wait} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 22, marginBottom: 6 }}>Dört gün uğramadın, koltuğuna bot oturdu. Kariyerin duruyor.</T>}
                <T c={WHITE} {...EVEN} accessibilityRole="header" style={{ fontFamily: F.say, fontSize: 26, lineHeight: 29, maxWidth: 340 }}>{s.say}</T>
                <T c={C.laneInk2} {...EVEN} style={{ marginTop: 7, fontFamily: F.lean, fontSize: 18.5, lineHeight: 23.5, maxWidth: 350 }}>{s.facts}</T>
              </View>
              <Tap feel="light" accessibilityLabel={`${s.label}: ${s.button}`} onPress={s.go} style={{ alignSelf: 'flex-start', marginTop: 13, marginBottom: 13, height: 50, paddingHorizontal: 24, borderRadius: 4, backgroundColor: WHITE, justifyContent: 'center' }}><T c="#171D20" style={{ fontFamily: F.say, fontSize: 21, lineHeight: 26 }}>{s.button}</T></Tap>
            </Animated.View>
            <Lane stops={stops} at={at} width={width} onGo={(i) => setHere(stops[i].garage.key)} />
          </>
        ) : null}
      </View>

      {paper && <Contract key={paper.team} offer={paper} peek={paper.league ? peeks[paper.league.code] ?? null : null} others={mine.length === 1 ? teamInfo(mine[0].team).name : null} onClose={() => setPaper(null)} onDone={() => { if (router.canDismiss()) router.dismissAll(); router.replace('/garaj'); }} />}
      <Sheet open={ask} onClose={() => setAsk(false)} title="Lig kodu" note="Arkadaşının paylaştığı altı harf." foot={<Btn label="Ligi bul" disabled={code.trim().length !== 6} onPress={() => { setAsk(false); router.push({ pathname: '/takim-sec', params: { code: code.trim().toUpperCase() } }); }} />}>
        <Field label="Kod" value={code} onChangeText={(x) => setCode(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} autoFocus maxLength={6} style={{ fontFamily: F.wide, fontSize: 26, letterSpacing: 3, minHeight: 62 }} />
      </Sheet>
    </View>
  );
}
