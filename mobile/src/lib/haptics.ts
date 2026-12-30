/** What the phone does under the finger. Every kind means one thing, everywhere. */
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSession } from '@/store/session';

const go = (fn: () => Promise<void>) => () => {
  if (Platform.OS === 'web' || !useSession.getState().settings.haptics) return;
  void fn().catch(() => undefined);
};
const hit = (style: Haptics.ImpactFeedbackStyle) => go(() => Haptics.impactAsync(style));
export const haptic = {
  /** a choice among several */
  select: hit(Haptics.ImpactFeedbackStyle.Light),
  /** a button that does something */
  press: hit(Haptics.ImpactFeedbackStyle.Medium),
  light: hit(Haptics.ImpactFeedbackStyle.Light),
  /** metal on metal: a nut, a latch, a light */
  rigid: hit(Haptics.ImpactFeedbackStyle.Rigid),
  heavy: hit(Haptics.ImpactFeedbackStyle.Heavy),
  success: go(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: go(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: go(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  /** the guns of a pit stop: on, off, and away */
  pit: () => { haptic.rigid(); setTimeout(haptic.rigid, 420); setTimeout(haptic.heavy, 1500); },
};
