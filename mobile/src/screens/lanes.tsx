/**
 * The table as a road. Every team has a lane and its car stands as far along
 * it as its points reach towards the leader's: the table is read and the race
 * for the title is seen at once. A kerb is painted where the goal lies.
 */
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Image, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { RotateCcw } from 'lucide-react-native';
import type { LeagueView, OpenTeam } from '@pitwall/shared';
import { BOSSES, K_CAR, num, teamInfo } from '@pitwall/shared';
import { CAR_TOP } from '@/scene/assets';
import { Face } from '@/scene/portrait';
import { useView } from '@/store/league';
import { useSession } from '@/store/session';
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
  if (!n) return <View style={{ width: 30 }} />;
  return <T tab center c={c ?? (n > 0 ? C.good : C.bad)} accessibilityLabel={n > 0 ? `${n} sıra yükseldi` : `${-n} sıra düştü`} style={{ width: 30, fontFamily: F.tightBold, fontSize: 14.5, lineHeight: 18 }}><T c={c ?? (n > 0 ? C.good : C.bad)} style={{ fontSize: 9, lineHeight: 18 }}>{n > 0 ? '▲' : '▼'}</T>{Math.abs(n)}</T>;
}

/** A value that goes through everything it has been, one stop after the other. */
function useThrough(stops: number[], step: number, again: number) {
  const calm = useSession((x) => x.settings.calm);
  const v = useSharedValue(stops[0]);
  const key = stops.join();
  useEffect(() => {
    const all = key.split(',').map(Number);
    if (calm || all.length < 2) { v.value = all[all.length - 1]; return; }
    v.value = all[0];
    v.value = withDelay(420, withSequence(...all.slice(1).map((to) => withTiming(to, { duration: step, easing: all.length > 2 ? Easing.linear : Easing.inOut(Easing.cubic) }))));
  }, [key, step, calm, again, v]);
  return v;
}
/** A row of the table that climbs and falls to its place. */
function Climb({ ys, step, again = 0, height, front, children }: { ys: number[]; step: number; again?: number; height: number; front?: boolean; children: ReactNode }) {
  const y = useThrough(ys, step, again);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height, zIndex: front ? 2 : 1 }, move]}>{children}</Animated.View>;
}

/** One lane: the car drives through the places it has had on it. `mark`: where it began. */
function Lane({ team, stops, step, again = 0, height, me, mark }: { team: string; stops: number[]; step: number; again?: number; height: number; me: boolean; mark?: boolean }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const car = me ? 74 : 60;
  const at = useThrough(stops, step, again);
  const go = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * Math.max(0, w - car) }] }));
  const trail = useAnimatedStyle(() => ({ width: at.value * Math.max(0, w - car) + car * 0.5 }));
  const from = stops[0] * Math.max(0, w - car) + car * 0.5;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flex: 1, height, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: me ? t.mural : C.line }} />
      {w > 0 && <Animated.View style={[{ position: 'absolute', left: 0, height: Math.min(16, height * 0.42), backgroundColor: me ? t.mural : blend('#FFFFFF', teamInfo(team).primary, 0.26) }, trail]} />}
      {w > 0 && mark && <View style={{ position: 'absolute', left: from - 1, width: 2.5, top: height * 0.2, bottom: height * 0.2, backgroundColor: me ? t.on : C.ink2 }} />}
      {w > 0 && CAR_TOP[team] && <Animated.View style={go}><Image source={CAR_TOP[team]} resizeMode="contain" style={{ width: car, height: car * 0.44 }} /></Animated.View>}
    </View>
  );
}

/** Appears when the season has been driven through: places and gaps are today's, not those of the road. */
function Then({ after, again, children }: { after: number; again: number; children: ReactNode }) {
  const calm = useSession((x) => x.settings.calm);
  const v = useSharedValue(calm || !after ? 1 : 0);
  useEffect(() => {
    if (calm || !after) { v.value = 1; return; }
    v.value = 0;
    v.value = withDelay(after, withTiming(1, { duration: 260 }));
  }, [after, again, calm, v]);
  const show = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, show]}>{children}</Animated.View>;
}

