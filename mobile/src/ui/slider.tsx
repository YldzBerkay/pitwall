/** A setting from 0 to 100 with the band the engineer can name. */
import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { C, F, useTheme } from '@/theme';
import { T } from './text';

export function Slider({ label, ends, value, band, onChange, onDone, disabled }: { label: string; ends: [string, string]; value: number; band: [number, number]; onChange: (n: number) => void; onDone: (n: number) => void; disabled?: boolean }) {
  const t = useTheme();
  const [w, setW] = useState(1);
  const move = (x: number, end: boolean) => {
    const n = Math.max(0, Math.min(100, Math.round((x / w) * 100)));
    if (n !== value) {
      if (n % 5 === 0) haptic.select();
      onChange(n);
    }
    if (end) onDone(n);
  };
  const pan = Gesture.Pan().enabled(!disabled).activeOffsetX([-6, 6]).failOffsetY([-14, 14]).onUpdate((e) => runOnJS(move)(e.x, false)).onEnd((e) => runOnJS(move)(e.x, true));
  const tap = Gesture.Tap().enabled(!disabled).onEnd((e) => runOnJS(move)(e.x, true));
  const inside = value >= band[0] && value <= band[1];
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T v="h3">{label}</T>
        <T c={inside ? C.ink2 : C.bad} style={{ fontFamily: inside ? F.text : F.bold, fontSize: 14, lineHeight: 18 }}>{inside ? 'Doğru aralıkta' : 'Aralığın dışında'}</T>
      </View>
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <View
          onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={`${label}, mühendis ${band[0]} ile ${band[1]} arası diyor`} accessibilityValue={{ min: 0, max: 100, now: value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => { const n = Math.max(0, Math.min(100, value + (e.nativeEvent.actionName === 'increment' ? 2 : -2))); onChange(n); onDone(n); }}
          style={{ height: 44, justifyContent: 'center', opacity: disabled ? 0.55 : 1 }}
        >
          <View style={{ height: 6, backgroundColor: C.line }} />
          <View style={{ position: 'absolute', left: `${band[0]}%`, width: `${Math.max(1.5, band[1] - band[0])}%`, height: 20, backgroundColor: t.pale }} />
          <View style={{ position: 'absolute', left: `${value}%`, marginLeft: -8, width: 16, height: 34, borderRadius: 3, backgroundColor: inside ? C.ink : C.bad }} />
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="cell" c={C.ink2}>{ends[0]}</T><T v="cell" c={C.ink2}>{ends[1]}</T></View>
    </View>
  );
}
