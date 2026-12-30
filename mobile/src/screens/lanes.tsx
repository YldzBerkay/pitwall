/**
 * The table as a road. Every team has a lane and its car stands as far along
 * it as its points reach towards the leader's: the table is read and the race
 * for the title is seen at once. A kerb is painted where the goal lies.
 */
import { useEffect, useMemo, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { LeagueView, OpenTeam } from '@pitwall/shared';
import { BOSSES, teamInfo } from '@pitwall/shared';
import { CAR_TOP } from '@/scene/assets';
import { Face } from '@/scene/portrait';
import { useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { blend } from '@/theme/color';
import { useBleed, useColumn, useLayout } from '@/ui/layout';
import { Kerb, Paint } from '@/ui/marks';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';

/** Where everybody stood before the last race. */
function before(v: LeagueView): Map<string, { place: number; points: number }> {
  const last = Math.max(0, ...v.results.map((r) => r.round));
  const won = (x: OpenTeam) => x.history.find((h) => h.round === last)?.points ?? 0;
  const best = (x: OpenTeam) => Math.min(99, ...x.history.filter((h) => h.round < last).flatMap((h) => h.pos));
  const list = v.teams.map((x) => ({ key: x.key, points: x.points - won(x), best: best(x), expected: x.expected })).sort((a, b) => b.points - a.points || a.best - b.best || a.expected - b.expected);
  return new Map(list.map((x, i) => [x.key, { place: last > 1 ? i + 1 : 0, points: x.points }]));
}
export function Move({ from, to, c }: { from: number; to: number; c?: string }) {
  const n = from ? from - to : 0;
  if (!n) return <View style={{ width: 26 }} />;
  return <T tab center c={c ?? (n > 0 ? C.good : C.bad)} accessibilityLabel={n > 0 ? `${n} sıra yükseldi` : `${-n} sıra düştü`} style={{ width: 26, fontFamily: F.tightBold, fontSize: 14.5, lineHeight: 18 }}>{n > 0 ? '▲' : '▼'}{Math.abs(n)}</T>;
}

/** One lane. The car drives from where it stood to where it stands, once. */
function Lane({ team, from, to, height, me }: { team: string; from: number; to: number; height: number; me: boolean }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const car = me ? 74 : 60;
  const at = useSharedValue(from);
  useEffect(() => { at.value = withDelay(250, withTiming(to, { duration: 700 })); }, [at, to]);
  const go = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * Math.max(0, w - car) }] }));
  const trail = useAnimatedStyle(() => ({ width: at.value * Math.max(0, w - car) + car * 0.5 }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flex: 1, height, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: me ? t.mural : C.line }} />
      {w > 0 && <Animated.View style={[{ position: 'absolute', left: 0, height: Math.min(16, height * 0.42), backgroundColor: me ? t.mural : blend('#FFFFFF', teamInfo(team).primary, 0.26) }, trail]} />}
      {w > 0 && CAR_TOP[team] && <Animated.View style={go}><Image source={CAR_TOP[team]} resizeMode="contain" style={{ width: car, height: car * 0.44 }} /></Animated.View>}
    </View>
  );
}