/** Where every row stands for a given order; the player's own is taller. */
const heightsOf = (order: string[], me: string, h: number, mineH: number, goal = 0): Record<string, number> => {
  let y = 0;
  return Object.fromEntries(order.map((k, i) => { const at = y; y += (k === me ? mineH : h) + (goal && i + 1 === goal && i < 10 ? 15 : 0); return [k, at]; }));
};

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
  const wasOrder = v.table.slice().sort((a, b) => (was.get(a)?.place || v.table.indexOf(a) + 1) - (was.get(b)?.place || v.table.indexOf(b) + 1));
  const ysWas = heightsOf(wasOrder, v.me.key, h, mineH, goal);
  const ysNow = heightsOf(v.table, v.me.key, h, mineH, goal);
  const total = h * 10 + mineH + (goal < 11 ? 15 : 0);
  const gapText = place <= goal ? (place < 11 ? (mine > points(goal) ? `Hedeftesin. Arkandaki ${mine - points(goal)} puan geride.` : 'Hedeftesin, arkandakiyle puanlar eşit.') : '') : points(goal - 1) > mine ? `Hedefe ${points(goal - 1) - mine} puan var.` : 'Hedefle puanın eşit.';
  return (
    <View style={{ backgroundColor: C.card, ...useBleed(0) }}>
      <View style={{ height: total }}>
      {v.table.map((key, i) => {
        const x = v.teams.find((q) => q.key === key)!;
        const me = key === v.me.key;
        const ink = me ? t.on : C.ink;
        const b = was.get(key);
        const ahead = i > 0 ? points(i - 1) - x.points : 0;
        return (
          <Climb key={key} ys={[ysWas[key], ysNow[key]]} step={900} height={me ? mineH : h} front={me}>
            <Tap accessibilityLabel={`${i + 1}. ${teamInfo(key).name}, ${x.points} puan${x.manager ? `, ${x.manager} yönetiyor` : ''}`} onPress={() => onOpen(key)} style={{ flexDirection: 'row', alignItems: 'center', height: me ? mineH : h, paddingLeft: S.edge - 10, paddingRight: S.edge, backgroundColor: me ? t.main : C.card, borderTopWidth: i && i !== goal ? 1 : 0, borderTopColor: C.line }}>
              {me && <Paint color="#FFFFFF" full />}
              <T tab c={ink} numberOfLines={1} style={{ width: 32, textAlign: 'right', fontFamily: F.wideBold, fontSize: me ? 18 : i < 3 ? 17 : 14.5, lineHeight: 24 }}>{i + 1}</T>
              <Move from={b?.place ?? 0} to={i + 1} c={me ? t.on : undefined} />
              <View style={{ width: l.wide ? 104 : 100 }}>
                <T c={ink} numberOfLines={1} style={{ fontFamily: me ? F.bold : F.medium, fontSize: me ? 16.5 : 15, lineHeight: 19 }}>{teamInfo(key).short}</T>
                {(!l.wide || h >= 36 || me) && <T c={me ? t.on : C.ink2} numberOfLines={1} style={{ fontFamily: x.manager ? F.tightBold : F.tight, fontSize: 12.5, lineHeight: 15 }}>{x.manager ?? BOSSES[key].name}</T>}
              </View>
              <Lane team={key} stops={[(b?.points ?? 0) / topWas, x.points / top]} step={900} height={me ? mineH : h} me={me} />
              {l.wide && width > 430 && <T tab right c={me ? t.on : C.ink2} style={{ width: 44, fontFamily: F.tight, fontSize: 16 }}>{ahead ? `−${ahead}` : ''}</T>}
              <T tab right c={ink} style={{ width: 44, fontFamily: F.tightBold, fontSize: me ? 23 : 19, lineHeight: 26 }}>{x.points}</T>
            </Tap>
          </Climb>
        );
      })}
      {goal < 11 && <View style={{ position: 'absolute', left: 0, right: 0, top: ysNow[v.table[goal]] - 15 }}><GoalLine text="Hedefin" /></View>}
      </View>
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

/**
 * How fast the cars are, and how far each one has come: they drive through the
 * season from its first day and overtake where they really did. The line on a
 * lane is where that car began.
 */
export function SpeedLanes({ onOpen }: { onOpen: (key: string) => void }) {
  const v = useView();
  const t = useTheme();
  const l = useLayout();
  const [again, setAgain] = useState(0);
  const h = l.wide ? Math.max(29, Math.min(44, (l.height - l.bottom - 84) / 11.6)) : 46;
  const mineH = l.wide ? h * 1.25 : 64;
  const keys = v.teams.map((x) => x.key);
  const n = Math.min(...keys.map((k) => v.speed[k].length));
  const at = (r: number, k: string) => v.speed[k][r];
  const orders = Array.from({ length: n }, (_, r) => keys.slice().sort((a, b) => at(r, b) - at(r, a)));
  const now = orders[n - 1];
  const all = keys.flatMap((k) => v.speed[k]);
  const [lo, hi] = [Math.min(...all) - 1, Math.max(...all)];
  const x = (value: number) => (value - lo) / Math.max(1, hi - lo);
  const step = Math.max(110, Math.min(900, 3000 / Math.max(1, n - 1)));
  const ends = n > 1 ? 420 + step * (n - 1) : 0;
  const rows = orders.map((o) => heightsOf(o, v.me.key, h, mineH));
  const best = at(n - 1, now[0]);
  const gone = orders[0].indexOf(v.me.key) - now.indexOf(v.me.key);
  return (
    <View style={{ backgroundColor: C.card, ...useBleed(0) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: S.edge, paddingRight: 6, minHeight: 46 }}>
        <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21, flexShrink: 1 }}>{n < 2 || !gone ? 'Tur başına fark. Çizgi, sezon başındaki yer.' : gone > 0 ? `Sezon başından beri ${gone} sıra hızlandın.` : `Sezon başından beri ${-gone} sıra geriledin.`}</T>
        <Tap accessibilityLabel="Sezonu baştan oynat" onPress={() => setAgain(again + 1)} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><RotateCcw size={21} color={C.ink} strokeWidth={2.4} /></Tap>
      </View>
      <View style={{ height: h * 10 + mineH }}>
        {now.map((key, i) => {
          const me = key === v.me.key;
          const ink = me ? t.on : C.ink;
          const gap = (best - at(n - 1, key)) * K_CAR * 88;
          return (
            <Climb key={key} ys={rows.map((r) => r[key])} step={step} again={again} height={me ? mineH : h} front={me}>
              <Tap accessibilityLabel={`${i + 1}. hızlı araba ${teamInfo(key).name}${i ? `, turda ${num(gap, 2)} saniye geride` : ''}`} onPress={() => onOpen(key)} style={{ flexDirection: 'row', alignItems: 'center', height: me ? mineH : h, paddingRight: S.edge, gap: 8, backgroundColor: me ? t.main : C.card, borderBottomWidth: me ? 0 : 1, borderBottomColor: C.line }}>
                {me && <Paint color="#FFFFFF" full />}
                <Then after={ends} again={again}><T tab c={ink} numberOfLines={1} style={{ width: 32, textAlign: 'right', fontFamily: F.wideBold, fontSize: me ? 18 : i < 3 ? 17 : 14.5, lineHeight: 24 }}>{i + 1}</T>
                <Move from={n > 1 ? orders[0].indexOf(key) + 1 : 0} to={i + 1} c={me ? t.on : undefined} /></Then>
                <T c={ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ width: 84, fontFamily: me ? F.bold : F.medium, fontSize: me ? 16.5 : 15, lineHeight: 19 }}>{teamInfo(key).short}</T>
                <Lane team={key} stops={v.speed[key].slice(0, n).map(x)} step={step} again={again} height={me ? mineH : h} me={me} mark />
                <Then after={ends} again={again}><T tab right c={ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ width: 68, fontFamily: F.tightBold, fontSize: 16, lineHeight: 22 }}>{i ? `+${num(gap, 2)} sn` : 'en hızlı'}</T></Then>
              </Tap>
            </Climb>
          );
        })}
      </View>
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
