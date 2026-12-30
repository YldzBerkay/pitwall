/** Three cars from the grid, for the first screen. */
import { Image, View, useWindowDimensions } from 'react-native';
import { CAR_STILL } from './assets';

/** How much of its width the group is tall. */
export const LINEUP_TALL = 0.62;
export function Lineup({ scale = 1 }: { scale?: number }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width, 560) * scale;
  return (
    <View style={{ flex: 1, minHeight: w * LINEUP_TALL, marginHorizontal: -24, pointerEvents: 'none' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {(['kestrel', 'solaris', 'vespera'] as const).map((k, i) => CAR_STILL[k] ? <Image key={k} source={CAR_STILL[k]} resizeMode="contain" style={{ position: 'absolute', width: w * (0.78 + i * 0.17), height: w * (0.78 + i * 0.17) * 0.5, right: -w * 0.1 + (2 - i) * w * 0.15, bottom: (2 - i) * w * 0.15 - 14 }} /> : null)}
    </View>
  );
}
