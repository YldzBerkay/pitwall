/** Small parts used on many screens. */
import { useMemo } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { COMPOUND_LABEL, outlineOf, teamInfo, trackOf } from '@pitwall/shared';
import type { Compound, Stint } from '@pitwall/shared';
import { C, F, TYRE, themeOf, useTheme } from '@/theme';
import { T } from './text';
import { Paint } from './marks';
import { Tap } from './tap';
import type { ReactNode } from 'react';

/** Jeton: a wheel nut made of gold. */
export function Coin({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={12} fill="#C98A12" /><Circle cx={12} cy={12} r={10.2} fill={C.jeton} /><Path d="M12 5.4l5.7 3.3v6.6L12 18.6l-5.7-3.3V8.7z" fill="#8A5B06" /><Circle cx={12} cy={12} r={2.7} fill={C.jeton} />
    </Svg>
  );
}

/** A team as a piece of bodywork: its three colours, cut like its livery. */
export function TeamMark({ team, size = 30 }: { team: string; size?: number }) {
  const t = teamInfo(team);
  const w = size * 1.12;
  const cut: Record<string, string> = { sweep: 'M0 22L30 6V30H0Z', split: 'M15 0H30V30H15Z', stripe: 'M11 0H19V30H11Z', block: 'M0 16H30V30H0Z', fade: 'M30 0V30H4Z', chevron: 'M0 30L15 13L30 30V18L15 1L0 18Z' };
  return (
    <Svg width={w} height={size} viewBox="0 0 30 30" preserveAspectRatio="none" accessibilityLabel={t.name}>
      <Rect width={30} height={30} rx={5} fill={t.primary} />
      <Path d={cut[t.livery]} fill={t.secondary} />
      <Path d={t.livery === 'stripe' ? 'M19 0H22V30H19Z' : t.livery === 'split' ? 'M12 0H15V30H12Z' : t.livery === 'block' ? 'M0 13H30V16H0Z' : 'M22 0H26L12 30H8Z'} fill={t.accent} opacity={t.livery === 'fade' || t.livery === 'sweep' || t.livery === 'chevron' ? 0 : 1} />
      <Rect x={0.5} y={0.5} width={29} height={29} rx={4.6} fill="none" stroke="#000000" strokeOpacity={0.14} />
    </Svg>
  );
}

export function Tyre({ c, size = 26, dim }: { c: Compound; size?: number; dim?: boolean }) {
  const t = TYRE[c];
  return (
    <View accessibilityLabel={`${COMPOUND_LABEL[c]} lastik`} style={{ width: size, height: size, borderRadius: size, backgroundColor: '#1B1C1F', alignItems: 'center', justifyContent: 'center', opacity: dim ? 0.4 : 1 }}>
      <View style={{ width: size * 0.8, height: size * 0.8, borderRadius: size, borderWidth: Math.max(2, size * 0.12), borderColor: t.c, alignItems: 'center', justifyContent: 'center' }}>
        <T style={{ fontFamily: F.wide, fontSize: size * 0.33, lineHeight: size * 0.42, color: '#FFFFFF' }}>{t.letter}</T>
      </View>
    </View>
  );
}

/** A strategy as a strip: every stint as long as its laps, in the colour of its tyre, with its name when there is room. */
export function TyreStrip({ stints, height = 28, names = true }: { stints: Stint[]; height?: number; names?: boolean }) {
  const all = stints.reduce((n, s) => n + s.laps, 0);
  return (
    <View accessible accessibilityLabel={stints.map((s) => `${COMPOUND_LABEL[s.compound]} ${s.laps} tur`).join(', ')} style={{ flexDirection: 'row', height, gap: 3 }}>
      {stints.map((s, i) => (
        <View key={i} style={{ flex: s.laps, flexBasis: 0, backgroundColor: s.compound === 'hard' ? '#FFFFFF' : TYRE[s.compound].c, borderWidth: s.compound === 'hard' ? 2 : 0, borderColor: C.ink, flexDirection: 'row', alignItems: 'center', justifyContent: names && s.laps / all > 0.22 ? 'space-between' : 'center', paddingHorizontal: 7 }}>
          {names && s.laps / all > 0.22 ? <T c={TYRE[s.compound].on} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.05} style={{ flexShrink: 1, marginRight: 5, fontFamily: F.tightBold, fontSize: 16.5, lineHeight: 19 }}>{COMPOUND_LABEL[s.compound]}</T> : null}
          <T tab c={TYRE[s.compound].on} maxFontSizeMultiplier={1.05} style={{ fontFamily: F.tightBold, fontSize: 16.5, lineHeight: 19 }}>{s.laps}</T>
        </View>
      ))}
    </View>
  );
}

