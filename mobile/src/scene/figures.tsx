/** The two who stand beside the car: the player's own character on the left, Selin on the right. */
import { Image, View } from 'react-native';
import { teamInfo } from '@pitwall/shared';
import { useView } from '@/store/league';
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

export function Figures({ height }: { height: number }) {
  const v = useView();
  const h = height * 0.47;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: height * 0.1, height: h, pointerEvents: 'none' }}>
      <View style={{ position: 'absolute', right: -h * 0.04, bottom: 0 }}><Figure id="engineer_1" team={v.me.key} height={h} /></View>
    </View>
  );
}
