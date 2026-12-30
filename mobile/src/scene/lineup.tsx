/** Three cars from the grid, for the first screen. */
import { Image, View, useWindowDimensions } from 'react-native';
import { CAR_STILL } from './assets';

export function Lineup() {
  const { width } = useWindowDimensions();
  const w = Math.min(width, 560);
  return (
    <View style={{ flex: 1, minHeight: 190, marginHorizontal: -24, pointerEvents: 'none' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {(['kestrel', 'solaris', 'vespera'] as const).map((k, i) => CAR_STILL[k] ? <Image key={k} source={CAR_STILL[k]} resizeMode="contain" style={{ position: 'absolute', width: w * (0.62 + i * 0.16), height: w * (0.62 + i * 0.16) * 0.5, right: -w * 0.06 + (2 - i) * w * 0.16, bottom: (2 - i) * w * 0.105 - 12 }} /> : null)}
    </View>
  );
}
