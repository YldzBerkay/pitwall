import { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { COMPOUNDS, code, num } from '@pitwall/shared';
import type { LapFrame, LiveView } from '@pitwall/shared';
import { C, F, TYRE, onNight, themeOf } from '@/theme';
import { Paint } from '@/ui/marks';
import { T } from '@/ui/text';

/** The tower. Everybody is always on it. Colour is news here: a tyre ring is painted only for one's own cars, for who is in the pits and for who has just changed. */
export function Tower({ live, frames, me, h, grid }: { live: LiveView; frames: LapFrame[]; me: string; h: number; /** car numbers in starting order, until the first lap is in */ grid: number[] }) {
  const mine = themeOf(me);
  const frame = frames.at(-1);
  const cars = useMemo(() => new Map(live.cars.map((c) => [c.car, c])), [live.cars]);
  const rows = frame?.rows ?? grid.map((car) => [car, 0, 0, 0, 0, 0, 0] as const);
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
