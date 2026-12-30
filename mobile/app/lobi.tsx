/**
 * The lobby: a walk along the pit lane at night, in two parts that never mix.
 * "Takımların" are the garages you hold, each in a league of its own. "Yeni
 * takım al" are teams with a free seat in other leagues, each with somebody at
 * the door who wants you, and the ways into a league you already know: a
 * friend's code, the whole list, one of your own. Open without an account too;
 * the name is asked for under the contract.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CALLS, num, offersOf, seasonGoal, strengthOf, teamInfo } from '@pitwall/shared';
import type { Offer, OpenLeague } from '@pitwall/shared';
import { get } from '@/api/client';
import type { Card, Peek } from '@/api/types';
import { nextIn } from '@/lib/cards';
import { ENGINEER_NAME } from '@/lib/next';
import { PitScene } from '@/scene/pit';
import type { PitGarage } from '@/scene/pit';
import { Contract } from '@/screens/contract';
import { You } from '@/screens/you';
import { useLeague } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, onNight } from '@/theme';
import { useLayout } from '@/ui/layout';
import { Shade } from '@/ui/shade';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { EVEN, T } from '@/ui/text';
import { useNow, when } from '@/ui/time';
import { Field } from './basla';

const WHITE = '#FFFFFF';
const zone = () => -new Date().getTimezoneOffset();

/** One stop on the lane: the garage in the picture, and what is said in front of it. */
interface Stop { garage: PitGarage; label: string; sub: string; /** something here waits for the player */ waits?: boolean; /** who speaks, when it is not somebody of one's own */ who?: string; say: string; facts: string; button: string; go: () => void; offer?: Offer }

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
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ flexGrow: 0, marginHorizontal: -20 }} contentContainerStyle={{ paddingLeft: 20, paddingRight: 12 }}>
      {stops.map((s, i) => {
        const on = i === at;
        const c = s.garage.team ? onNight(s.garage.team, C.lane) : '#8C979C';
        return (
          <Tap key={s.garage.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${s.label}, ${s.sub}`} onPress={() => onGo(i)} style={{ width: cell, height: 58 }}>
            <View style={{ height: 11, justifyContent: 'center', marginRight: 4 }}><View style={{ height: on ? 8 : 3, backgroundColor: c }} /></View>
            <T c={on ? WHITE : C.laneInk3} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.1} style={{ fontFamily: F.big, fontSize: 18.5, lineHeight: 23, marginRight: 5 }}>{s.label}</T>
            <T c={s.waits ? C.wait : on ? WHITE : C.laneInk3} numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 15.5, lineHeight: 18 }}>{s.sub}</T>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

type Part = 'mine' | 'new';
/** The two halves of the lobby: what is yours, and what could be. */
function Parts({ value, count, onChange }: { value: Part; count: string; onChange: (p: Part) => void }) {
  const one = (p: Part, label: string, more?: string) => {
    const on = value === p;
    return (
      <Tap accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={more ? `${label}, ${more}` : label} onPress={() => onChange(p)} style={{ height: 46, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <T c={on ? WHITE : C.laneInk3} maxFontSizeMultiplier={1.1} style={{ fontFamily: F.say, fontSize: 23, lineHeight: 27 }}>{label}</T>
          {more ? <T c={on ? C.laneInk2 : C.laneInk3} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 22 }}>{more}</T> : null}
        </View>
        <View style={{ height: 4, marginTop: 3, backgroundColor: on ? WHITE : 'transparent' }} />
      </Tap>
    );
  };
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 22 }}>{one('mine', 'Takımların', count)}{one('new', 'Yeni takım al')}</View>;
}

export default function Lobby() {
  const router = useRouter();
  const l = useLayout();
  const now = useNow(30_000);
  const { token, home, current, refresh, dropped } = useSession();
  const view = useLeague((s) => s.view);
  const [list, setList] = useState<OpenLeague[] | null>(null);
  const [peeks, setPeeks] = useState<Record<string, Peek>>({});
  const [ask, setAsk] = useState(false);
  const [code, setCode] = useState('');
  const [here, setHere] = useState<string | null>(null);
  const asked = useLocalSearchParams<{ bolum?: string }>().bolum;
  const [picked, setPart] = useState<Part>(asked === 'yeni' ? 'new' : 'mine');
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
  // Whoever holds no team yet sees only the teams that can be had.
  const part: Part = mine.length ? picked : 'new';
  const change = (p: Part) => { setPart(p); setHere(null); };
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
    if (!(await useLeague.getState().enter(id))) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace('/garaj');
  };
  const jeton = home?.profile.jeton ?? 0;
  const closed: Stop[] = home && free <= 0 && home.slots < home.maxSlots ? [{
    garage: { key: 'kilit', team: null, kind: 'locked', sign: '' }, label: 'Kapalı', sub: `${num(home.prices.slot)} jeton`, say: `Garajların dolu. ${home.slots + 1}. garaj ${num(home.prices.slot)} jeton.`,
    facts: `Açarsan başka bir ligde bir takım daha yönetirsin. Sende ${num(jeton)} jeton var.`, button: jeton >= home.prices.slot ? 'Garajı aç' : 'Jeton kazan', go: () => router.push('/magaza'),
  }] : [];
  const owned: Stop[] = [
    ...mine.map((c): Stop => {
      const t = teamInfo(c.team);
      const car = view?.id === c.id ? view.me.car : undefined;
      return {
        garage: { key: c.id, team: c.team, kind: 'mine', sign: t.name, car, paint: c.look }, label: t.short, sub: c.parcels > 0 ? `${c.parcels} iş bitti` : `${c.position}. sırada`, waits: c.parcels > 0,
        say: `${ENGINEER_NAME}: \u201C${wordOf(c)}\u201D`, facts: `${c.name} liginde ${c.position}. sıradasın. ${nextIn(c, now)}.`, button: 'Garaja gir', go: () => void enter(c.id),
      };
    }),
    ...(free > 0 ? [{
      garage: { key: 'yer', team: null, kind: 'empty' as const, sign: 'Boş garaj' }, label: 'Boş garaj', sub: 'takım al', say: 'Bu garaj boş. Bir takım daha alabilirsin.',
      facts: 'Yeni takımın başka bir ligde yarışır. Şimdiki takımın sende kalır.', button: 'Takım ara', go: () => change('new'),
    }] : []),
    ...closed,
  ];
  const wanted: Stop[] = offers === null ? [] : free <= 0 ? closed : [
    ...offers.map((o): Stop => {
      const t = teamInfo(o.team);
      const goal = seasonGoal(t.expected);
      const league = o.league;
      return {
        garage: { key: `teklif-${o.team}`, team: o.team, kind: strengthOf(t.expected), sign: t.short }, label: t.short, sub: goal === 1 ? 'hedef şampiyonluk' : `hedef ilk ${goal}`, offer: o,
        who: `${t.name} seni istiyor`, say: `\u201C${CALLS[o.team]}\u201D`,
        facts: `${league ? `${league.name} liginde, ${league.humans} oyuncunun arasında. İlk yarışın ${when(league.raceAt, now)}.` : 'Yeni açılacak bir ligde, ilk oyuncu sen olursun.'} Araba 11 takım içinde ${t.expected === 11 ? 'sonuncu' : `${t.expected}. sırada`}.`, button: 'Sözleşmeye bak', go: () => setPaper(o),
      };
    }),
    ...(home ? [((): Stop => {
      const price = home.prices.league;
      const can = jeton >= price;
      return {
        garage: { key: 'bos', team: null, kind: 'empty', sign: 'Senin ligin' }, label: 'Kendi ligin', sub: 'sen kur', say: 'Kendi ligini kur, arkadaşlarını çağır.',
        facts: `Yarış saatini sen seçersin. ${num(price)} jeton gerekiyor, sende ${num(jeton)} var.`, button: can ? 'Ligi kur' : 'Jeton kazan', go: () => router.push(can ? '/lig-kur' : '/magaza'),
      };
    })()] : []),
  ];
  const stops = part === 'mine' ? owned : wanted;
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
  // The smallest phones held sideways: the words give way before they meet the tabs.
  const low = l.wide && l.height < 388;
  const top = Math.max(l.top, l.wide ? 10 : 20);
  // The ways into a league one already knows belong to the search for a team, and stand only there.
  const ways = part === 'new' && free > 0;
  const way = (label: string, go: () => void) => <Tap accessibilityLabel={label} onPress={go} style={{ height: 44, paddingHorizontal: 14, borderRadius: 4, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)', alignItems: 'center', justifyContent: 'center' }}><T c={WHITE} numberOfLines={1} style={{ fontFamily: F.big, fontSize: 18, lineHeight: 22 }}>{label}</T></Tap>;
  const code6 = way('Kodla katıl', () => setAsk(true));
  const all = way('Bütün ligler', () => router.push('/ligler'));
  return (
    <View style={{ flex: 1, backgroundColor: C.lane }}>
      <StatusBar style="light" hidden={l.wide} />
      <PitScene garages={garages} at={at} left={l.wide ? (side + l.left) / l.width : 0} onAt={(i) => stops[i] && setHere(stops[i].garage.key)} />
      {l.wide ? <Shade from="left" size={side + l.left + 90} color={C.lane} stops={[[0, 0.94], [0.66, 0.8], [1, 0]]} /> : <Shade from="bottom" size={Math.min(ways ? 440 : 370, l.height * (ways ? 0.52 : 0.44))} color="#101416" />}

      <View style={{ position: 'absolute', left: l.left + edge, right: l.wide ? l.right : 0, top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, pointerEvents: 'box-none' }}>
        {home ? (
          <Tap accessibilityLabel={`${home.profile.nicknameBase}, ${home.rank.rank.name}. Kariyerini aç`} onPress={() => router.push('/kariyer')} style={{ minHeight: 46, justifyContent: 'center', maxWidth: l.wide ? side : l.width * 0.56 }}>
            <T c={WHITE} numberOfLines={1} maxFontSizeMultiplier={1.05} style={{ fontFamily: F.say, fontSize: 20.5, lineHeight: 23 }}>{home.profile.nicknameBase}</T>
            <T c={C.laneInk2} numberOfLines={1} maxFontSizeMultiplier={1.05} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 19 }}>{home.rank.rank.name}</T>
          </Tap>
        ) : <T c={WHITE} accessibilityRole="header" style={{ fontFamily: F.say, fontSize: 25, lineHeight: 30 }}>İlk takımını seç</T>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {l.wide && ways && <>{code6}{all}</>}
          {home && <You lobby />}
        </View>
      </View>
      {home && <View style={{ position: 'absolute', left: l.left + edge, top: top + 46 }}>{mine.length ? <Parts value={part} count={`${mine.length}/${home.slots}`} onChange={change} /> : <T c={WHITE} accessibilityRole="header" style={{ marginTop: 6, fontFamily: F.say, fontSize: 23, lineHeight: 28 }}>Takımını seç</T>}</View>}

      <View style={{ position: 'absolute', left: l.left + edge, width: width - edge * (l.wide ? 1 : 2), bottom: Math.max(l.bottom - 8, 12), pointerEvents: 'box-none' }}>
        {s ? (
          <>
            <Animated.View key={s.garage.key} entering={FadeIn.duration(260)} style={{ pointerEvents: 'box-none' }}>
              <View style={{ pointerEvents: 'none', minHeight: l.wide ? 0 : 108, justifyContent: 'flex-end' }}>
                {dropped && at === 0 && !mine.length && <T c={C.wait} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 22, marginBottom: 6 }}>Dört gün uğramadın, koltuğuna bot oturdu. Kariyerin duruyor.</T>}
                {s.who ? <T c={C.laneInk2} numberOfLines={1} style={{ fontFamily: F.big, fontSize: 18, lineHeight: 23, marginBottom: 2 }}>{s.who}</T> : null}
                <T c={WHITE} {...EVEN} accessibilityRole="header" style={{ fontFamily: F.say, fontSize: low ? 22 : 26, lineHeight: low ? 25 : 29, maxWidth: 340 }}>{s.say}</T>
                <T c={C.laneInk2} {...EVEN} style={{ marginTop: low ? 4 : 7, fontFamily: F.lean, fontSize: low ? 16.5 : 18.5, lineHeight: low ? 20 : 23.5, maxWidth: 350 }}>{s.facts}</T>
              </View>
              <Tap feel="light" accessibilityLabel={`${s.label}: ${s.button}`} onPress={s.go} style={{ alignSelf: 'flex-start', marginTop: low ? 8 : 13, marginBottom: low ? 8 : 13, height: low ? 44 : 50, paddingHorizontal: 24, borderRadius: 4, backgroundColor: WHITE, justifyContent: 'center' }}><T c="#171D20" style={{ fontFamily: F.say, fontSize: 21, lineHeight: 26 }}>{s.button}</T></Tap>
            </Animated.View>
            <Lane stops={stops} at={at} width={width} onGo={(i) => setHere(stops[i].garage.key)} />
            {!l.wide && ways && <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, marginBottom: 4 }}><View style={{ flex: 1 }}>{code6}</View><View style={{ flex: 1 }}>{all}</View></View>}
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
