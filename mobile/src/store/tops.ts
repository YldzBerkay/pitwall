/** Small pictures of the player's own paints from above, taken in the paint shop. The teams' own ones come with the app. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Look } from '@pitwall/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const topKey = (team: string, l: Look): string => [team, l.primary, l.secondary, l.accent, l.pattern].join('|');
export const useTops = create<{ all: Record<string, string>; keep: (team: string, look: Look, url: string) => void }>()(persist((set) => ({
  all: {},
  // Four garages at most: the last eight pictures are plenty.
  keep: (team, look, url) => set((s) => ({ all: Object.fromEntries([...Object.entries(s.all).filter(([k]) => k !== topKey(team, look)).slice(-7), [topKey(team, look), url]]) })),
}), { name: 'pitwall-boya', storage: createJSONStorage(() => AsyncStorage) }));
