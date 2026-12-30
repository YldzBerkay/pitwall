/**
 * The 3D stage: the garage, the studio and the road, with this player's car.
 * There is one for the whole app, so moving between Garaj and Araç does not
 * load anything twice. Screens only say what they want to see.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { FACILITIES, brandOf, lookOf, phaseOf, teamInfo } from '@pitwall/shared';
import type { Car, FacilityKey, Look, PartKey, SponsorDeal, ZoneKey } from '@pitwall/shared';
import { create } from 'zustand';
import { useSession } from '@/store/session';
import { themeOf } from '@/theme';
import { Page } from './web';
import type { PageHandle } from './web';
import { hand } from './pixels';
import { CAR_STILL, STAGE_PAGE } from './assets';

interface Spot { x: number; y: number; h?: number }
/** Shares of the stage's width and height, told by the page. */
export interface Anchors { left?: Spot; right?: Spot; parts?: Partial<Record<PartKey, Spot>> }
interface StageStore {
  scene: 'garage' | 'studio' | 'track';
  focus: PartKey | null;
  /** A part that has just been finished: the page fits it with a small show. */
  fit: { part: PartKey; phase: number; n: number } | null;
  aero: 'corner' | 'straight';
  live: boolean;
  anchors: Anchors | null;
  /** Where the line to the part in focus starts, as shares of the stage: from `y` up to `up`, then to the part. */
  pointer: { part: PartKey; x: number; y: number; up: number } | null;
  show: (s: Partial<Pick<StageStore, 'scene' | 'focus' | 'aero' | 'live' | 'pointer'>>) => void;
  fitPart: (part: PartKey, phase: number) => void;
}
export const useStage = create<StageStore>()((set) => ({
  scene: 'garage', focus: null, fit: null, aero: 'corner', live: true, anchors: null, pointer: null,
  show: (s) => set(s),
  fitPart: (part, phase) => set((x) => ({ fit: { part, phase, n: (x.fit?.n ?? 0) + 1 } })),
}));

/** Where the game's advertising places lie on the model. */
const ZONES: Record<ZoneKey, string[]> = { sidepod: ['sidepodL', 'sidepodR'], nose: ['noseTop'], rearWing: ['rearWingMain'], engineCover: ['engineCoverL', 'engineCoverR'], frontWing: ['frontWingFlap'], halo: ['halo'], endplate: ['rearWingEndplateL', 'rearWingEndplateR'], mirrors: ['mirrors'] };

export const garageLevel = (f: Record<FacilityKey, number>): number => Math.max(1, Math.min(5, 1 + Math.floor(FACILITIES.reduce((s, k) => s + f[k], 0) / 4)));

export type Decal = { text: string; bg: string; fg: string };
/** The car as the page wants it. `show` puts something on one place that is not signed yet. */
export function carMessage(team: string, car: Car, sponsors: Partial<Record<ZoneKey, SponsorDeal>>, no: number, paint?: Look | null, show?: { zone: ZoneKey; decal: Decal }) {
  const t = lookOf(team, paint);
  const zones: Record<string, { text: string; bg: string; fg: string } | null> = {};
  for (const [zone, names] of Object.entries(ZONES) as [ZoneKey, string[]][]) {
    const d = sponsors[zone];
    const b = d ? brandOf(d.brand) : null;
    for (const n of names) zones[n] = show?.zone === zone ? show.decal : b ? { text: b.name, bg: b.bg, fg: b.fg } : null;
  }
  return {
    type: 'car', colors: { primary: t.primary, secondary: t.secondary, accent: t.accent }, pattern: t.pattern, number: no, tyre: 'medium', helmet: { base: t.primary, accent: t.accent }, sponsors: zones,
    parts: Object.fromEntries(Object.entries(car).map(([k, p]) => [k, phaseOf(p.level)])),
  };
}

/** Who stands beside the car, by their name in the cast, and what they are doing. */
export interface Someone { id: string; clip?: string }
/** More hands in a bigger garage. */
const CREW = [0, 2, 2, 2, 3, 3];