export function TeamLanes({ onOpen }: { onOpen: (key: string) => void }) {
  const v = useView();
  const t = useTheme();
  const l = useLayout();
  const width = useColumn();
  const was = useMemo(() => before(v), [v]);
  const top = Math.max(1, v.teams.find((x) => x.key === v.table[0])?.points ?? 1);
  const topWas = Math.max(1, ...[...was.values()].map((x) => x.points));
  const place = v.table.indexOf(v.me.key) + 1;
  const points = (i: number) => v.teams.find((x) => x.key === v.table[i])?.points ?? 0;
  // All eleven are on the screen when it is held sideways.
  const h = l.wide ? Math.max(29, Math.min(44, (l.height - l.bottom - 44) / 11.6)) : 46;
  const mineH = l.wide ? h * 1.25 : 64;
  const goal = v.me.goal;
  const mine = v.me.points;
  const gapText = place <= goal ? (place < 11 ? (mine > points(goal) ? `Hedeftesin. Arkandaki tehlike ${mine - points(goal)} puan geride.` : 'Hedeftesin ama eşit puanda, tek yarış her şeyi değiştirir.') : '') : points(goal - 1) > mine ? `Hedefe ${points(goal - 1) - mine} puan var.` : 'Hedefle eşit puandasın, bir iyi yarış yeter.';
  return (
    <View style={{ backgroundColor: C.card, ...useBleed(0) }}>
      {v.table.map((key, i) => {
        const x = v.teams.find((q) => q.key === key)!;
        const me = key === v.me.key;
        const ink = me ? t.on : C.ink;
        const b = was.get(key);
        const ahead = i > 0 ? points(i - 1) - x.points : 0;
        return (
          <View key={key}>
            <Tap accessibilityLabel={`${i + 1}. ${teamInfo(key).name}, ${x.points} puan${x.manager ? `, ${x.manager} yönetiyor` : ''}`} onPress={() => onOpen(key)} style={{ flexDirection: 'row', alignItems: 'center', height: me ? mineH : h, paddingLeft: S.edge - 10, paddingRight: S.edge, backgroundColor: me ? t.main : C.card, borderTopWidth: i && i !== goal ? 1 : 0, borderTopColor: C.line }}>
              {me && <Paint color="#FFFFFF" full />}
              <T tab c={ink} numberOfLines={1} style={{ width: 32, textAlign: 'right', fontFamily: F.wideBold, fontSize: me ? 18 : i < 3 ? 17 : 14.5, lineHeight: 24 }}>{i + 1}</T>
              <Move from={b?.place ?? 0} to={i + 1} c={me ? t.on : undefined} />
              <View style={{ width: l.wide ? 104 : 100 }}>
                <T c={ink} numberOfLines={1} style={{ fontFamily: me ? F.bold : F.medium, fontSize: me ? 16.5 : 15, lineHeight: 19 }}>{teamInfo(key).short}</T>
                {(!l.wide || h >= 36 || me) && <T c={me ? t.on : C.ink2} numberOfLines={1} style={{ fontFamily: x.manager ? F.tightBold : F.tight, fontSize: 12.5, lineHeight: 15 }}>{x.manager ?? BOSSES[key].name}</T>}
              </View>
              <Lane team={key} from={(b?.points ?? 0) / topWas} to={x.points / top} height={me ? mineH : h} me={me} />
              {l.wide && width > 430 && <T tab right c={me ? t.on : C.ink2} style={{ width: 44, fontFamily: F.tight, fontSize: 16 }}>{ahead ? `−${ahead}` : ''}</T>}
              <T tab right c={ink} style={{ width: 44, fontFamily: F.tightBold, fontSize: me ? 23 : 19, lineHeight: 26 }}>{x.points}</T>
            </Tap>
            {i + 1 === goal && i < 10 && <GoalLine text="Hedefin" />}
          </View>
        );
      })}
      {gapText ? <T v="small" c={C.ink2} style={{ paddingHorizontal: S.edge, paddingVertical: 12, fontSize: 14 }}>{gapText}</T> : null}
    </View>
  );
}
/** What the owner asked for, painted across the road. */
function GoalLine({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 15 }} accessible accessibilityLabel="Hedefin bu çizginin üstü">
      <Kerb value={1} height={8} style={{ flex: 1 }} />
      <T c={t.ink} style={{ fontFamily: F.tightBold, fontSize: 14, lineHeight: 16, paddingHorizontal: 8 }}>{text}</T>
    </View>
  );
}

export function DriverLanes() {
  const v = useView();
  const t = useTheme();
  const l = useLayout();
  const h = l.wide ? 38 : 48;
  const list = v.teams.flatMap((x) => (x.key === v.me.key ? v.me.drivers : x.seats).map((d) => ({ d, team: x.key }))).sort((a, b) => b.d.stats.points - a.d.stats.points || b.d.stats.wins - a.d.stats.wins).slice(0, 24);
  const top = Math.max(1, list[0]?.d.stats.points ?? 1);
  return (
    <View style={{ backgroundColor: C.card, ...useBleed(0) }}>
      {list.map(({ d, team }, i) => {
        const me = team === v.me.key;
        const { wins, podiums, points } = d.stats;
        return (
          <View key={d.id} accessible accessibilityLabel={`${i + 1}. ${d.name}, ${points} puan`} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, height: h, paddingLeft: S.edge - 4, paddingRight: S.edge, backgroundColor: me ? t.main : C.card, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            {me && <Paint color="#FFFFFF" full />}
            <T tab c={me ? t.on : C.ink} style={{ width: 26, textAlign: 'right', fontFamily: F.wideBold, fontSize: i < 3 ? 17 : 14.5 }}>{i + 1}</T>
            <Face id={d.face} team={team} size={h - 10} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><T c={me ? t.on : C.ink} numberOfLines={1} style={{ flexShrink: 1, fontFamily: me ? F.bold : F.medium, fontSize: 15, lineHeight: 18 }}>{d.name}</T><T c={me ? t.on : C.ink2} numberOfLines={1} style={{ fontFamily: F.tight, fontSize: 14, lineHeight: 16 }}>{wins ? `${wins} galibiyet` : podiums ? `${podiums} podyum` : ''}</T></View>
              <View style={{ height: 4, backgroundColor: me ? t.floor : '#E9E9E4' }}><View style={{ height: 4, width: `${Math.max(1, (points / top) * 100)}%`, backgroundColor: me ? t.on : teamInfo(team).primary }} /></View>
            </View>
            <T tab right c={me ? t.on : C.ink} style={{ width: 42, fontFamily: F.tightBold, fontSize: 21.5 }}>{points}</T>
          </View>
        );
      })}
    </View>
  );
}
