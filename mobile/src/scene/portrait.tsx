/** People from the cast. The cloth is tinted here, so everybody can change teams. */
import { Image, View } from 'react-native';
import type { ImageStyle, StyleProp, ViewStyle } from 'react-native';
import { teamInfo } from '@pitwall/shared';
import { C, themeOf } from '@/theme';
import { blend } from '@/theme/color';
import { CAST, HEAD } from './assets';

const NONE = { primary: '#5E6064', secondary: '#C9CBCD' };
/** The presenters belong to no team; these are the broadcast's own colours. */
const OWN: Record<string, typeof NONE> = { p1: { primary: '#8E1B33', secondary: '#F3E9E2' }, p2: { primary: '#26344F', secondary: '#E9ECF1' } };

/** Half-length picture; `team` null is somebody without a team. */
export function Person({ id, team, width, style, fade }: { id: string; team: string | null; width: number; style?: StyleProp<ViewStyle>; fade?: boolean }) {
  const p = CAST[id];
  const c = OWN[id] ?? (team ? teamInfo(team) : NONE);
  const size: ImageStyle = { position: 'absolute', width, height: (width * 448) / 384 };
  if (!p) return <View style={[{ width, height: (width * 448) / 384 }, style]} />;
  return (
    <View style={[{ width, height: (width * 448) / 384, opacity: fade ? 0.45 : 1 }, style]}>
      {p.a && <Image source={p.a} style={[size, { tintColor: c.primary }]} />}
      {p.b && <Image source={p.b} style={[size, { tintColor: c.secondary }]} />}
      {p.s && <Image source={p.s} style={size} />}
      <Image source={p.base} style={size} />
    </View>
  );
}

/** Head and shoulders cut out, standing on the lower edge of its box: for rows and coloured fields, where a person may rise above the line. */
export function Bust({ id, team, width, height, style, fade }: { id: string; team: string | null; width: number; height: number; style?: StyleProp<ViewStyle>; fade?: boolean }) {
  const [x, y, w, h] = HEAD[id] ?? [0.28, 0.05, 0.44, 0.42];
  // The head is 74 of 100 parts of the box's height; what is below the chin fills the rest.
  const size = (height * 0.74) / (h * (448 / 384));
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]}>
      <View style={{ position: 'absolute', left: width / 2 - (x + w / 2) * size, top: height * 0.03 - y * size * (448 / 384) }}><Person id={id} team={team} width={size} fade={fade} /></View>
    </View>
  );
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
