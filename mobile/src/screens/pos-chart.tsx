/** Positions lap by lap: the field in grey, the player's two cars and the winner in colour. */
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line as L, Path } from 'react-native-svg';
import { code } from '@pitwall/shared';
import type { RaceSummary } from '@pitwall/shared';
import { C, F, themeOf } from '@/theme';
import { T } from '@/ui/text';

export function PosChart({ s, me }: { s: RaceSummary; me: string }) {
  const [w, setW] = useState(0);
  const h = 230;
  const [l, r] = [24, 44];
  const n = s.order.length;
  const x = (i: number) => l + (i / Math.max(1, n)) * (w - l - r);
  const y = (p: number) => 10 + ((p - 1) / 21) * (h - 20);
  /** The lap somebody goes out on already counts them last: their line ends one lap before it. */
  const until = (q: RaceSummary['rows'][number]) => (q.status === 'finished' ? q.laps : Math.max(0, q.laps - 1));
  const line = (car: number): string => {
    const row = s.rows.find((q) => q.car === car)!;
    let d = `M${x(0)} ${y(row.grid)}`;
    s.order.forEach((o, i) => { if (i < until(row)) d += `L${x(i + 1).toFixed(1)} ${y(o.indexOf(car) + 1).toFixed(1)}`; });
    return d;
  };
  const special = [...s.rows.filter((q) => q.team === me), ...(s.rows[0].team === me ? [] : [s.rows[0]])];
  // Two names side by side at the end would be written over each other.
  const names = special.filter((q) => q.status === 'finished').sort((a, b) => a.pos - b.pos).reduce<{ q: RaceSummary['rows'][number]; top: number }[]>((a, q) => [...a, { q, top: Math.max(y(q.pos) - 8, a.length ? a[a.length - 1].top + 17 : -99) }], []);
  const marks = s.events.filter((e) => e.kind === 'sc' || e.kind === 'red' || e.kind === 'rainStart');
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h }} accessible accessibilityLabel={special.map((q) => `${q.driver} ${q.grid}. başladı, ${q.pos}. bitirdi`).join('. ')}>
      {w > 0 && (
        <>
          <Svg width={w} height={h}>
            {[1, 10, 20].map((p) => <L key={p} x1={l} x2={w - r} y1={y(p)} y2={y(p)} stroke={C.line} strokeWidth={1} />)}
            {marks.map((e, i) => <L key={i} x1={x(e.lap)} x2={x(e.lap)} y1={4} y2={h - 4} stroke={e.kind === 'rainStart' ? C.wet : '#E0A800'} strokeWidth={2} strokeDasharray="3 4" />)}
            {s.rows.filter((q) => !special.includes(q)).map((q) => <Path key={q.car} d={line(q.car)} fill="none" stroke="#C9CAC5" strokeWidth={1.2} />)}
            {special.slice().reverse().map((q) => <Path key={q.car} d={line(q.car)} fill="none" stroke={q.team === me ? themeOf(me).ink : C.ink} strokeWidth={q.team === me ? 3.4 : 2.4} strokeLinejoin="round" />)}
            {special.map((q) => <Circle key={q.car} cx={x(until(q))} cy={y(q.status === 'finished' ? q.pos : until(q) ? s.order[until(q) - 1].indexOf(q.car) + 1 : q.grid)} r={4} fill={q.team === me ? themeOf(me).ink : C.ink} />)}
          </Svg>
          {[1, 10, 20].map((p) => <T key={p} v="tiny" c={C.ink2} tab style={{ position: 'absolute', left: 0, top: y(p) - 8 }}>{p}</T>)}
          {names.map(({ q, top }) => <T key={q.car} v="tiny" maxFontSizeMultiplier={1.1} c={q.team === me ? themeOf(me).ink : C.ink} style={{ position: 'absolute', right: 0, width: 36, top, fontFamily: F.tightBold, fontSize: 14.5 }}>{code(q.driver)}</T>)}
        </>
      )}
    </View>
  );
}
