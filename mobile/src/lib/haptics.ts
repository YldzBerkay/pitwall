import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSession } from '@/store/session';

const go = (fn: () => Promise<void>) => () => {
  if (Platform.OS === 'web' || !useSession.getState().settings.haptics) return;
  void fn().catch(() => undefined);
};
export const haptic = {
  light: go(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  heavy: go(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  select: go(() => Haptics.selectionAsync()),
  success: go(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: go(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
