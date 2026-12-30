/**
 * The pit wall's own things: the board that hangs over the car, the number
 * plates pushed into it, the tag on a finished part and the hook it hangs on.
 * They are pictures made in the characters' light; one share of each takes the
 * team's colour, and every word on them is live text.
 */
import { Image, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, SlideInRight, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { BOARD } from '@/scene/assets';
import { useSession } from '@/store/session';
import { F, useTheme } from '@/theme';
import { Tap } from './tap';
import { T } from './text';
import type { ReactNode } from 'react';

const CREAM = '#F4F2E6';
/** A thing of metal with a painted face. */
export function Thing({ name, color, width, height, style, children }: { name: 'tabela' | 'plaka' | 'etiket'; color: string; width: number; height: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const box = { position: 'absolute' as const, left: 0, top: 0, width, height };
  return (
    <View style={[{ width, height }, style]}>
      <Image source={BOARD[name]} style={box} />
      <Image source={BOARD[`${name}_a`]} style={[box, { tintColor: color }]} />
      {children}
    </View>
  );
}

/** One figure on its plate. A new one is pushed in from the right, like on the wall. */
export function Plate({ ch, w, push }: { ch: string; w: number; push?: boolean }) {
  const t = useTheme();
  const h = w * 1.385;
  const calm = useSession((s) => s.settings.calm);
  return (
    <Animated.View key={ch} entering={push && !calm ? SlideInRight.duration(330) : calm ? undefined : FadeIn.duration(120)}>
      <Thing name="plaka" color={t.tab} width={w} height={h}><T c={t.onTab} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: 0, right: 0, top: h * 0.045, textAlign: 'center', fontFamily: F.wide, fontSize: h * 0.93, lineHeight: h * 1.02 }}>{ch}</T></Thing>
    </Animated.View>
  );
}

/** What a countdown says, as figures and words. */
export function pieces(left: number): [string, string][] {
  const s = Math.max(0, Math.ceil(left / 1000));
  const h = Math.floor(s / 3600);
  const two = (n: number) => String(n).padStart(2, '0');
  if (h >= 24) return [[String(Math.floor(h / 24)), 'gün'], [String(h % 24), 'saat']];
  if (h > 0) return [[String(h), 'saat'], [two(Math.floor((s % 3600) / 60)), 'dakika']];
  return [[two(Math.floor(s / 60)), 'dakika'], [two(s % 60), 'saniye']];
}
const SHORT: Record<string, string> = { gün: 'gün', saat: 'sa', dakika: 'dk', saniye: 'sn' };

export const BOARD_BODY = 171;
/** The board over the car. It drops in on its two wires, swings, and comes to rest. */
export function HangingBoard({ title, note, left, by, line, width, wire = 24, onPress, label }: { title: string; note?: string; /** time to count down */ left: number; /** who says it, and what they do here */ by: string; line: string; width: number; /** how much of the wires is seen */ wire?: number; onPress?: () => void; label: string }) {
  const t = useTheme();
  const calm = useSession((s) => s.settings.calm);
  const k = width / 334;
  const drop = useSharedValue(calm ? 0 : 1);
  const swing = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    drop.value = withSpring(0, { damping: 15, stiffness: 120, mass: 0.9 });
    swing.value = withDelay(260, withSequence(withTiming(1.5, { duration: 160 }), withSpring(0, { damping: 3.2, stiffness: 60, mass: 0.9 })));
  }, [calm, drop, swing]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -drop.value * (BOARD_BODY + 130) * k }, { rotate: `${swing.value}deg` }], transformOrigin: '50% -60px' }));
  const parts = pieces(left);
  const many = parts.reduce((n, [d]) => n + d.length, 0) > 3;
  const w = (many ? 50 : 55) * k;
  return (
    <Animated.View style={[{ width: width + 6 * k, height: (wire + BOARD_BODY) * k }, move]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: -k, overflow: 'hidden' }}><Thing name="tabela" color={t.board} width={340 * k} height={275.6 * k} style={{ position: 'absolute', left: 0, bottom: 0 }} /></View>
      <Tap accessibilityLabel={label} disabled={!onPress} onPress={onPress} style={{ position: 'absolute', left: 3 * k, top: wire * k, width, height: BOARD_BODY * k }}>
        <View style={{ position: 'absolute', left: 21 * k, right: 21 * k, top: 11 * k, height: 23 * k, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <T maxFontSizeMultiplier={1} c={CREAM} numberOfLines={1} style={{ fontFamily: F.sign, fontSize: 21 * k, lineHeight: 23 * k }}>{title.toLocaleUpperCase('tr')}</T>
          {note ? <T maxFontSizeMultiplier={1} c={CREAM} numberOfLines={1} style={{ fontFamily: F.big, fontSize: 17 * k, lineHeight: 22 * k }}>{note}</T> : null}
        </View>
        <View style={{ position: 'absolute', left: 20 * k, right: 12 * k, top: 36 * k, height: 77 * k, flexDirection: 'row', alignItems: 'center', gap: 3 * k, overflow: 'hidden' }}>
          {parts.map(([digits, word], i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 * k, marginRight: 9 * k }}>
              {[...digits].map((ch, n) => <Plate key={`${n}${ch}`} ch={ch} w={w} push={left > 3_600_000 && i === parts.length - 1 && n === digits.length - 1 /* seconds pass too quickly to be pushed in */} />)}
              <T maxFontSizeMultiplier={1} c={CREAM} style={{ fontFamily: F.big, fontSize: 22 * k, lineHeight: 25 * k, marginLeft: 3 * k }}>{many ? SHORT[word] : word}</T>
            </View>
          ))}
        </View>
        <View style={{ position: 'absolute', left: 21 * k, right: 17 * k, top: 121 * k }}>
          <T maxFontSizeMultiplier={1} c={CREAM} numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 14.5 * k, lineHeight: 16 * k, opacity: 0.82 }}>{by}</T>
          <T maxFontSizeMultiplier={1} c={CREAM} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: F.big, fontSize: 19.5 * k, lineHeight: 23 * k }}>{line}</T>
        </View>
      </Tap>
    </Animated.View>
  );
}

/** The tag on something that is done. */
export function Done({ text = 'BİTTİ', width = 78, style }: { text?: string; width?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const h = width / 2;
  return <Thing name="etiket" color={t.tab} width={width} height={h} style={style}><T c={t.onTab} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: width * 0.17, right: width * 0.02, top: h * 0.1, textAlign: 'center', fontFamily: F.sign, fontSize: Math.min(h * 0.66, (width * 0.8) / (text.length * 0.5)), lineHeight: h * 0.86 }} numberOfLines={1}>{text}</T></Thing>;
}
export const Hook = ({ style }: { style?: object }) => <Image source={BOARD.kanca} style={[{ position: 'absolute', top: -6, width: 28, height: 60 }, style]} />;