export function TrackLine({ track, size = 120, color = C.ink, width = 3.4, start = true, style, children }: { track: string; size?: number; color?: string; width?: number; start?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const o = useMemo(() => outlineOf(trackOf(track)), [track]);
  const [[x, y], [u, v]] = [o.points[0], o.points[2]];
  const n = Math.hypot(u - x, v - y) || 1;
  const [px, py] = [(-(v - y) / n) * 4.4, ((u - x) / n) * 4.4];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={style} accessibilityLabel={`${trackOf(track).name} pist çizgisi`}>
      <Path d={o.path} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" />
      {start && <Path d={`M${x - px} ${y - py}L${x + px} ${y + py}`} stroke={color} strokeWidth={width * 0.75} />}
      {children}
    </Svg>
  );
}

/** Choose one of a few. */
export function Seg<K extends string>({ items, value, onChange, on, style }: { items: { key: K; label: string }[]; value: K; onChange: (k: K) => void; on?: 'team' | 'asphalt'; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const dark = on === 'asphalt';
  return (
    <View accessibilityRole="tablist" style={[{ flexDirection: 'row', backgroundColor: on === 'team' ? t.deep : dark ? '#1D1E21' : '#E2E2DC', borderRadius: 6, padding: 3 }, style]}>
      {items.map((x) => {
        const me = x.key === value;
        const [bg, ink] = me ? (on ? [t.second, t.onSecond] : [t.main, t.on]) : ['transparent', on ? '#FFFFFF' : C.ink];
        return (
          <View key={x.key} style={{ flex: 1 }}>
            <Tap accessibilityRole="tab" accessibilityState={{ selected: me }} onPress={() => onChange(x.key)} style={{ minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, backgroundColor: bg }}>
              <T c={ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.15} style={{ fontFamily: me ? F.say : F.big, fontSize: 18, lineHeight: 22 }}>{x.label}</T>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

/** Tabs on the team's wall: the one that is open stands in a painted slot. */
export function PaintTabs<K extends string>({ items, value, onChange, up }: { items: { key: K; label: string }[]; value: K; onChange: (k: K) => void; /** one under the other, on the wall of a page held sideways */ up?: boolean }) {
  const t = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: up ? 'column' : 'row' }}>
      {items.map((x) => (
        <Tap key={x.key} accessibilityRole="tab" accessibilityState={{ selected: x.key === value }} onPress={() => onChange(x.key)} style={{ height: up ? 46 : 48, paddingHorizontal: up ? 16 : items.length > 4 ? 10 : items.length > 3 ? 13 : 22, justifyContent: 'center' }}>
          {x.key === value && <Paint color={t.on} full />}
          <T c={t.on} maxFontSizeMultiplier={1.1} style={{ fontFamily: x.key === value ? F.say : F.big, fontSize: 19, lineHeight: 23 }}>{x.label}</T>
        </Tap>
      ))}
    </View>
  );
}

/** A plain value line: label on the left, figure on the right. */
export function Line({ label, value, note, tone, last }: { label: string; value: string; note?: string; tone?: 'good' | 'bad'; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
      <View style={{ flexShrink: 1 }}>
        <T v="body">{label}</T>
        {note ? <T v="small" c={C.ink2}>{note}</T> : null}
      </View>
      <T v="row" c={tone === 'good' ? C.good : tone === 'bad' ? C.bad : C.ink}>{value}</T>
    </View>
  );
}

/** A bar for a 0-100 quality, with an optional mark for the best on the grid. */
export function Bar({ value, best, color, height = 7, back }: { value: number; best?: number; color?: string; height?: number; back?: string }) {
  const t = useTheme();
  return (
    <View style={{ height, backgroundColor: back ?? '#DEDED8' }}>
      <View style={{ height, width: `${Math.max(2, Math.min(100, value))}%`, backgroundColor: color ?? t.ink }} />
      {best !== undefined && <View style={{ position: 'absolute', left: `${Math.min(99, best)}%`, top: -3, bottom: -3, width: 2.5, backgroundColor: C.ink }} />}
    </View>
  );
}
export { themeOf };
