/** Upright, sideways, or as the phone is held. A phone with its own lock on can still be told here. */
import { Platform } from 'react-native';

export type Turn = 'auto' | 'tall' | 'wide';
export async function holdScreen(turn: Turn): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const o = await import('expo-screen-orientation');
    if (turn === 'auto') await o.lockAsync(o.OrientationLock.DEFAULT);
    else await o.lockAsync(turn === 'tall' ? o.OrientationLock.PORTRAIT_UP : o.OrientationLock.LANDSCAPE);
  } catch {
    // An older build without the module simply follows the phone.
  }
}
