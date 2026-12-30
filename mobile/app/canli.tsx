/** The race, live. Night, broadcast, five minutes; the whole league sees the same lap at the same moment. What is on the screen is what a pit wall needs: the road, two cars, and one question at a time. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { Volume2, VolumeX } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, SlideInDown } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { PRESENTERS, WHO, axesOf, lastName, num, placeAfterStop, teamInfo, trackOf, wallAsk } from '@pitwall/shared';
import type { Compound, Flag, LapFrame, Line, LiveView, PaceMode, WallCar } from '@pitwall/shared';
import { get, post } from '@/api/client';
import type { LeagueBody, LiveBody } from '@/api/types';
import { haptic } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { ENGINEER_NAME } from '@/lib/next';
import { Bust } from '@/scene/portrait';
import { SaySheet, WireRow } from '@/screens/paddock';
import { RaceMap } from '@/screens/race-map';
import { Tower } from '@/screens/tower';
import { PANEL_H, WallPanel } from '@/screens/wall-panel';
import { useLeague, useView } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, ThemeContext, themeOf } from '@/theme';
import { Thing } from '@/ui/board';
import { useLayout } from '@/ui/layout';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { clock, useNow } from '@/ui/time';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

const FLAG: Record<Flag, { text: string; c: string }> = { green: { text: 'Yeşil bayrak', c: '#1C9A54' }, yellow: { text: 'Sarı bayrak', c: C.warn }, vsc: { text: 'Sanal güvenlik aracı', c: C.warn }, sc: { text: 'Güvenlik aracı', c: C.warn }, red: { text: 'Kırmızı bayrak', c: '#E5342B' } };

/** Collects the race as it comes. The server only tells what has already been driven. */
function useLive(id: string) {
  const [live, setLive] = useState<LiveView | null>(null);
  const [frames, setFrames] = useState<LapFrame[]>([]);
  const [lines, setLines] = useState<(Line & { n: number })[]>([]);
  const [over, setOver] = useState(false);
  const [watching, setWatching] = useState<string[]>([]);
  const from = useRef(0);
  const count = useRef(0);
  const began = useRef(false);
  const pull = useCallback(async () => {
    const r = await get<LiveBody>(`/league/live?id=${id}&from=${from.current}`);
    if (!r.ok) return;
    const x = r.data.live;
    setWatching((w) => (w.join() === (r.data.watching ?? []).join() ? w : r.data.watching ?? []));
    if (!x) return setOver(true);
    useSession.setState({ drift: x.now - Date.now() });
    // The first answer may hold half a race: only what matters of it is shown. Lap 0 comes again until lap 1 is there.
    const fresh = began.current ? x.lines.filter((l) => l.lap > from.current) : x.lap > 6 ? x.lines.filter((l) => l.weight > 1 || l.lap > x.lap - 3) : x.lines;
    if (x.lines.length) began.current = true;
    setLive(x);
    if (x.frames.length) setFrames((f) => [...f, ...x.frames.filter((q) => q.lap > (f.at(-1)?.lap ?? 0))]);
    if (fresh.length) setLines((o) => [...o, ...fresh.map((l) => ({ ...l, n: ++count.current }))].slice(-60));
    if (x.frames.length) from.current = x.frames[x.frames.length - 1].lap;
  }, [id]);
  const lapMs = live?.lapMs ?? 5000;
  const done = !!live?.rows || over;
  useEffect(() => {
    void pull();
    if (done) return;
    const timer = setInterval(() => void pull(), Math.max(2200, Math.min(5000, lapMs * 0.75)));
    return () => clearInterval(timer);
  }, [pull, lapMs, done]);
  return { live, frames, lines, over, watching };
}

