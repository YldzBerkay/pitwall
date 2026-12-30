/**
 * The 3D stage: the garage, the studio and the road, with this player's car.
 * There is one for the whole app, so moving between Garaj and Araç does not
 * load anything twice. Screens only say what they want to see.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { FACILITIES, brandOf, phaseOf, teamInfo } from '@pitwall/shared';
import type { Car, FacilityKey, PartKey, SponsorDeal, ZoneKey } from '@pitwall/shared';
import { create } from 'zustand';
import { useSession } from '@/store/session';
import { themeOf } from '@/theme';
import { Page } from './web';
import type { PageHandle } from './web';
import { figureOf, hand } from './pixels';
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
  show: (s: Partial<Pick<StageStore, 'scene' | 'focus' | 'aero' | 'live'>>) => void;
  fitPart: (part: PartKey, phase: number) => void;
}
export const useStage = create<StageStore>()((set) => ({
  scene: 'garage', focus: null, fit: null, aero: 'corner', live: true, anchors: null,
  show: (s) => set(s),
  fitPart: (part, phase) => set((x) => ({ fit: { part, phase, n: (x.fit?.n ?? 0) + 1 } })),
}));

/** Where the game's advertising places lie on the model. */
const ZONES: Record<ZoneKey, string[]> = { sidepod: ['sidepodL', 'sidepodR'], nose: ['noseTop'], rearWing: ['rearWingMain'], engineCover: ['engineCoverL', 'engineCoverR'], frontWing: ['frontWingFlap'], halo: ['halo'], endplate: ['rearWingEndplateL', 'rearWingEndplateR'], mirrors: ['mirrors'] };

export const garageLevel = (f: Record<FacilityKey, number>): number => Math.max(1, Math.min(5, 1 + Math.floor(FACILITIES.reduce((s, k) => s + f[k], 0) / 4)));

export function carMessage(team: string, car: Car, sponsors: Partial<Record<ZoneKey, SponsorDeal>>, no: number) {
  const t = teamInfo(team);
  const zones: Record<string, { text: string; bg: string; fg: string } | null> = {};
  for (const [zone, names] of Object.entries(ZONES) as [ZoneKey, string[]][]) {
    const d = sponsors[zone];
    const b = d ? brandOf(d.brand) : null;
    for (const n of names) zones[n] = b ? { text: b.name, bg: b.bg, fg: b.fg } : null;
  }
  return {
    type: 'car', colors: { primary: t.primary, secondary: t.secondary, accent: t.accent }, pattern: t.livery, number: no, tyre: 'medium', helmet: { base: t.primary, accent: t.accent }, sponsors: zones,
    parts: Object.fromEntries(Object.entries(car).map(([k, p]) => [k, phaseOf(p.level)])),
  };
}

export function Stage({ team, car, sponsors, no, level, night, wet, wall, left, right, style, touch }: { left: string; right: string; wall: string; team: string; car: Car; sponsors: Partial<Record<ZoneKey, SponsorDeal>>; no: number; level: number; night: boolean; wet: boolean; style?: StyleProp<ViewStyle>; touch?: boolean }) {
  const page = useRef<PageHandle>(null);
  const [ready, setReady] = useState(false);
  const { scene, focus, fit, aero, live } = useStage();
  const calm = useSession((s) => s.settings.calm);
  const message = useMemo(() => carMessage(team, car, sponsors, no), [team, car, sponsors, no]);
  const send = (m: object) => page.current?.send(m);
  const key = JSON.stringify(message);
  const fitted = useRef(0);
  useEffect(() => { if (ready) send({ type: 'scene', scene, garageLevel: level, time: night ? 'night' : 'day', wet, wall }); }, [ready, scene, level, night, wet, wall]);
  useEffect(() => { if (ready) send(JSON.parse(key) as object); }, [ready, key]);
  // The two who stand beside the car: the player on the left, Selin on the right.
  useEffect(() => {
    if (!ready || scene !== 'garage') return;
    let on = true;
    void Promise.all([figureOf(left, team, 0.5), figureOf(right, team, 0.47)]).then(([a, b]) => { if (on) send({ type: 'people', left: a, right: b }); });
    return () => { on = false; };
  }, [ready, scene, team, left, right]);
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
    <View style={[{ backgroundColor: themeOf(team).main }, style]}>
      <Page
        ref={page} page={STAGE_PAGE} touch={touch} label={`${teamInfo(team).name} aracı`} style={StyleSheet.absoluteFill}
        onMessage={(m) => {
          if (m.type === 'ready') setReady(true);
          if (m.type === 'anchors') useStage.setState({ anchors: m as Anchors });
          if (m.type === 'need') hand(m.names, send);
        }}
      />
      {!ready && (
        <Animated.View exiting={FadeOut.duration(350)} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: '66%', backgroundColor: themeOf(team).floor }} />
          {CAR_STILL[team] && <Image source={CAR_STILL[team]} style={{ position: 'absolute', left: '-14%', right: '-4%', bottom: '-2%', height: '69%', width: undefined }} resizeMode="contain" />}
        </Animated.View>
      )}
    </View>
  );
}
