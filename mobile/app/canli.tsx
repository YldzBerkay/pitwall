/** The race, live. Night, broadcast, five minutes; the whole league sees the same lap at the same moment. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { StatusBar } from 'expo-status-bar';
import { Volume2, VolumeX } from 'lucide-react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { COMPOUNDS, COMPOUND_LABEL, PRESENTERS, code, lastName, num, teamInfo, trackOf } from '@pitwall/shared';
import type { Compound, Flag, LapFrame, Line, LiveView, PaceMode } from '@pitwall/shared';
import { get, post } from '@/api/client';
import type { LeagueBody, LiveBody } from '@/api/types';
import { haptic } from '@/lib/haptics';
import { ENGINEER_NAME } from '@/lib/next';
import { Bust, Face } from '@/scene/portrait';
import { SaySheet, WireRow } from '@/screens/paddock';
import { RaceMap } from '@/screens/race-map';
import { useLeague, useView } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, TYRE, onNight, themeOf } from '@/theme';
import { Seg, TeamMark, Tyre } from '@/ui/bits';
import { Board, Paint } from '@/ui/marks';
import { useLayout } from '@/ui/layout';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { clock, useNow } from '@/ui/time';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

const FLAG: Record<Flag, { text: string; c: string }> = { green: { text: 'Yeşil bayrak', c: '#1C9A54' }, yellow: { text: 'Sarı bayrak', c: C.warn }, vsc: { text: 'Sanal güvenlik aracı', c: C.warn }, sc: { text: 'Güvenlik aracı', c: C.warn }, red: { text: 'Kırmızı bayrak', c: '#E5342B' } };
const ROW = 22;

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

function Command({ car, live, frame }: { car: 0 | 1; live: LiveView; frame: LapFrame | undefined }) {
  const v = useView();
  const t = themeOf(v.me.key);
  const side = useLayout().wide;
  const [pit, setPit] = useState(false);
  const [sent, setSent] = useState<Compound | null>(null);
  const mine = live.cars.filter((c) => c.team === v.me.key)[car];
  const ordered = live.orders.filter((o) => o.car === mine.car && o.kind === 'pace').at(-1)?.pace;
  const [mode, setMode] = useState<PaceMode>(ordered ?? v.me.plan.drivers[car].pace);
  const i = frame ? frame.rows.findIndex((r) => r[0] === mine.car) : -1;
  const row = i >= 0 ? frame!.rows[i] : null;
  const out = row ? row[1] < 0 : false;
  const inPit = row?.[6] === 3;
  useEffect(() => { if (inPit) setSent(null); }, [inPit]);
  const send = async (cmd: object): Promise<boolean> => {
    const r = await post<LeagueBody>('/league/act', { id: v.id, cmd });
    if (!r.ok) say(r.text, 'bad');
    else haptic.success();
    return r.ok;
  };
  const pace = async (m: PaceMode) => {
    if (m === mode) return;
    const old = mode;
    setMode(m);
    if (!(await send({ do: 'pace', car, pace: m }))) setMode(old);
  };
  const call = async (c: Compound) => {
    setPit(false);
    if (await send({ do: 'call', car, compound: c })) setSent(c);
  };
  const wide = { fontFamily: F.wideBold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2, color: t.on };
  const fact = { fontFamily: F.tight, fontSize: 17, lineHeight: 22, color: t.on };
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 30 }}>
        <View style={{ width: 44, height: 28, marginRight: 10, alignItems: 'center', paddingTop: 3 }}><Paint color={t.on} full /><T style={{ ...wide, fontSize: 19 }}>{i >= 0 && !out ? i + 1 : ''}</T></View>
        <T numberOfLines={1} style={[wide, { flex: 1 }]}>{lastName(mine.driver)}</T>
        {row && !out ? <><T tab style={{ ...fact, marginRight: 13 }}>{i === 0 ? 'Lider' : `+${num(row[1], 1)}`}</T><Tyre c={COMPOUNDS[row[3]]} size={23} /><T tab style={{ ...fact, marginLeft: 6 }}>{row[4]} tur</T></> : out ? <T style={fact}>Yarış dışı</T> : null}
      </View>
      {out ? <View style={{ height: 44, justifyContent: 'center' }}><T c={t.onSoft}>{row![6] === 2 ? 'Arabayı kenara çekti.' : 'Kaza yaptı, sürücü iyi.'}</T></View> : pit ? (
        <View style={{ flexDirection: 'row', gap: 6, height: 52 }}>
          {COMPOUNDS.map((c) => <View key={c} style={{ flex: 1 }}><Tap feel="light" accessibilityLabel={`${lastName(mine.driver)} pite, ${COMPOUND_LABEL[c]} lastik`} onPress={() => void call(c)} style={{ height: 52, borderRadius: 6, backgroundColor: t.deep, alignItems: 'center', justifyContent: 'center', gap: 2 }}><Tyre c={c} size={24} /><T c="#FFFFFF" style={{ fontFamily: F.tight, fontSize: 13, lineHeight: 16 }}>{COMPOUND_LABEL[c]}</T></Tap></View>)}
          <Tap accessibilityLabel="Vazgeç" onPress={() => setPit(false)} style={{ width: 44, height: 52, alignItems: 'center', justifyContent: 'center' }}><Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M5 5l14 14M19 5L5 19" stroke={t.on} strokeWidth={3} /></Svg></Tap>
        </View>
      ) : (
        <View style={{ flexDirection: side ? 'column' : 'row', gap: 8 }}>
          <Seg on="team" items={[{ key: 'save', label: 'Koru' }, { key: 'normal', label: 'Tempo' }, { key: 'push', label: 'Saldır' }]} value={mode} onChange={(m) => void pace(m)} style={side ? undefined : { flex: 1.62 }} />
          <View style={side ? undefined : { flex: 1 }}>
            <Tap feel="light" accessibilityLabel={sent ? `${COMPOUND_LABEL[sent]} lastiğe geliyor` : `${lastName(mine.driver)}, pite çağır`} onPress={() => setPit(true)} style={{ height: 48, borderRadius: 6, backgroundColor: sent ? t.second : '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 }}>{sent ? <Tyre c={sent} size={22} /> : null}<T v="strong" c={sent ? t.onSecond : C.ink}>{sent ? 'Geliyor' : 'Pite çağır'}</T></Tap>
          </View>
        </View>
      )}
    </View>
  );
}

/** The tower. Everybody is always on it. Colour is news here: a tyre ring is painted only for one's own cars, for who is in the pits and for who has just changed. */
function Tower({ live, frames, me, h }: { live: LiveView; frames: LapFrame[]; me: string; h: number }) {
  const v = useView();
  const mine = themeOf(me);
  const frame = frames.at(-1);
  const cars = useMemo(() => new Map(live.cars.map((c) => [c.car, c])), [live.cars]);
  const rows = frame?.rows ?? (v.quali?.rows ?? []).map((q) => [q.car, 0, 0, 0, 0, 0, 0] as const);
  // Three laps back: who has moved since.
  const old = frames.at(-4);
  const was = useMemo(() => new Map((old?.rows ?? []).map((r, i) => [r[0], i])), [old]);
  const size = Math.min(15, h * 0.8);
  return (
    <View style={{ backgroundColor: mine.night2 }} accessibilityLabel="Sıralama">
      {rows.map((r, i) => {
        const c = cars.get(r[0]);
        if (!c) return null;
        const my = c.team === me;
        const out = r[1] < 0;
        const pit = r[6] === 3;
        const next = rows[i + 1];
        // Two cars within a second of each other fight: a bracket ties them.
        const fight = !!frame && !out && !!next && next[1] >= 0 && next[1] - r[1] < 1 && r[6] !== 3 && next[6] !== 3;
        const from = was.get(r[0]);
        const moved = from === undefined || out ? 0 : from - i;
        const ink = my ? mine.on : out ? C.nightInk2 : C.nightInk;
        const f = { fontFamily: my ? F.tightBold : F.tight, fontSize: size, lineHeight: h };
        const tyre = TYRE[COMPOUNDS[r[3]]];
        const loud = my || pit || (!!frame && r[4] <= 2 && r[5] > 0);
        const gap = r[1] < 1 && i > 0 ? num(r[1], 2) : num(r[1], 1);
        return (
          <Animated.View key={r[0]} layout={LinearTransition.duration(260)} style={{ flexDirection: 'row', alignItems: 'center', height: h, paddingLeft: 9, paddingRight: 7, backgroundColor: my ? mine.main : 'transparent' }}>
            {my && <Paint color="#FFFFFF" w={2} full />}
            {fight && <View style={{ position: 'absolute', left: 3, top: h * 0.5, height: h, width: 4, borderLeftWidth: 2, borderTopWidth: 2, borderBottomWidth: 2, borderColor: my ? mine.on : C.nightInk2 }} />}
            <T tab c={my ? mine.on : C.nightInk2} style={[f, { width: 18, textAlign: 'right' }]}>{i + 1}</T>
            <View style={{ width: 4, height: h * 0.64, marginLeft: 6, marginRight: 6, backgroundColor: my ? mine.on : onNight(c.team, mine.night2) }} />
            <T c={ink} style={[f, { width: 33 }]}>{code(c.driver)}</T>
            <T style={{ width: 11, fontSize: size * 0.62, lineHeight: h, textAlign: 'center' }} c={my ? mine.on : moved > 0 ? C.up : C.down}>{moved > 0 ? '▲' : moved < 0 ? '▼' : ''}</T>
            <T tab c={pit ? (my ? mine.on : '#FFFFFF') : ink} numberOfLines={1} style={[f, pit && { fontFamily: F.tightBold }, { flex: 1, textAlign: 'right' }]}>{!frame ? '' : out ? (r[6] === 2 ? 'Arıza' : 'Kaza') : pit ? 'Pitte' : i === 0 ? 'Lider' : `+${gap}`}</T>
            <View style={{ width: h * 0.82, height: h * 0.82, borderRadius: h, marginLeft: 5, alignItems: 'center', justifyContent: 'center', borderWidth: loud ? 2 : 0, borderColor: !frame || out ? 'transparent' : tyre.c }}>{frame && !out ? <T c={my ? mine.on : loud ? '#FFFFFF' : C.nightInk2} style={{ fontFamily: F.tightBold, fontSize: size * 0.76, lineHeight: h * 0.7 }}>{tyre.letter}</T> : null}</View>
          </Animated.View>
        );
      })}
    </View>
  );
}

