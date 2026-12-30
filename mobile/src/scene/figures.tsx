import { Image, View } from 'react-native';
import { teamInfo } from '@pitwall/shared';
import { CAST } from './assets';

/** One full figure from the cast, dressed in the team's colours. */
export function Figure({ id, team, height, flip }: { id: string; team: string; height: number; flip?: boolean }) {
  const p = CAST[id];
  if (!p) return null;
  const t = teamInfo(team);
  const box = { position: 'absolute' as const, left: 0, top: 0, width: '100%' as const, height: '100%' as const };
  return (
    <View style={{ height, aspectRatio: 0.5, transform: [{ scaleX: flip ? -1 : 1 }] }}>
      {p.a && <Image source={p.a} resizeMode="contain" style={[box, { tintColor: t.primary }]} />}
      {p.b && <Image source={p.b} resizeMode="contain" style={[box, { tintColor: t.secondary }]} />}
      {p.s && <Image source={p.s} resizeMode="contain" style={box} />}
      <Image source={p.base} resizeMode="contain" style={box} />
    </View>
  );
}
