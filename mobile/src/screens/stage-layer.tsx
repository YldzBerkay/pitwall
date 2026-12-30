/**
 * The stage above the tabs. It belongs to Garaj and Araç. Upright it moves
 * with their scrolling as if it were the top of the page; sideways it stands
 * still beside the rail, as tall as the screen. On the other tabs it rests.
 */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { makeMutable, useAnimatedStyle } from 'react-native-reanimated';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stage, garageLevel, useStage } from '@/scene/stage';
import { starterOf } from '@/scene/avatar';
import { sfx } from '@/lib/sfx';
import { serverNow, useSession } from '@/store/session';
import { useView } from '@/store/league';
import { ColumnContext, columnsOf, useLayout } from '@/ui/layout';
import { CarOverlay } from './arac-overlay';
import { GarageOverlay, garageRoom } from './garaj-overlay';
import { RAIL_H } from './hooks';

/** How far the page on the screen has been scrolled. */
export const stageScroll = makeMutable(0);
export interface StageBox { wide: boolean; left: number; width: number; height: number }
export function useStageBox(tab: 'garaj' | 'arac'): StageBox {
  const l = useLayout();
  if (l.wide) return { wide: true, left: l.rail, width: columnsOf(l, true, STAGE_SHARE).head, height: l.height };
  return { wide: false, left: 0, width: l.width, height: Math.round(tab === 'garaj' ? Math.max(430, l.height - BAR - Math.max(l.bottom, 10) - RAIL_H) : Math.min(400, Math.max(296, l.height * 0.345) + Math.min(l.top, 40))) };
}
/** Height of the way between the places, the home indicator's strip not counted. */
export const BAR = 58;
/** Sideways the scene takes a little more than half of what the rail leaves. */
export const STAGE_SHARE = 0.52;

export function StageLayer({ tab }: { tab: string | undefined }) {
  const v = useView();
  const focused = useIsFocused();
  const here = tab === 'garaj' || tab === 'arac';
  const garage = useStageBox('garaj');
  const studio = useStageBox('arac');
  const box = tab === 'arac' ? studio : garage;
  const h = box.height;
  const room = garageRoom(garage.width, garage.height, Math.max(useSafeAreaInsets().top, 6));
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.min(Math.max(stageScroll.value, -60), h) }] }));
  useEffect(() => {
    if (here) useStage.getState().show({ scene: tab === 'garaj' ? 'garage' : 'studio', ...(tab === 'garaj' ? { focus: null } : {}) });
    useStage.getState().show({ live: here && focused });
  }, [here, tab, focused]);
  const round = v.rounds[v.round - 1];
  const hour = new Date(serverNow()).getHours();
  const look = useSession((s) => s.home?.avatar ?? null);
  // Selin worries when the car is hurt, and waves when there is something to open.
  const mood = v.me.results.some((r) => !r.seen) ? 'wave' : v.me.condition.some((c) => c < 60) ? 'worry' : 'idle_tablet';
  // Whoever works on the car stands beside it.
  const work = v.me.jobs.map((j) => (j.kind === 'part' ? j.part! : j.kind === 'engine' ? 'powerUnit' : j.kind === 'repair' || j.kind === 'crew' ? 'suspension' : '')).filter((k, i, all) => k && all.indexOf(k) === i).slice(0, 2).join(',');
  const inside = tab === 'garaj' && focused;
  useEffect(() => { sfx.bed('garaj', inside ? 1 : 0); return () => sfx.bed('garaj', 0); }, [inside]);
  // While somebody works there is a tool to be heard now and then.
  useEffect(() => {
    if (!inside || !work) return;
    const timer = setInterval(() => { if (Math.random() < 0.6) sfx.one('tornavida1', 'tornavida2', 'tornavida3', 'anahtar'); }, 5200);
    return () => clearInterval(timer);
  }, [inside, work]);
  const no = v.me.drivers.find((d) => d.id === v.me.seats[0])?.no ?? 1;
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: box.left, width: box.width, height: h, overflow: 'hidden', pointerEvents: here ? 'box-none' : 'none' }, !here && { opacity: 0, top: -4000 }, move]}>
      <Stage work={work} onWork={(sec) => { if (tab === 'garaj') sfx.play(sec > 1 ? 'sok1' : 'sok2'); }} team={v.me.key} car={v.me.car} paint={v.me.look} sponsors={v.me.sponsors} no={no} level={garageLevel(v.me.facilities)} night={hour >= 19 || hour < 7} wet={round.rainChance > 0.55 && v.step > 0} left={{ id: starterOf(look) }} right={{ id: 'e1', clip: mood }} wall="" insets={tab === 'garaj' ? { top: room.top, bottom: room.bottom, left: 0, right: 0 } : undefined} touch={tab === 'arac'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'box-none' }]}><ColumnContext.Provider value={{ side: 'head', width: box.width }}>{tab === 'garaj' ? <GarageOverlay height={h} /> : tab === 'arac' ? <CarOverlay height={h} /> : null}</ColumnContext.Provider></View>
    </Animated.View>
  );
}
