/** Road paint: the slot, the kerb and the pit board. Each means one thing only. */
import { useEffect, useId, useState } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { C, F, useTheme } from '@/theme';
import { T } from './text';
import type { ReactNode } from 'react';

/** The paint a car stops in: a bar across the front and two short legs. `full` closes the legs down to the ground, for the one that is chosen or open. */
export function Paint({ color, full, w = 3 }: { color: string; full?: boolean; w?: number }) {
  const leg = { position: 'absolute' as const, top: 0, width: w, height: full ? ('100%' as const) : ('46%' as const), backgroundColor: color };
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, pointerEvents: 'none' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: w, backgroundColor: color }} /><View style={[leg, { left: 0 }]} /><View style={[leg, { right: 0 }]} />
    </View>
  );
}
/** A place for something: a bench, a seat, a panel on the car. Empty ones are waiting. */
export function Slot({ children, on, dark, color, style }: { children?: ReactNode; on?: boolean; dark?: boolean; color?: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ paddingHorizontal: 13, paddingTop: 14, paddingBottom: 6 }, style]}><Paint color={color ?? (dark ? '#FFFFFF' : on ? t.ink : C.paint)} />{children}</View>;
}

/** Two colours of stripes, as wide as they are asked to be. */
function Stripes({ w, h, a, b }: { w: number; h: number; a: string; b: string }) {
  const id = `k${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const s = h * 1.15;
  return (
    <Svg width={w} height={h}>
      <Defs>
        <Pattern id={id} width={s * 2} height={h} patternUnits="userSpaceOnUse">
          <Rect width={s * 2} height={h} fill={b} />
          <Path d={`M${-h} ${h}L0 0H${s}L${s - h} ${h}ZM${2 * s - h} ${h}L${2 * s} 0H${3 * s}L${3 * s - h} ${h}Z`} fill={a} />
        </Pattern>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </Svg>
  );
}
/** Progress, painted as a kerb: in the team's colours as far as it goes, grey beyond. `value` 0..1. */
export function Kerb({ value, height = 12, dark, wall, style }: { value: number; height?: number; /** on asphalt */ dark?: boolean; /** on the team's own wall */ wall?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const at = useSharedValue(0);
  const goal = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  useEffect(() => { at.value = withTiming(goal, { duration: 520 }); }, [at, goal]);
  const grow = useAnimatedStyle(() => ({ width: at.value * w }));
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(goal * 100) }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={[{ height, overflow: 'hidden' }, style]}>
      {w > 0 && (
        <>
          <Stripes w={w} h={height} a={wall ? t.floor : dark ? '#46484E' : '#D2D2CB'} b={wall ? t.deep : dark ? '#3A3C41' : '#E9E9E4'} />
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, height, overflow: 'hidden' }, grow]}><Stripes w={w} h={height} a={dark || wall ? '#FFFFFF' : t.btn === t.main ? t.ink : t.main} b={dark || wall ? t.mural : t.pale} /></Animated.View>
        </>
      )}
    </View>
  );
}

/** Time and laps only. Every figure hangs on its own plate, so nothing moves while it counts; words between them stay small and white. */
export function Board({ text, title, size = 28, style }: { text: string; title?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const parts = text.match(/\d|[^\d\s]+|\s/g) ?? [];
  return (
    <View accessible accessibilityLabel={`${title ?? ''} ${text}`} style={[{ alignSelf: 'flex-start', backgroundColor: t.board, borderRadius: 4, paddingHorizontal: 11, paddingTop: title ? 8 : 7, paddingBottom: title ? 11 : 7 }, style]}>
      {title ? <T style={{ fontFamily: F.tight, fontSize: 16, lineHeight: 19, color: '#FFFFFF', paddingBottom: 5 }}>{title}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
        {parts.map((ch, i) =>
          /\d/.test(ch) ? <View key={i} style={{ width: size * 0.86, height: size * 1.25, borderRadius: 2, backgroundColor: t.plate, alignItems: 'center', justifyContent: 'center' }}><T style={{ fontFamily: F.wide, fontSize: size, lineHeight: size * 1.25, color: '#FFFFFF' }}>{ch}</T></View>
            : ch === ' ' ? <View key={i} style={{ width: 3 }} />
              : /[:/]/.test(ch) ? <T key={i} style={{ fontFamily: F.wide, fontSize: size, lineHeight: size * 1.2, color: '#FFFFFF' }}>{ch}</T>
                : <T key={i} style={{ fontFamily: F.tight, fontSize: 14.5, lineHeight: 17, color: '#FFFFFF', paddingBottom: 2, paddingRight: 3 }}>{ch}</T>)}
      </View>
    </View>
  );
}
/** The same board in the middle of a line. */
export function Tag({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.board, borderRadius: 3, paddingHorizontal: 7, alignSelf: 'flex-start' }, style]}><T tab style={{ fontFamily: F.tightBold, fontSize: 16.5, lineHeight: 23, color: '#FFFFFF' }}>{text}</T></View>;
}
