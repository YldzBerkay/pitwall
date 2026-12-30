/** The circuit with every car on it. Between two laps the cars move by the server's clock, so nobody jumps. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { outlineOf, pointAt, trackOf } from '@pitwall/shared';
import type { LapFrame, LiveView } from '@pitwall/shared';
import { serverNow } from '@/store/session';
import { F, onNight, themeOf } from '@/theme';

export function RaceMap({ live, frames, width, height, me }: { live: LiveView; frames: LapFrame[]; width: number; height: number; me: string }) {
  const track = trackOf(live.track);
  const { path } = useMemo(() => outlineOf(track), [track]);
  const [, tick] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    let last = 0;
    const loop = (t: number) => {
      // Fifteen pictures a second are enough for dots and spare the battery.
      if (t - last > 66) {
        last = t;
        tick((n) => (n + 1) % 1e6);
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);
  const teams = useMemo(() => new Map(live.cars.map((c) => [c.car, c.team])), [live.cars]);
  const now = serverNow();
  const run = Math.max(0, (now - live.startAt) / live.lapMs);
  const f = frames.at(-1);
  const g = frames.at(-2);
  const ended = !!live.rows || run >= live.laps;
  const lead = ended ? live.laps : Math.min(live.laps, run);
  const cars = (f?.rows ?? live.cars.map((c, i) => [c.car, i * 0.25, 0, 0, 0, 0, 0] as const)).filter((r) => r[1] >= 0);
  // Gaps slide from the last lap to this one while the lap is being driven.
  const wet = (f?.wet ?? 0) >= 0.17;
  const into = f ? Math.max(0, Math.min(1, run - f.lap)) : 0;
  const mine = themeOf(me);
  const place = new Map((f?.rows ?? []).map((r, i) => [r[0], i + 1]));
  const spots = cars.map((r) => {
    const old = g?.rows.find((x) => x[0] === r[0]);
    const gap = old && old[1] >= 0 ? old[1] + (r[1] - old[1]) * into : r[1];
    const u = f ? lead - gap / track.lapSec : -0.0045 * (cars.indexOf(r as never) + 1);
    return { car: r[0], at: pointAt(track, u), team: teams.get(r[0])! };
  });
  // Two plates on the same spot would hide each other: the one behind stands beside the road.
  const [one, two] = spots.filter((q) => q.team === me);
  const close = !!one && !!two && Math.hypot(one.at[0] - two.at[0], one.at[1] - two.at[1]) < 10;
  return (
    <View style={{ height, width }} accessibilityLabel={`${track.name} haritası`}>
      <Svg width={width} height={height} viewBox="-5 1 110 98" preserveAspectRatio="xMidYMid meet">
        <Path d={path} fill="none" stroke="#000000" strokeOpacity={0.28} strokeWidth={8.4} strokeLinejoin="round" transform="translate(1.2 2)" />
        <Path d={path} fill="none" stroke="#E4E8E5" strokeWidth={7.6} strokeLinejoin="round" />
        <Path d={path} fill="none" stroke={wet ? '#33536F' : '#3A4247'} strokeWidth={6.2} strokeLinejoin="round" />
        {spots.filter((q) => q.team !== me).reverse().map((q) => <Circle key={q.car} cx={q.at[0]} cy={q.at[1]} r={2.1} fill={onNight(q.team, mine.night)} stroke={mine.night} strokeWidth={0.6} />)}
        {spots.filter((q) => q.team === me).reverse().map((x) => ({ ...x, at: close && x === two ? [x.at[0] + (x.at[0] > 50 ? -9.5 : 9.5), x.at[1] + (x.at[1] > 50 ? -5 : 5)] : x.at })).map((q) => (
          <G key={q.car}><Rect x={q.at[0] - 5.4} y={q.at[1] - 4.6} width={10.8} height={9.2} rx={2} fill={mine.tab} stroke={mine.night} strokeWidth={0.7} />{place.has(q.car) && <SvgText x={q.at[0]} y={q.at[1] + 2.7} textAnchor="middle" fontFamily={F.wideBold} fontSize={7.6} fill={mine.onTab}>{place.get(q.car)}</SvgText>}</G>
        ))}
      </Svg>
    </View>
  );
}
