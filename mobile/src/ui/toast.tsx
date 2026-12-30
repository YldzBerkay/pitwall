import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { haptic } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { C } from '@/theme';
import { T } from './text';

type Kind = 'plain' | 'good' | 'bad';
const useToast = create<{ n: number; text: string; kind: Kind }>(() => ({ n: 0, text: '', kind: 'plain' }));
/** One short sentence at the bottom. A new one replaces the old one. */
export const say = (text: string, kind: Kind = 'plain'): void => {
  if (!text) return;
  if (kind === 'bad') { haptic.error(); sfx.play('olmaz'); }
  if (kind === 'good') haptic.success();
  useToast.setState((s) => ({ n: s.n + 1, text, kind }));
};
export function Toasts() {
  const { n, text, kind } = useToast();
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => useToast.setState({ text: '' }), 2600 + text.length * 22);
    return () => clearTimeout(t);
  }, [n, text]);
  if (!text) return null;
  return (
    <View style={{ position: 'absolute', left: 16, right: 16, bottom: bottom + 78, alignItems: 'center', pointerEvents: 'none' }}>
      <Animated.View key={n} entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(150)} accessibilityLiveRegion="polite" style={{ maxWidth: 480, backgroundColor: C.ink, borderLeftWidth: 5, borderLeftColor: kind === 'bad' ? '#FF6A55' : kind === 'good' ? '#3CCB84' : '#8F9298', paddingHorizontal: 15, paddingVertical: 12, borderRadius: 6 }}>
        <T v="small" c="#FFFFFF" style={{ fontSize: 14, lineHeight: 19 }}>{text}</T>
      </Animated.View>
    </View>
  );
}
