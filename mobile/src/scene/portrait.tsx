/** People from the cast. The cloth is tinted here, so everybody can change teams. */
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { ImageStyle, StyleProp, ViewStyle } from 'react-native';
import { teamInfo } from '@pitwall/shared';
import { C, themeOf } from '@/theme';
import { blend } from '@/theme/color';
import { useSession } from '@/store/session';
import { CAST, HEAD } from './assets';
import type { ReactNode } from 'react';

const NONE = { primary: '#5E6064', secondary: '#C9CBCD' };
/** The presenters belong to no team; these are the broadcast's own colours. */
const OWN: Record<string, typeof NONE> = { p1: { primary: '#8E1B33', secondary: '#F3E9E2' }, p2: { primary: '#26344F', secondary: '#E9ECF1' } };

/** A picture that breathes: the chest rises, the weight shifts a little. Everybody in their own time, so a row of people never moves as one. */
function Breath({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const calm = useSession((s) => s.settings.calm);
  const seed = [...id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 1000;
  const air = useSharedValue(0);
  const sway = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    const ease = Easing.inOut(Easing.sin);
    air.value = withDelay(seed, withRepeat(withSequence(withTiming(1, { duration: 1500 + (seed % 400), easing: ease }), withTiming(0, { duration: 1900 + (seed % 500), easing: ease })), -1));
    sway.value = withDelay(seed * 2, withRepeat(withSequence(withTiming(1, { duration: 3400 + seed, easing: ease }), withTiming(-1, { duration: 3900 + seed, easing: ease })), -1, true));
    return () => {
      air.value = 0;
      sway.value = 0;
    };
  }, [air, sway, calm, seed]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -air.value * 1.3 }, { scaleY: 1 + air.value * 0.011 }, { rotate: `${sway.value * 0.55}deg` }], transformOrigin: '50% 100%' }));
  return <Animated.View style={[style, move]}>{children}</Animated.View>;
}
/** Shut eyes for a blink now and then. */
function useBlink(id: string, on: boolean): boolean {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        setShut(true);
        timer = setTimeout(() => {
          setShut(false);
          next();
        }, 130);
      }, 2300 + Math.random() * 3800);
    };
    next();
    return () => clearTimeout(timer);
  }, [id, on]);
  return shut;
}

/** Half-length picture; `team` null is somebody without a team. */
export function Person({ id, team, width, style, fade, alive }: { id: string; team: string | null; width: number; style?: StyleProp<ViewStyle>; fade?: boolean; alive?: boolean }) {
  const p = CAST[id];
  const lids = CAST[`${id}_blink`];
  const calm = useSession((s) => s.settings.calm);
  const shut = useBlink(id, !!alive && !!lids && !calm);
  const c = OWN[id] ?? (team ? teamInfo(team) : NONE);
  const size: ImageStyle = { position: 'absolute', width, height: (width * 448) / 384 };
  if (!p) return <View style={[{ width, height: (width * 448) / 384 }, style]} />;
  return (
    <View style={[{ width, height: (width * 448) / 384, opacity: fade ? 0.45 : 1 }, style]}>
      {p.a && <Image source={p.a} style={[size, { tintColor: c.primary }]} />}
      {p.b && <Image source={p.b} style={[size, { tintColor: c.secondary }]} />}
      {p.s && <Image source={p.s} style={size} />}
      <Image source={p.base} style={size} />
      {lids && alive && <Image source={lids.base} style={[size, { opacity: shut ? 1 : 0 }]} />}
    </View>
  );
}

/** Head and shoulders cut out, standing on the lower edge of its box: for rows and coloured fields, where a person may rise above the line. */
export function Bust({ id, team, width, height, style, fade, alive, head = 0.74 }: { id: string; team: string | null; width: number; height: number; style?: StyleProp<ViewStyle>; fade?: boolean; /** how much of the box is head: less shows more of the person */ head?: number; /** breathes and blinks: for the one or two people a screen is about */ alive?: boolean }) {
  const [x, y, w, h] = HEAD[id] ?? [0.28, 0.05, 0.44, 0.42];
  // What is below the chin fills the rest of the box.
  const size = (height * head) / (h * (448 / 384));
  const who = <View style={{ position: 'absolute', left: width / 2 - (x + w / 2) * size, top: height * 0.03 - y * size * (448 / 384) }}><Person id={id} team={team} width={size} fade={fade} alive={alive} /></View>;
  return <View style={[{ width, height, overflow: 'hidden' }, style]}>{alive ? <Breath id={id} style={{ width, height }}>{who}</Breath> : who}</View>;
}

/** Head and shoulders in a frame of the team's colour. */
export function Face({ id, team, size = 52, fade, style }: { id: string; team: string | null; size?: number; fade?: boolean; style?: StyleProp<ViewStyle> }) {
  const [x, y, w, h] = HEAD[id] ?? [0.28, 0.05, 0.44, 0.42];
  // The head takes 70 of 100 parts of the frame, a little above the middle.
  const width = (size * 0.7) / Math.max(w, h * (448 / 384));
  const left = size / 2 - (x + w / 2) * width;
  const top = size * 0.48 - (y + h / 2) * width * (448 / 384);
  const ground = team ? blend(themeOf(team).main, '#FFFFFF', 0.62) : '#D5D6D2';
  return (
    <View style={[{ width: size, height: size, overflow: 'hidden', borderRadius: size * 0.16, backgroundColor: ground, borderColor: C.line }, style]}>
      <View style={{ position: 'absolute', left, top }}><Person id={id} team={team} width={width} fade={fade} /></View>
    </View>
  );
}
