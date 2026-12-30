/** Darkness that rises from one side, so that words can stand on a scene. */
import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export function Shade({ from, size, color, stops = [[0, 0.9], [0.62, 0.76], [1, 0]] }: { /** how far it reaches, in points */ size: number; from: 'bottom' | 'left'; color: string; /** how far from the edge (0 is the edge), how dark */ stops?: [number, number][] }) {
  const id = `s${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const up = from === 'bottom';
  return (
    <View style={{ position: 'absolute', left: 0, bottom: 0, ...(up ? { right: 0, height: size } : { top: 0, width: size }), pointerEvents: 'none' }}>
      <Svg width="100%" height="100%">
        <Defs><LinearGradient id={id} x1="0" x2={up ? '0' : '1'} y1={up ? '1' : '0'} y2="0">{stops.map(([o, a]) => <Stop key={o} offset={o} stopColor={color} stopOpacity={a} />)}</LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
