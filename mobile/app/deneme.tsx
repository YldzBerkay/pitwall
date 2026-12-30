/** One minute at the pit wall, before anybody has signed anything: ten laps, one decision. */
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import { X } from 'lucide-react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { COMPOUND_LABEL, PRESENTERS, TRIAL, beginTrial, lastName, trackOf, trialView } from '@pitwall/shared';
import type { Compound, LiveOrder, PaceMode } from '@pitwall/shared';
import { haptic } from '@/lib/haptics';
import { ENGINEER_NAME } from '@/lib/next';
import { Bust } from '@/scene/portrait';
import { RaceMap } from '@/screens/race-map';
import { Tower } from '@/screens/tower';
import { serverNow, useSession } from '@/store/session';
import { C, F, ThemeContext, themeOf } from '@/theme';
import { Seg, Tyre } from '@/ui/bits';
import { useLayout } from '@/ui/layout';
import { Board } from '@/ui/marks';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { useNow } from '@/ui/time';

export default function TrialRace() {
  useKeepAwake();
  const router = useRouter();
  const l = useLayout();
  const { wide } = l;
  const token = useSession((s) => s.token);
  const [begun, setBegun] = useState<number | null>(null);
  const trial = useMemo(() => beginTrial(begun ?? serverNow()), [begun]);
  const [orders, setOrders] = useState<LiveOrder[]>([]);
  const [mode, setMode] = useState<PaceMode>('normal');
  const now = useNow(begun ? 250 : 2000);
  const car = trial.cars[0];
  const t = themeOf(TRIAL.team);
  const lapNow = begun ? Math.min(trial.recipe.laps, Math.floor((now - trial.recipe.startAt) / TRIAL.lapMs)) : trial.from;
  // The race is only computed anew when a lap has passed or an order was given.
  const live = useMemo(() => trialView(trial, orders, trial.recipe.startAt + lapNow * TRIAL.lapMs + 1), [trial, orders, lapNow]);
  const frame = live.frames.at(-1);
  const i = frame ? frame.rows.findIndex((r) => r[0] === car) : -1;
  const row = i >= 0 ? frame!.rows[i] : null;
  const place = i + 1;
  const passed = lapNow - trial.from;
  const called = orders.find((o) => o.kind === 'pit');
  const onWet = !!row && row[3] >= 3;
  const urgent = begun !== null && !onWet && !called && passed >= TRIAL.rainIn - 4;
  const over = !!live.rows;
  const end = live.rows?.find((r) => r.car === car);
  const track = trackOf(live.track);
  const me = live.cars.find((c) => c.car === car)!;
  useEffect(() => { if (urgent) haptic.heavy(); }, [urgent]);
  const order = (o: Omit<LiveOrder, 'lap' | 'car' | 'at'>) => {
    haptic.success();
    setOrders((x) => [...x.filter((q) => !(q.kind === o.kind && q.lap === lapNow + 1)), { ...o, lap: lapNow + 1, car, at: now } as LiveOrder]);
  };
  const lines = live.lines.slice().reverse();
  const by = PRESENTERS[lines[0]?.by ?? 'p1'];
  const selin = !begun ? `${ENGINEER_NAME}: Son on tur, ${place}. sıradayız. Bulutlar geliyor. Ben hesaplarım, sen karar verirsin.`
    : over ? (end && end.pos <= 3 ? `${ENGINEER_NAME}: ${end.pos === 1 ? 'Kazandık! ' : 'Podyum! '}O çağrı senindi. Patron böyle olunur.` : `${ENGINEER_NAME}: ${end?.pos ?? '-'}. bitirdik. Yağmurdan bir tur önce çağırsak podyumdaydık. Bir daha dener misin?`)
      : called && !onWet ? `${ENGINEER_NAME}: Duydum, bu tur içeri. Lastikler hazır.` : onWet ? `${ENGINEER_NAME}: Doğru lastikteyiz. Şimdi önündekiler düşünsün.` : passed >= TRIAL.rainIn - 1 ? `${ENGINEER_NAME}: Yağmur başladı! Geçiş lastiği, hemen!` : urgent ? `${ENGINEER_NAME}: Birazdan yağmur var. Şimdi girersek herkesten önce doğru lastiğe geçeriz.` : `${ENGINEER_NAME}: Güvenlik aracı içeri giriyor. Hazır ol.`;
  const tower = <Tower live={live} frames={live.frames} me={TRIAL.team} grid={trial.recipe.grid} h={wide ? Math.max(15, Math.min(24, Math.floor((l.height - 10) / 22))) : Math.max(17, Math.min(24, Math.floor((l.height - l.top - l.bottom - 330) / 22)))} />;
  const right = wide ? l.width - l.left - 156 - 280 - l.right - 26 : l.width - 170;
  const bar = (
    <View style={{ height: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: wide ? 0 : 10 }}>
      <Board text={`${Math.max(1, lapNow)}/${live.laps}`} size={22} style={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, backgroundColor: 'transparent', alignSelf: 'center' }} />
      <View style={{ flex: 1 }}><T v="strong" c={C.nightInk} numberOfLines={1}>Deneme yarışı</T><T v="small" c={C.nightInk2} numberOfLines={1}>{(frame?.wet ?? 0) >= 0.17 ? 'Yağmur' : 'Pist kuru'}, {track.name}</T></View>
      <Tap accessibilityLabel="Kapat" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={24} color={C.nightInk} /></Tap>
    </View>
  );
  const story = (
    <>
      <RaceMap live={live} frames={live.frames} height={wide ? Math.min(right * 0.7, l.height * 0.46) : 170} width={right} me={TRIAL.team} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 42, borderBottomWidth: 2, borderBottomColor: C.nightInk, marginRight: 12 }}><Bust id={by.face} team={null} width={46} height={42} /><T c={C.nightInk} style={{ fontFamily: F.medium, fontSize: 14, paddingBottom: 5 }}>{by.name}</T></View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 8, paddingRight: 12, paddingBottom: 10 }}>
        {lines.slice(0, 7).map((x, n) => <Animated.View key={`${x.lap}-${x.text}`} entering={FadeInDown.duration(180)}><T c={n ? C.nightInk2 : C.nightInk} style={{ fontFamily: n ? F.text : F.medium, fontSize: n ? 14 : 16.5, lineHeight: n ? 19 : 21.5, paddingBottom: 9 }}>{x.text}</T></Animated.View>)}
      </ScrollView>
    </>
  );
  const command = (
    <View style={{ gap: 12 }}>
      <Animated.View key={selin} entering={FadeInUp.duration(220)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Bust alive id="e1" team={TRIAL.team} width={56} height={56} /><T c={t.on} style={{ flex: 1, fontSize: 15.5, lineHeight: 21, fontFamily: F.medium }}>{selin}</T></Animated.View>
      {!begun ? <Btn label="Yarışı başlat" kind="light" onPress={() => { setOrders([]); setMode('normal'); setBegun(serverNow()); }} />
        : over ? <View style={{ gap: 4 }}><Btn label={token ? 'Garaja dön' : 'Kendi takımını al'} kind="light" onPress={() => (token ? router.back() : router.replace({ pathname: '/takim-sec', params: { ilk: TRIAL.team } }))} /><Tap accessibilityLabel="Yeniden dene" onPress={() => { setOrders([]); setMode('normal'); setBegun(serverNow()); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><T v="strong" c={t.on}>Yeniden dene</T></Tap></View>
          : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T c={t.on} style={{ fontFamily: F.wideBold, fontSize: 21.5 }}>{place}.</T><T c={t.on} numberOfLines={1} style={{ flex: 1, fontFamily: F.wideBold, fontSize: 19.5 }}>{lastName(me.driver)}</T>{row && <Tyre c={(['soft', 'medium', 'hard', 'inter', 'wet'] as Compound[])[row[3]]} size={24} />}</View>
              <Seg on="team" items={[{ key: 'save', label: 'Koru' }, { key: 'normal', label: 'Dengeli' }, { key: 'push', label: 'Saldır' }]} value={mode} onChange={(m) => { setMode(m); order({ kind: 'pace', pace: m }); }} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['inter', 'soft'] as Compound[]).map((c) => <View key={c} style={{ flex: c === 'inter' ? 1.5 : 1 }}><Tap feel="light" disabled={!!called || onWet} accessibilityLabel={`Pite çağır, ${COMPOUND_LABEL[c]} lastik`} onPress={() => order({ kind: 'pit', compound: c })} style={{ height: 50, borderRadius: 6, backgroundColor: called?.compound === c ? t.second : '#FFFFFF', opacity: called && called.compound !== c ? 0.5 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Tyre c={c} size={24} /><T v="strong" c={called?.compound === c ? t.onSecond : C.ink}>{called?.compound === c ? 'Geliyor' : c === 'inter' ? 'Pite, geçiş' : 'Yumuşak'}</T></Tap></View>)}
              </View>
            </>
          )}
    </View>
  );
  return (
    <ThemeContext.Provider value={t}>
      <View style={{ flex: 1, backgroundColor: t.night, flexDirection: wide ? 'row' : 'column' }}>
        <StatusBar style="light" hidden={wide} />
        {wide ? (
          <>
            <View style={{ width: l.left + 156, paddingLeft: l.left, backgroundColor: t.night2, justifyContent: 'center' }}>{tower}</View>
            <View style={{ width: right, marginLeft: 14, marginRight: 12 }}>{bar}{story}</View>
            <View style={{ flex: 1, backgroundColor: t.main, paddingLeft: 14, paddingRight: 14 + l.right, paddingBottom: Math.max(12, l.bottom), justifyContent: 'center' }}>{command}</View>
          </>
        ) : (
          <>
            <View style={{ paddingTop: l.top }}>{bar}</View>
            <View style={{ flex: 1, flexDirection: 'row' }}><View style={{ width: 156 }}>{tower}</View><View style={{ flex: 1, marginLeft: 14 }}>{story}</View></View>
            <View style={{ backgroundColor: t.main, paddingHorizontal: 16, paddingTop: 14, paddingBottom: Math.max(14, l.bottom + 4), minHeight: 236, justifyContent: 'flex-end' }}>{command}</View>
          </>
        )}
      </View>
    </ThemeContext.Provider>
  );
}
