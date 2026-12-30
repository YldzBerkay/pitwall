/**
 * The lobby's picture: the pit lane at night, one garage after the other, and
 * somebody at every door. The page draws it, moves the camera under the finger
 * and says in front of which garage it stands; words and buttons are ours.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { lookOf, phaseOf, teamInfo } from '@pitwall/shared';
import type { Car, Look, Strength } from '@pitwall/shared';
import { useIsFocused } from 'expo-router';
import { useSession } from '@/store/session';
import { C } from '@/theme';
import { STAGE_PAGE } from './assets';
import { hand } from './pixels';
import { Page } from './web';
import type { PageHandle } from './web';

export interface PitGarage { /** stays the same while the garage does */ key: string; team: string | null; kind: 'mine' | Strength | 'empty' | 'locked'; sign: string; /** the car as it is, for a garage of one's own */ car?: Car; paint?: Look | null; no?: number }

/** Who speaks for a team at its door: always the same person. */
const FACE: Record<string, string> = { kestrel: 's01', vespera: 's09', rheinwerk: 's12', solaris: 's15', nordlys: 's02', montclair: 's18', albion: 's04', kitsune: 's14', erguvan: 's05', prairie: 's16', jaguare: 's19' };
const NO: Record<string, number> = { kestrel: 7, vespera: 16, rheinwerk: 44, solaris: 21, nordlys: 9, montclair: 33, albion: 88, kitsune: 5, erguvan: 61, prairie: 12, jaguare: 27 };

const wordFor = (g: PitGarage) => {
  const base = { key: g.key, kind: g.kind, sign: g.team ? g.sign.toUpperCase() : g.sign.toLocaleUpperCase('tr') };       // ALBION, but SENİN LİGİN
  if (!g.team) return base;
  const t = teamInfo(g.team);
  const look = lookOf(g.team, g.paint);
  return { ...base, primary: t.primary, secondary: t.secondary, accent: t.accent, pattern: t.livery, ...(g.paint ? { paint: look } : {}), number: g.no ?? NO[g.team] ?? 1, person: g.kind === 'mine' ? 'e1' : FACE[g.team], ...(g.car ? { parts: Object.fromEntries(Object.entries(g.car).map(([k, p]) => [k, phaseOf(p.level)])) } : {}) };
};

export function PitScene({ garages, at, onAt, left = 0 }: { garages: PitGarage[]; at: number; onAt: (i: number) => void; /** share of the width the words take on a screen held sideways */ left?: number }) {
  const page = useRef<PageHandle>(null);
  const [ready, setReady] = useState(0);
  const [shown, setShown] = useState(false);
  const calm = useSession((s) => s.settings.calm);
  const focused = useIsFocused();
  const send = (m: object) => page.current?.send(m);
  const key = useMemo(() => JSON.stringify(garages.map(wordFor)), [garages]);
  const place = useRef(at);
  const tell = useRef(onAt);
  useEffect(() => { tell.current = onAt; });
  useEffect(() => { if (ready) send({ type: 'scene', scene: 'pit', insets: { left, right: 0, top: 0, bottom: 0 } }); }, [ready, left]);
  useEffect(() => { if (ready && key !== '[]') send({ type: 'pit', garages: JSON.parse(key) as object[], at: place.current, calm }); }, [ready, key, calm]);
  useEffect(() => {
    place.current = at;
    if (ready) send({ type: 'pit', at });
  }, [ready, at]);
  useEffect(() => { if (ready) send({ type: focused ? 'play' : 'pause' }); }, [ready, focused]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => send({ type: s === 'active' ? 'play' : 'pause' }));
    return () => sub.remove();
  }, []);
  // A phone that cannot draw the scene still gets its lobby: the words stand on the dark lane.
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 9000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <Page
        ref={page} page={STAGE_PAGE} before={`window.PITWALL_STAGE = { scene: 'pit' }; true;`} label={garages[at]?.sign ? `Pit yolu, ${garages[at].sign} garajının önü` : 'Pit yolu'} style={[StyleSheet.absoluteFill, { backgroundColor: C.lane }]}
        onMessage={(m) => {
          if (m.type === 'ready') { setShown(false); setReady((n) => n + 1); }
          if (m.type === 'need') hand(m.names, send);
          if (m.type !== 'pit') return;
          if (m.shown) setShown(true);
          else if (typeof m.at === 'number' && m.at !== place.current) tell.current(m.at);
        }}
      />
      {!shown && <Animated.View exiting={FadeOut.duration(520)} style={[StyleSheet.absoluteFill, { backgroundColor: C.lane, pointerEvents: 'none' }]} />}
    </>
  );
}