export function Stage({ work, onWork, team, car, paint, sponsors, no, level, night, wet, wall, left, right, insets, style, touch }: { /** the parts somebody works on right now, with commas */ work?: string; /** an air gun runs for so many seconds */ onWork?: (seconds: number) => void; /** shares of the garage the words over it take */ insets?: { top: number; bottom: number; left: number; right: number }; left: Someone; right: Someone; wall: string; team: string; car: Car; paint?: Look | null; sponsors: Partial<Record<ZoneKey, SponsorDeal>>; no: number; level: number; night: boolean; wet: boolean; style?: StyleProp<ViewStyle>; touch?: boolean }) {
  const page = useRef<PageHandle>(null);
  // Counts how often the page has started: the system may take it away and it comes back empty.
  const [ready, setReady] = useState(0);
  const [shown, setShown] = useState(false);
  const { scene, focus, fit, aero, live, pointer } = useStage();
  const calm = useSession((s) => s.settings.calm);
  const message = useMemo(() => carMessage(team, car, sponsors, no, paint), [team, car, sponsors, no, paint]);
  const send = (m: object) => page.current?.send(m);
  const key = JSON.stringify(message);
  const fitted = useRef(0);
  const room = insets && JSON.stringify(insets);
  useEffect(() => { if (ready) send({ type: 'scene', scene, garageLevel: level, time: night ? 'night' : 'day', wet, wall, ...(scene === 'garage' && room ? { insets: JSON.parse(room) as object } : {}) }); }, [ready, scene, level, night, wet, wall, room]);
  useEffect(() => { if (ready) send(JSON.parse(key) as object); }, [ready, key]);
  // The two who stand beside the car: the player on the left, Selin on the right.
  useEffect(() => {
    if (ready) send({ type: 'people', left: { id: left.id, clip: left.clip }, right: { id: right.id, clip: right.clip }, crew: CREW[level] ?? 1, work: work ? work.split(',') : [] });
  }, [ready, left.id, left.clip, right.id, right.clip, level, work]);
  useEffect(() => { if (ready) send({ type: 'pointer', ...pointer }); }, [ready, pointer]);
  useEffect(() => { if (ready) send({ type: 'focus', part: focus }); }, [ready, focus, scene]);
  useEffect(() => { if (ready) send({ type: 'aero', mode: aero }); }, [ready, aero]);
  useEffect(() => {
    if (!ready || !fit || fit.n === fitted.current) return;
    fitted.current = fit.n;
    send({ type: 'fit', part: fit.part, phase: fit.phase });
  }, [ready, fit]);
  useEffect(() => { if (ready) send({ type: live && !calm ? 'play' : 'pause' }); }, [ready, live, calm]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => send({ type: s === 'active' && useStage.getState().live && !useSession.getState().settings.calm ? 'play' : 'pause' }));
    return () => sub.remove();
  }, []);
  return (
    <View style={[{ backgroundColor: themeOf(team, paint).main, /* a finger on the garage scrolls the page under it */ pointerEvents: touch ? 'auto' : 'none' }, style]}>
      <Page
        ref={page} page={STAGE_PAGE} touch={touch} label={`${teamInfo(team).name} aracı`} style={StyleSheet.absoluteFill}
        onMessage={(m) => {
          if (m.type === 'ready') setReady((n) => n + 1);
          if (m.type === 'anchors') {
            useStage.setState({ anchors: m as Anchors });
            setShown(true);
          }
          if (m.type === 'need') hand(m.names, send);
          if (m.type === 'work') onWork?.(Number(m.seconds));
        }}
      />
      {/* Stands until the car wears this team's colours and the camera has come to rest. */}
      {!shown && (
        <Animated.View exiting={FadeOut.duration(350)} style={[StyleSheet.absoluteFill, { pointerEvents: 'none', overflow: 'hidden', /* the page underneath still shows the car it starts with */ backgroundColor: themeOf(team, paint).main }]}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: '66%', backgroundColor: themeOf(team, paint).floor }} />
          {CAR_STILL[team] && <Image source={CAR_STILL[team]} style={{ position: 'absolute', left: '-14%', width: '118%', bottom: '-2%', height: '69%' }} resizeMode="contain" />}
        </Animated.View>
      )}
    </View>
  );
}
