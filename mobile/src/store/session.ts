/** Who is playing, on this phone. Only the key to the account and the settings are kept here; the game lives on the server. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Answer } from '@/api/client';
import { get as ask, post, useToken as setToken, whenSignedOut } from '@/api/client';
import type { AuthBody, Card, Home } from '@/api/types';
import type { Turn } from '@/lib/turn';

interface Settings { sound: boolean; voice: boolean; haptics: boolean; calm: boolean; notify: boolean; /** how the screen is held */ turn: Turn }
interface Session {
  ready: boolean;
  /** This phone's own secret: the guest account hangs on it. */
  secret: string | null;
  /** The name of the guest account of this phone: after signing out, "Oyna" leads back to it. */
  guest: string | null;
  token: string | null;
  home: Home | null;
  /** Server clock minus phone clock. */
  drift: number;
  /** The league on the screen. */
  current: string | null;
  /** The seat was given to a bot while the player was away; said once, then forgotten. */
  dropped: boolean;
  settings: Settings;
  /** Things that are shown once. */
  seen: string[];
  startAsGuest: (name: string) => Promise<Answer<AuthBody>>;
  signIn: (email: string, password: string) => Promise<Answer<AuthBody>>;
  register: (email: string, password: string, name: string) => Promise<Answer<AuthBody>>;
  signOut: () => void;
  refresh: () => Promise<Answer<Home>>;
  open: (id: string | null) => void;
  setJeton: (n: number) => void;
  set: (s: Partial<Settings>) => void;
  mark: (key: string) => void;
}

const random = (): string => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const n = new Uint8Array(48);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(n);
  else for (let i = 0; i < n.length; i++) n[i] = Math.floor(Math.random() * 256);
  return Array.from(n, (x) => abc[x % abc.length]).join('');
};

export const useSession = create<Session>()(
  persist(
    (set, get) => {
      const enter = (r: Answer<AuthBody>): Answer<AuthBody> => {
        if (r.ok) {
          setToken(r.data.token);
          set({ token: r.data.token });
        }
        return r;
      };
      return {
        ready: false, secret: null, guest: null, token: null, home: null, drift: 0, current: null, dropped: false, settings: { sound: true, voice: false, haptics: true, calm: false, notify: true, turn: 'auto' }, seen: [],
        startAsGuest: async (name) => {
          const secret = get().secret ?? random();
          set({ secret });
          const r = enter(await post<AuthBody>('/auth/guest', { secret, nicknameBase: name }));
          if (r.ok) set({ guest: r.data.user.nicknameBase });
          return r;
        },
        signIn: async (email, password) => enter(await post<AuthBody>('/auth/password/login', { email: email.trim(), password })),
        register: async (email, password, name) => enter(await post<AuthBody>('/auth/password/register', { email: email.trim(), password, nicknameBase: name })),
        signOut: () => {
          setToken(null);
          set({ token: null, home: null, current: null });
        },
        refresh: async () => {
          const t0 = Date.now();
          const r = await ask<Home>('/home');
          if (r.ok) {
            const was = get().current;
            const still = r.data.leagues.some((l: Card) => l.id === was);
            set({ dropped: get().dropped || (!!was && !still), home: r.data, drift: r.data.now - (t0 + Date.now()) / 2, current: still ? get().current : r.data.leagues[0]?.id ?? null });
          }
          return r;
        },
        open: (current) => set({ current }),
        setJeton: (jeton) => set((s) => (s.home ? { home: { ...s.home, profile: { ...s.home.profile, jeton } } } : {})),
        set: (x) => set((s) => ({ settings: { ...s.settings, ...x } })),
        mark: (key) => set((s) => (s.seen.includes(key) ? {} : { seen: [...s.seen, key] })),
      };
    },
    {
      name: 'pitwall-v2', storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ secret, guest, token, current, settings, seen }) => ({ secret, guest, token, current, settings, seen }),
      // A setting that is new in this version takes its usual value.
      merge: (kept, fresh) => ({ ...fresh, ...(kept as Partial<Session>), settings: { ...fresh.settings, ...((kept as Partial<Session> | undefined)?.settings ?? {}) } }),
      onRehydrateStorage: () => (s) => {
        setToken(s?.token ?? null);
        useSession.setState({ ready: true });
      },
    },
  ),
);
whenSignedOut(() => useSession.getState().signOut());
/** Server time now, in milliseconds. */
export const serverNow = (): number => Date.now() + useSession.getState().drift;
