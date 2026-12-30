/** A stack of Jeton: the taller, the more. */
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

export function CoinStack({ n, width = 78 }: { n: number; width?: number }) {
  const [step, h] = [8, 26];
  const height = h + (n - 1) * step + 6;
  return (
    <Svg width={width} height={(height / 78) * width} viewBox={`0 0 78 ${height}`}>
      {Array.from({ length: n }, (_, i) => {
        const y = height - h - i * step + 4;
        const x = [0, 1.4, -1, 0.6, -0.6][i % 5];
        return <G key={i} x={x}><Rect x={1.5} y={y + 9} width={75} height={8} fill="#C98A12" /><Ellipse cx={39} cy={y + 17} rx={37.5} ry={9.5} fill="#C98A12" /><Ellipse cx={39} cy={y + 9} rx={37.5} ry={9.5} fill="#F2B22E" /></G>;
      })}
      <G x={[0, 1.4, -1, 0.6, -0.6][(n - 1) % 5]}><Path d={`M29 ${height - h - (n - 1) * step + 8}l10 -4.6 10 4.6v5.2l-10 4.6 -10 -4.6z`} fill="#8A5B06" /><Ellipse cx={39} cy={height - h - (n - 1) * step + 13} rx={5} ry={2.4} fill="#F2B22E" /></G>
    </Svg>
  );
}
