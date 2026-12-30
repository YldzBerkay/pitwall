/** A stack of Jeton: the taller, the more. */
import Svg, { Ellipse, G, Path } from 'react-native-svg';

export function CoinStack({ n, width = 78 }: { n: number; width?: number }) {
  const [step, h] = [8, 26];
  const height = h + (n - 1) * step + 6;
  return (
    <Svg width={width} height={(height / 78) * width} viewBox={`0 0 78 ${height}`}>
      {Array.from({ length: n }, (_, i) => {
        const y = height - h - i * step + 4;
        const x = [0, 1.4, -1, 0.6, -0.6][i % 5];
        return <G key={i} x={x}><Path d={`M1.8 ${y + 9}v8a37.2 9.2 0 0 0 74.4 0v-8z`} fill="#B5750A" stroke="#6B4303" strokeWidth={1.3} /><Ellipse cx={39} cy={y + 9} rx={37.2} ry={9.2} fill="#FFC93C" stroke="#6B4303" strokeWidth={1.3} /></G>;
      })}
      <G x={[0, 1.4, -1, 0.6, -0.6][(n - 1) % 5]}><Path d={`M29 ${height - h - (n - 1) * step + 8}l10 -4.6 10 4.6v5.2l-10 4.6 -10 -4.6z`} fill="#8A5B06" /><Ellipse cx={39} cy={height - h - (n - 1) * step + 13} rx={5} ry={2.4} fill="#FFC93C" /></G>
    </Svg>
  );
}