function Live() {
  useKeepAwake();
  const v = useView();
  const router = useRouter();
  const l = useLayout();
  const { top, bottom, width, height, wide } = l;
  const { live, frames, lines, over, watching } = useLive(v.id);
  const [talk, setTalk] = useState(false);
  const now = useNow(500);
  const { settings, set } = useSession();
  const spoken = useRef(0);
  const frame = frames.at(-1);
  const track = trackOf(live?.track ?? v.rounds[v.round - 1].track);
  const t = themeOf(v.me.key);
  const start = live?.startAt ?? v.race?.startAt ?? 0;
  const waiting = now < start;
  const flag = live?.rows ? { text: 'Damalı bayrak', c: '#F4F4F1' } : FLAG[frame?.flag ?? 'green'];
  const wet = frame?.wet ?? 0;
  const [last, ...older] = lines.slice().reverse();
  const by = PRESENTERS[last?.by ?? 'p1'];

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
  useEffect(() => { if (last?.weight === 3) haptic.heavy(); }, [last]);

  const leave = () => {
    void useLeague.getState().load(v.id, true);
    router.replace('/garaj');
  };
  const finish = async () => {
    await useLeague.getState().load(v.id, true);
    router.replace('/sonuc');
  };
  const done = !!live?.rows || over;
  // The result counts from the end of the round on; until then the league still holds the race before.
  const settled = over || v.last?.round === live?.round;
  const endAt = v.rounds.find((r) => r.n === live?.round)?.endAt ?? 0;
  useEffect(() => {
    if (!live?.rows || settled) return;
    const timer = setTimeout(() => void useLeague.getState().load(v.id, true), Math.max(900, endAt - serverNow() + 600));
    return () => clearTimeout(timer);
  }, [live?.rows, settled, endAt, v]);
  const panel = (done ? 88 : 184) + Math.max(bottom, 14);
  const space = height - top - 64 - panel - 14;
  // Sideways the tower has the whole height to itself.
  const rowH = wide ? Math.max(15, Math.min(24, Math.floor((height - 10) / 22))) : Math.max(18, Math.min(ROW + 4, Math.floor(space / 22)));
  const towerW = 156;
  const deck = wide ? Math.round(Math.min(330, Math.max(236, width * 0.3))) : 0;
  const right = wide ? width - l.left - towerW - deck - l.right - 26 : width - towerW - 14;
  const mapH = wide ? Math.min(right * 0.72, (height - 60) * 0.56) : Math.min(220, Math.max(130, space * 0.38));

  const alarm = !waiting && !live?.rows && (frame?.flag === 'sc' || frame?.flag === 'vsc' || frame?.flag === 'yellow');
  const ink = alarm ? C.ink : C.nightInk;
  const bar = (
    <View style={{ backgroundColor: alarm ? C.warn : 'transparent', marginTop: wide ? 2 : top + 4, height: wide ? 48 : 56, flexDirection: 'row', alignItems: 'center', paddingLeft: wide ? 0 : 9, paddingRight: 2 }}>
      <Board text={waiting ? clock(start - now) : `${frame?.lap ?? 1}/${live?.laps ?? track.laps}`} size={wide ? 22 : 27} style={{ paddingHorizontal: 0, paddingVertical: 0, paddingTop: 0, paddingBottom: 0, backgroundColor: 'transparent', alignSelf: 'center' }} />
      {!alarm && <View style={{ width: wide ? 20 : 28, height: wide ? 28 : 34, marginLeft: 11, backgroundColor: waiting ? '#E5342B' : flag.c }} />}
      <View style={{ flex: 1, marginLeft: 10 }}>
        <T v="strong" c={ink} numberOfLines={1} adjustsFontSizeToFit style={{ lineHeight: 19 }}>{waiting ? 'Formasyon turu' : flag.text}</T>
        <T v="small" c={alarm ? C.ink : C.nightInk2} numberOfLines={1}>{wet >= 0.7 ? 'Sağanak' : wet >= 0.17 ? 'Hafif yağmur' : 'Pist kuru'}</T>
      </View>
      <Tap accessibilityLabel={settings.voice ? 'Sesli anlatımı kapat' : 'Sesli anlatımı aç'} onPress={() => set({ voice: !settings.voice })} style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center' }}>{settings.voice ? <Volume2 size={23} color={ink} /> : <VolumeX size={23} color={alarm ? C.ink : C.nightInk2} />}</Tap>
      <Tap accessibilityLabel="Yayını küçült" onPress={leave} style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center' }}><Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M5 9l7 7 7-7" fill="none" stroke={ink} strokeWidth={2.6} /></Svg></Tap>
    </View>
  );
  if (!live) {
    return (
      <View style={{ flex: 1, backgroundColor: t.night, paddingLeft: l.left, paddingRight: l.right }}>
        <StatusBar style="light" />
        {bar}
        <View style={{ flex: 1, justifyContent: 'center', padding: 30, gap: 16 }}>
          {!wide && <Face id="p1" team={null} size={96} />}
          <T v="h1" c={C.nightInk}>{over ? 'Şu an yayın yok' : 'Yayına bağlanıyoruz'}</T>
          {over ? <><T c={C.nightInk2}>{ENGINEER_NAME} yarıştan beş dakika önce haber verir.</T><Btn label="Son yarışın sonucu" kind="light" onPress={() => void finish()} style={{ maxWidth: 420 }} /></> : null}
        </View>
      </View>
    );
  }
  const mineDuel = live.duels.find((d) => d.state === 'on' && (d.a === v.me.key || d.b === v.me.key));
  const foe = mineDuel ? (mineDuel.a === v.me.key ? mineDuel.b : mineDuel.a) : null;
  const best = (team: string) => (frame ? frame.rows.findIndex((r) => r[1] >= 0 && live.cars.find((c) => c.car === r[0])?.team === team) + 1 : 0);
  const others = watching.filter((k) => k !== v.me.key);
  /** The wire over the race: the newest word, who is there, and a button to answer. */
  const radio = (
    <View style={{ borderTopWidth: 1, borderTopColor: t.night3, paddingTop: 6, paddingRight: 12, gap: 2 }}>
      {foe && best(v.me.key) > 0 && best(foe) > 0 ? <T c={best(v.me.key) < best(foe) ? C.up : C.down} style={{ fontFamily: F.tightBold, fontSize: 14, lineHeight: 18 }}>Düello, {teamInfo(foe).short}: {best(v.me.key)}. ve {best(foe)}.</T> : null}
      {live.wire[0] ? <WireRow w={live.wire[0]} dark /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 }} accessible accessibilityLabel={others.length ? `${others.map((k) => teamInfo(k).short).join(', ')} de izliyor` : 'Şu an tek başına izliyorsun'}>{others.slice(0, 5).map((k) => <TeamMark key={k} team={k} size={18} />)}<T c={C.nightInk2} numberOfLines={1} style={{ fontFamily: F.tight, fontSize: 13, flexShrink: 1 }}>{others.length ? 'izliyor' : 'yalnız sen'}</T></View>
        <Tap accessibilityLabel="Telsizden konuş" onPress={() => setTalk(true)} style={{ height: 40, paddingHorizontal: 14, borderRadius: 6, backgroundColor: t.night3, justifyContent: 'center' }}><T v="strong" c={C.nightInk}>Telsiz</T></Tap>
      </View>
    </View>
  );
  const told = (
    <>
      <RaceMap live={live} frames={frames} height={mapH} width={right} me={v.me.key} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 48, borderBottomWidth: 2, borderBottomColor: C.nightInk, marginRight: 12 }}><Bust id={by.face} team={null} width={52} height={48} style={{ marginLeft: -4 }} /><T c={C.nightInk} numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 14, lineHeight: 20, paddingBottom: 6, flex: 1 }}>{by.name}</T></View>
      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 9, paddingRight: 12, paddingBottom: 10 }}>
        {last ? <Animated.View key={last.n} entering={FadeInDown.duration(200)}><T c={C.nightInk} accessibilityLiveRegion="polite" style={{ fontFamily: last.weight === 3 ? F.bold : F.medium, fontSize: last.weight === 3 ? 18.5 : 17, lineHeight: last.weight === 3 ? 23.5 : 22, marginBottom: 10 }}>{last.text}</T></Animated.View> : <T c={C.nightInk2}>Defne ve Kerem yerlerini aldı. Birazdan başlıyoruz.</T>}
        {older.slice(0, 14).map((x) => <T key={x.n} c={x.weight === 3 ? C.nightInk : C.nightInk2} style={{ fontSize: 14, lineHeight: 19, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.night3 }}>{x.text}</T>)}
      </ScrollView>
      {radio}
      <SaySheet open={talk} onClose={() => setTalk(false)} race />
    </>
  );
  const command = done ? <Btn label={settled ? 'Sonuca bak' : 'Hakemler bakıyor'} note={settled ? undefined : `${Math.max(1, Math.ceil((endAt - now) / 1000))} sn`} kind="light" disabled={!settled} onPress={() => void finish()} />
    : <><Command car={0} live={live} frame={frame} /><Command car={1} live={live} frame={frame} /></>;
  if (wide) {
    return (
      <View style={{ flex: 1, backgroundColor: t.night, flexDirection: 'row' }}>
        <StatusBar style="light" hidden />
        <View style={{ width: l.left + towerW, paddingLeft: l.left, backgroundColor: t.night2, justifyContent: 'center' }}><Tower live={live} frames={frames} me={v.me.key} h={rowH} /></View>
        <View style={{ width: right, marginLeft: 14, marginRight: 12 }}>{bar}{told}</View>
        <View style={{ flex: 1, backgroundColor: t.main, paddingLeft: 14, paddingRight: 14 + l.right, paddingTop: 14, paddingBottom: Math.max(bottom, 12), justifyContent: done ? 'flex-end' : 'space-evenly' }}>{command}</View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: t.night }}>
      <StatusBar style="light" />
      {bar}
      <View style={{ flex: 1, flexDirection: 'row', marginTop: 6 }}>
        <View style={{ width: towerW }}><Tower live={live} frames={frames} me={v.me.key} h={rowH} /></View>
        <View style={{ flex: 1, marginLeft: 14 }}>{told}</View>
      </View>
      <View style={{ backgroundColor: t.main, paddingHorizontal: 16, paddingTop: 13, height: panel, gap: 13 }}>{command}</View>
    </View>
  );
}

export default needLeague(Live);
