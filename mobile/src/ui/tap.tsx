import { useRef } from 'react';
import { Pressable, View } from 'react-native';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { C, F, S, useTheme } from '@/theme';
import { T } from './text';
import type { ReactNode } from 'react';

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  feel?: 'none' | 'light' | 'select' | 'press';
}
/** Everything that can be pressed gives way a little under the finger. */
export function Tap({ style, children, feel = 'select', onPress, disabled, ...rest }: TapProps) {
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.025 }], opacity: 1 - down.value * 0.12 }));
  const last = useRef(0);
  return (
    <Pressable
      accessibilityRole="button" disabled={disabled} {...rest}
      onPressIn={() => { down.value = withTiming(1, { duration: 70 }); }}
      onPressOut={() => { down.value = withTiming(0, { duration: 160 }); }}
      onPress={(e) => {
        // Two quick taps are one.
        const now = Date.now();
        if (now - last.current < 280) return;
        last.current = now;
        if (feel === 'select') haptic.select();
        if (feel === 'light') haptic.light();
        if (feel === 'press') { haptic.press(); sfx.play('tik'); }
        onPress?.(e);
      }}
    >
      <Animated.View style={[style, move]}>{children}</Animated.View>
    </Pressable>
  );
}

export interface BtnProps extends TapProps {
  label: string;
  /** Price or time, on the right. */
  note?: string;
  /** `line`: the second choice on a dark ground. */
  kind?: 'main' | 'quiet' | 'dark' | 'light' | 'line' | 'bad';
  size?: 'm' | 's';
  icon?: ReactNode;
  wide?: boolean;
}
/** One main button on a screen: the team's colour, words on the left, the way on the right. */
export function Btn({ label, note, kind = 'main', size = 'm', icon, wide = true, disabled, style, ...rest }: BtnProps) {
  const t = useTheme();
  const main = kind === 'main';
  const [bg, ink] = main ? [t.btn, t.onBtn] : kind === 'dark' ? [C.ink, '#FFFFFF'] : kind === 'light' ? ['#FFFFFF', C.ink] : kind === 'line' ? ['transparent', '#FFFFFF'] : kind === 'bad' ? [C.bad, '#FFFFFF'] : ['transparent', C.ink];
  const c = disabled ? C.ink3 : ink;
  const big = size === 'm';
  return (
    <Tap
      disabled={disabled} feel="press" accessibilityLabel={note ? `${label}, ${note}` : label} accessibilityState={{ disabled: !!disabled }} {...rest}
      style={[{ minHeight: big ? 56 : 44, borderRadius: S.r, paddingLeft: big ? 20 : 15, paddingRight: big ? 18 : 15, flexDirection: 'row', alignItems: 'center', justifyContent: wide && big ? 'space-between' : note ? 'space-between' : 'center', gap: 10, backgroundColor: bg, alignSelf: wide ? 'stretch' : 'flex-start' }, kind === 'quiet' && { borderWidth: 2, borderColor: C.ink }, disabled && { backgroundColor: kind === 'quiet' ? 'transparent' : '#E4E4DE', borderColor: C.line }, style]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
        {icon}
        <T c={c} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[{ flexShrink: 1 }, big ? { fontFamily: F.wideBold, fontSize: 19.5, lineHeight: 23} : { fontFamily: F.bold, fontSize: 15, lineHeight: 20 }]}>{label}</T>
      </View>
      {note ? <T c={disabled ? C.ink3 : c === C.ink ? C.ink2 : c} tab style={{ fontFamily: F.tightBold, fontSize: big ? 17 : 15, lineHeight: 21 }}>{note}</T> : wide && big ? <Go color={c} /> : null}
    </Tap>
  );
}
export const Go = ({ color, size = 20 }: { color: string; size?: number }) => <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M9 5l7 7-7 7" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="square" /></Svg>;