const WHITE = '#FFFFFF';
const White = ({ label, onPress, flex }: { label: string; onPress: () => void; flex?: boolean }) => <Tap accessibilityLabel={label} onPress={onPress} style={{ height: 48, paddingHorizontal: 15, borderRadius: 5, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center', ...(flex ? { flex: 1 } : {}) }}><T c="#171D20" numberOfLines={1} style={{ fontFamily: F.say, fontSize: 18.5, lineHeight: 23 }}>{label}</T></Tap>;

function Live() {
  useKeepAwake();
  const v = useView();
  const router = useRouter();
  const l = useLayout();
  const { top, bottom, width, height, wide } = l;
  const { live, frames, lines, over, watching } = useLive(v.id);
  const [talk, setTalk] = useState(false);
  const [side, setSide] = useState<'table' | 'told' | null>(null);
  const now = useNow(500);
  const { settings, set } = useSession();
  const spoken = useRef(0);
  const frame = frames.at(-1);
  const track = trackOf(live?.track ?? v.rounds[v.round - 1].track);
  const t = themeOf(v.me.key, v.me.look);
  const start = live?.startAt ?? v.race?.startAt ?? 0;
  const waiting = now < start;
  const flag = live?.rows ? { text: 'Damalı bayrak', c: '#F4F4F1' } : FLAG[frame?.flag ?? 'green'];
  const wet = frame?.wet ?? 0;
  const [last, ...older] = lines.slice().reverse();
  const by = PRESENTERS[last?.by ?? 'p1'];

  // ── the two cars, and what was ordered from here
  const ours = live?.cars.filter((c) => c.team === v.me.key) ?? [];
  const [paces, setPaces] = useState<Partial<Record<number, PaceMode>>>({});
  // The tyre that was called for, and how many stops the car had then: one more stop means it has been in, seen or not.
  const [calls, setCalls] = useState<Partial<Record<number, { tyre: Compound; stops: number }>>>({});
  const [answered, setAnswered] = useState<string[]>([]);
  const cars: WallCar[] = ours.map((c, i) => {
    const driver = v.me.drivers.find((d) => d.id === v.me.seats[i]) ?? v.me.drivers[0];
    const row = frame?.rows.find((r) => r[0] === c.car);
    const call = calls[c.car];
    return { car: c.car, axes: axesOf(v.me.car), driver, plan: v.me.plan.drivers[i], pace: paces[c.car] ?? live?.orders.filter((o) => o.car === c.car && o.kind === 'pace').at(-1)?.pace ?? v.me.plan.drivers[i].pace, tyreKnow: v.me.knowledge.tyre / 100, called: !!call && (row?.[5] ?? 0) <= call.stops && row?.[6] !== 3 };
  });
  const send = async (cmd: object): Promise<boolean> => {
    const r = await post<LeagueBody>('/league/act', { id: v.id, cmd });
    if (!r.ok) say(r.text, 'bad');
    else haptic.success();
    return r.ok;
  };
  const pace = async (i: number, m: PaceMode) => {
    const id = cars[i].car;
    const old = cars[i].pace;
    if (m === old) return;
    setPaces((p) => ({ ...p, [id]: m }));
    if (!(await send({ do: 'pace', car: i, pace: m }))) setPaces((p) => ({ ...p, [id]: old }));
  };
  const call = async (i: number, c: Compound) => {
    const id = cars[i].car;
    const stops = frame?.rows.find((r) => r[0] === id)?.[5] ?? 0;
    if (await send({ do: 'call', car: i, compound: c })) setCalls((x) => ({ ...x, [id]: { tyre: c, stops } }));
  };
  const nameOf = (car: number) => lastName(live?.cars.find((c) => c.car === car)?.driver ?? '');
  const ask = live && frame && !live.rows && !waiting ? wallAsk(cars, frame, track, live.laps, nameOf) : null;
  const question = ask && !answered.includes(ask.key) ? ask : null;
  const askKey = question?.key;
  useEffect(() => { if (askKey) { haptic.press(); sfx.radio('selin'); } }, [askKey]);

  // ── what is heard: the lights, the start, our own cars, and what the race control says
  useEffect(() => { sfx.bed('yaris', live && !live.rows ? 1 : 0); sfx.bed('yagmur', live && !live.rows && wet >= 0.17 ? 1 : 0); }, [live, wet]);
  useEffect(() => () => { sfx.bed('yaris', 0); sfx.bed('yagmur', 0); }, []);
  const red = Math.ceil((start - now) / 1000);
  const lit = useRef(99);
  useEffect(() => {
    if (red === lit.current) return;
    if (red >= 1 && red <= 5) { sfx.play('isik'); haptic.rigid(); }
    if (red <= 0 && lit.current <= 5 && lit.current >= 1) { sfx.play('kalkis'); haptic.heavy(); }
    lit.current = red;
  }, [red]);
  const lap = frame?.lap ?? 0;
  const heard = useRef<{ lap: number; at: number; n: number | null }>({ lap: 0, at: 0, n: null });
  const mineIds = ours.map((c) => c.car).join();
  useEffect(() => {
    const h = heard.current;
    // Whoever comes in late does not hear the whole race at once.
    if (h.n === null) { h.n = lines.at(-1)?.n ?? 0; return; }
    const fresh = lines.filter((x) => x.n > h.n!);
    if (!fresh.length) return;
    h.n = fresh.at(-1)!.n;
    const own = (car?: number) => car !== undefined && mineIds.split(',').includes(String(car));
    const pick = fresh.find((x) => own(x.car) && ['pit', 'slowPit', 'crash', 'heavy', 'mechanical'].includes(x.kind)) ?? fresh.find((x) => ['sc', 'vsc', 'red', 'rainStart', 'rainHeavy'].includes(x.kind)) ?? fresh.find((x) => own(x.car) && x.kind === 'overtake');
    if (!pick) return;
    if (pick.kind === 'pit' || pick.kind === 'slowPit') { sfx.play('pit'); haptic.pit(); }
    else if (pick.kind === 'overtake') { sfx.play('motorkisa'); haptic.rigid(); }
    else if (own(pick.car)) { sfx.play('kaza'); haptic.error(); }
    else { sfx.play('uyari'); haptic.warning(); }
  }, [lines, mineIds]);
  // Our car comes by the pit wall once a lap, but not every lap is heard.
  useEffect(() => {
    if (!lap || lap === heard.current.lap || live?.rows) return;
    heard.current.lap = lap;
    if (serverNow() - heard.current.at < 9000) return;
    heard.current.at = serverNow();
    sfx.pass();
  }, [lap, live?.rows]);
  const flagged = !!live?.rows;
  useEffect(() => { if (flagged) { sfx.play('bayrak'); haptic.success(); } }, [flagged]);

  // The broadcast can be heard as well: only the lines that matter, never two at once.
  useEffect(() => {
    if (!settings.voice) return void Speech.stop();
    const next = lines.filter((l) => l.n > spoken.current && l.weight >= 2).at(-1);
    if (!next) return;
    spoken.current = next.n;
    void Speech.isSpeakingAsync().then((busy) => {
      if (busy && next.weight < 3) return;
      if (busy) void Speech.stop();
      Speech.speak(next.text, { language: 'tr-TR', rate: 1.08, pitch: next.by === 'p1' ? 1.1 : 0.9 });
    }).catch(() => undefined);
  }, [lines, settings.voice]);
  useEffect(() => () => void Speech.stop(), []);

  const leave = () => {
    void useLeague.getState().load(v.id, true);
    router.replace('/garaj');
  };
  const finish = useCallback(async () => {
    await useLeague.getState().load(v.id, true);
    router.replace('/sonuc');
  }, [router, v.id]);
  const done = !!live?.rows || over;
  // The result counts from the end of the round on; until then the league still holds the race before.
  const settled = over || v.last?.round === live?.round;
  const endAt = v.rounds.find((r) => r.n === live?.round)?.endAt ?? 0;
  useEffect(() => {
    if (!live?.rows || settled) return;
    const timer = setTimeout(() => void useLeague.getState().load(v.id, true), Math.max(900, endAt - serverNow() + 600));
    return () => clearTimeout(timer);
  }, [live?.rows, settled, endAt, v]);
  // Whoever watched to the flag is taken to the result; nobody is left in front of an empty broadcast.
  // Somebody who comes a little late, too: the race of this evening is over, its result is what they came for.
  const lastEnd = v.rounds.find((q) => q.n === v.last?.round)?.endAt ?? 0;
  const justOver = over && !live && serverNow() - lastEnd < 40 * 60_000;
  useEffect(() => { if (justOver) void finish(); }, [justOver, finish]);
  const seen = !!live;
  useEffect(() => {
    if (!seen || !done || !settled) return;
    const timer = setTimeout(() => void finish(), 4500);
    return () => clearTimeout(timer);
  }, [seen, done, settled, finish]);

  const down = (c: string) => <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M5 9l7 7 7-7" fill="none" stroke={c} strokeWidth={2.8} /></Svg>;
  if (!live) {
    return (
      <View style={{ flex: 1, backgroundColor: t.navDeep, paddingLeft: l.left, paddingRight: l.right }}>
        <StatusBar style="light" />
        <View style={{ marginTop: wide ? 2 : top + 4, height: 48, alignItems: 'flex-end', paddingRight: 8 }}><Tap accessibilityLabel="Kapat" onPress={leave} style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}>{down(WHITE)}</Tap></View>
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 30, paddingBottom: wide ? 40 : 90, gap: 14 }}>
          <Bust alive id="p1" team={null} width={120} height={wide ? 96 : 120} style={{ marginLeft: -14 }} />
          <T v="h1" c={WHITE}>{justOver ? 'Sonuç geliyor' : over ? 'Şu an yayın yok' : 'Yayına bağlanıyoruz'}</T>
          {over && !justOver ? <><T c={C.nightInk2}>{ENGINEER_NAME}, {WHO.e1}, yarıştan 5 dakika önce çağırır.</T><Btn label="Son yarışın sonucu" kind="light" onPress={() => void finish()} style={{ maxWidth: 420 }} /></> : null}
        </View>
      </View>
    );
  }

  // ── left (or top): the road, the time, the voice
  const roadW = wide ? Math.round((width - l.left - l.right) * 0.385) : width;
  const news = 74;
  const foot = wide ? 92 : 84;
  const barTop = wide ? 8 : top + 4;
  const footH = foot + (wide ? 0 : Math.max(bottom - 8, 8));
  const roadH = wide ? height - barTop - 50 - news - 20 : Math.max(150, height - barTop - 50 - news - 12 - PANEL_H - 26 - footH);
  const alarm = !waiting && !live.rows && (frame?.flag === 'sc' || frame?.flag === 'vsc' || frame?.flag === 'yellow' || frame?.flag === 'red');
  const left = Math.max(0, live.laps - (frame?.lap ?? 0));
  const ground = wet >= 0.17 ? '#22323D' : '#232E2A';
  const sky = wet >= 0.7 ? 'Sağanak' : wet >= 0.17 ? 'Yağmur' : 'Kuru';
  const chip = alarm ? { text: flag.text, bg: flag.c, ink: frame?.flag === 'red' ? WHITE : C.ink } : live.rows ? { text: 'Damalı bayrak', bg: WHITE, ink: C.ink } : { text: sky, bg: wet >= 0.17 ? C.wet : 'rgba(255,255,255,0.14)', ink: WHITE };
  const bar = (
    <View style={{ height: 50, flexDirection: 'row', alignItems: 'center', paddingLeft: wide ? 12 : 14, paddingRight: 4, gap: 9 }}>
      {waiting ? <T c={WHITE} style={{ fontFamily: F.wide, fontSize: 34, lineHeight: 40 }}>{clock(start - now)}</T> : <Thing name="plaka" color={WHITE} width={left > 9 ? 48 : 36} height={48}><T maxFontSizeMultiplier={1} style={{ position: 'absolute', left: 0, right: 0, top: 4, textAlign: 'center', fontFamily: F.wide, fontSize: 38, lineHeight: 44 }}>{left}</T></Thing>}
      <T c={WHITE} style={{ fontFamily: F.big, fontSize: 18, lineHeight: 19 }}>{waiting ? 'sonra\nstart' : 'tur\nkaldı'}</T>
      <View style={{ flex: 1 }} />
      <View style={{ height: 32, borderRadius: 5, paddingHorizontal: 11, justifyContent: 'center', backgroundColor: chip.bg }}><T c={chip.ink} numberOfLines={1} style={{ fontFamily: F.say, fontSize: 17, lineHeight: 21 }}>{chip.text}</T></View>
      <Tap accessibilityLabel={settings.voice ? 'Sesli anlatımı kapat' : 'Sesli anlatımı aç'} onPress={() => set({ voice: !settings.voice })} style={{ width: 40, height: 46, alignItems: 'center', justifyContent: 'center' }}>{settings.voice ? <Volume2 size={23} color={WHITE} /> : <VolumeX size={23} color="#B9C3BF" />}</Tap>
      <Tap accessibilityLabel="Yayını küçült" onPress={leave} style={{ width: 40, height: 46, alignItems: 'center', justifyContent: 'center' }}>{down(WHITE)}</Tap>
    </View>
  );
  const word = live.wire[0];
  const fresh = word && now - word.at < 14_000 ? word : null;
  const told = (
    <Tap accessibilityLabel={`${by.name}: ${last?.text ?? ''}. Bütün anlatımı aç`} onPress={() => setSide(side === 'told' ? null : 'told')} style={{ height: news, marginHorizontal: 12, borderRadius: 8, backgroundColor: C.paper, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', paddingRight: 12 }}>
      {fresh ? <View style={{ flex: 1, paddingLeft: 12 }}><WireRow w={fresh} /></View> : (
        <>
          <Bust alive id={by.face} team={null} width={74} height={news - 4} style={{ alignSelf: 'flex-end', marginRight: 6 }} />
          <View style={{ flex: 1 }}>{last ? <Animated.View key={last.n} entering={FadeInDown.duration(200)}><T accessibilityLiveRegion="polite" numberOfLines={3} style={{ fontFamily: last.weight === 3 ? F.say : F.big, fontSize: 17.5, lineHeight: 20.5 }}>{last.text}</T></Animated.View> : <T style={{ fontFamily: F.big, fontSize: 17.5, lineHeight: 21 }}>Defne ve Kerem yerlerini aldı. Birazdan başlıyoruz.</T>}</View>
        </>
      )}
    </Tap>
  );

  // ── right (or middle): the two cars
  const boxW = wide ? (width - l.left - l.right - roadW - 30) / 2 : (width - 12 * 2 - 8) / 2;
  const panels = <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>{cars.map((c, i) => <WallPanel key={c.car} car={c} live={live} frame={frame} track={track} called={c.called ? calls[c.car]!.tyre : null} onPace={(m) => void pace(i, m)} onCall={(x) => void call(i, x)} width={boxW} />)}</View>;

  // ── the strip below: one question, or what there is to know while nothing is asked
  const others = watching.filter((k) => k !== v.me.key);
  const calm = others.length ? `${others.slice(0, 2).map((k) => teamInfo(k).short).join(' ve ')}${others.length > 2 ? ` ve ${others.length - 2} kişi daha` : ''} da pit duvarında.` : `${ENGINEER_NAME}: İhtiyacın olunca sorarım.`;
  const answer = (yes: boolean) => {
    if (!question) return;
    setAnswered((a) => [...a, question.key]);
    if (yes) for (const s of question.stops) { const i = cars.findIndex((c) => c.car === s.car); if (i >= 0) void call(i, s.compound); }
  };
  const back = question && question.stops.length === 1 ? `${frame ? placeAfterStop(frame, question.stops[0].car, track) : question.stops[0].back}. sıraya döner` : 'sıra beklemeden';
  const strip = (
    <View style={{ height: footH, backgroundColor: t.navDeep, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)' }}>
      <View style={{ height: foot, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 9 }}>
        {done ? <View style={{ flex: 1 }}><Btn label={settled ? 'Sonuca bak' : 'Hakemler bakıyor'} note={settled ? undefined : `${Math.max(1, Math.ceil((endAt - now) / 1000))} sn`} kind="light" disabled={!settled} onPress={() => void finish()} /></View> : question ? (
          <Animated.View key={question.key} entering={SlideInDown.duration(300)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {wide && <Bust alive id="e1" team={v.me.key} width={74} height={84} style={{ alignSelf: 'flex-end' }} />}
            <T c={WHITE} style={{ flex: 1, fontFamily: F.say, fontSize: 18.5, lineHeight: 21 }}>{question.text}</T>
            {[{ yes: true, label: question.yes, note: back }, { yes: false, label: question.no, note: question.cost ? `tur başı ${num(question.cost, 1)} sn` : 'risk sende' }].map((o) => (
              <Tap key={o.label} feel="light" accessibilityLabel={`${o.label}, ${o.note}`} onPress={() => answer(o.yes)} style={{ height: 60, width: wide ? 130 : 112, borderRadius: 5, backgroundColor: o.yes ? t.tab : WHITE, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><T c={o.yes ? t.onTab : '#171D20'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: F.say, fontSize: 19, lineHeight: 22 }}>{o.label}</T><T c={o.yes ? t.onTab : C.ink2} numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 15, lineHeight: 18 }}>{o.note}</T></Tap>
            ))}
          </Animated.View>
        ) : (
          <>
            <T c={WHITE} numberOfLines={3} style={{ flex: 1, fontFamily: F.big, fontSize: 17, lineHeight: 20 }}>{calm}</T>
            <White label="Sıralama" onPress={() => setSide(side === 'table' ? null : 'table')} /><White label="Telsiz" onPress={() => setTalk(true)} />
          </>
        )}
      </View>
    </View>
  );
  const grid = (v.quali?.rows ?? []).map((q) => q.car);
  const cover = side && (
    <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={[StyleSheet.absoluteFill, { backgroundColor: t.navDeep, ...(wide ? { width: roadW + l.left, paddingLeft: l.left } : { bottom: footH }) }]}>
      <View style={{ marginTop: barTop, height: 46, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6 }}><T c={WHITE} accessibilityRole="header" style={{ flex: 1, fontFamily: F.say, fontSize: 25, lineHeight: 30 }}>{side === 'table' ? 'Sıralama' : 'Anlatım'}</T><Tap accessibilityLabel="Kapat" onPress={() => setSide(null)} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M4 4l16 16M20 4L4 20" stroke={WHITE} strokeWidth={3} /></Svg></Tap></View>
      {side === 'table' ? <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}><Tower live={live} frames={frames} me={v.me.key} h={wide ? 27 : Math.max(24, Math.min(31, (height - barTop - 50 - footH) / 22))} grid={grid} /></ScrollView> : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 16 }}>{[last, ...older].filter(Boolean).slice(0, 40).map((x) => <T key={x.n} c={x.weight === 3 ? WHITE : '#D3DBD8'} style={{ fontFamily: x.weight === 3 ? F.big : F.lean, fontSize: 18.5, lineHeight: 23, paddingVertical: 9, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)' }}>{x.text}</T>)}</ScrollView>
      )}
    </Animated.View>
  );
  const road = <View style={{ alignItems: 'center', justifyContent: 'center', height: roadH }}><RaceMap live={live} frames={frames} height={roadH} width={roadW - 8} me={v.me.key} /></View>;
  if (wide) {
    return (
      <ThemeContext.Provider value={t}>
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: t.nav }}>
          <StatusBar style="light" hidden />
          <View style={{ width: roadW + l.left, paddingLeft: l.left, paddingTop: barTop, backgroundColor: ground }}>{bar}{road}{told}</View>
          <View style={{ flex: 1, backgroundColor: t.night2 }}><View style={{ flex: 1, justifyContent: 'center', paddingRight: l.right }}>{panels}</View><View style={{ paddingRight: l.right, backgroundColor: t.navDeep }}>{strip}</View></View>
          {cover}
          <SaySheet open={talk} onClose={() => setTalk(false)} race />
        </View>
      </ThemeContext.Provider>
    );
  }
  return (
    <ThemeContext.Provider value={t}>
      <View style={{ flex: 1, backgroundColor: ground }}>
        <StatusBar style="light" />
        <View style={{ paddingTop: barTop }}>{bar}{road}{told}</View>
        <View style={{ flex: 1, justifyContent: 'center' }}>{panels}</View>
        {strip}
        {cover}
        <SaySheet open={talk} onClose={() => setTalk(false)} race />
      </View>
    </ThemeContext.Provider>
  );
}

export default needLeague(Live);
