/**
 * The stage above the tabs. It belongs to Garaj and Araç and moves with their
 * scrolling as if it were the top of the page; on the other tabs it rests.
 */
import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { makeMutable, useAnimatedStyle } from 'react-native-reanimated';
import { useIsFocused } from 'expo-router';
import { Stage, garageLevel, useStage } from '@/scene/stage';
import { starterOf } from '@/scene/avatar';
import { serverNow, useSession } from '@/store/session';
import { useView } from '@/store/league';
import { CarOverlay } from './arac-overlay';
import { GarageOverlay } from './garaj-overlay';

/** How far the page on the screen has been scrolled. */
export const stageScroll = makeMutable(0);
export function useStageHeight(tab: 'garaj' | 'arac'): number {
  const { height } = useWindowDimensions();
  return Math.round(tab === 'garaj' ? Math.min(500, Math.max(400, height * 0.535)) : Math.min(410, Math.max(330, height * 0.44)));
}

export function StageLayer({ tab }: { tab: string | undefined }) {
  const v = useView();
  const focused = useIsFocused();
  const here = tab === 'garaj' || tab === 'arac';
  const tall = useStageHeight('garaj');
  const low = useStageHeight('arac');
  const h = tab === 'arac' ? low : tall;
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.min(Math.max(stageScroll.value, -60), h) }] }));
  useEffect(() => {
    if (here) useStage.getState().show({ scene: tab === 'garaj' ? 'garage' : 'studio', ...(tab === 'garaj' ? { focus: null } : {}) });
    useStage.getState().show({ live: here && focused });
    stageScroll.value = 0;
  }, [here, tab, focused]);
  const round = v.rounds[v.round - 1];
  const hour = new Date(serverNow()).getHours();
  const look = useSession((s) => s.home?.avatar ?? null);
  // Selin worries when the car is hurt, and waves when there is something to open.
  const mood = v.me.results.some((r) => !r.seen) ? 2 : v.me.condition.some((c) => c < 60) ? 3 : 1;
  const no = v.me.drivers.find((d) => d.id === v.me.seats[0])?.no ?? 1;
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: h, overflow: 'hidden', pointerEvents: here ? 'box-none' : 'none' }, !here && { opacity: 0, top: -4000 }, move]}>
      <Stage team={v.me.key} car={v.me.car} sponsors={v.me.sponsors} no={no} level={garageLevel(v.me.facilities)} night={hour >= 19 || hour < 7} wet={round.rainChance > 0.55 && v.step > 0} left={`${starterOf(look)}_full`} right={`engineer_${mood}`} wall={String(v.table.indexOf(v.me.key) + 1)} touch={tab === 'arac'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'box-none' }]}>{tab === 'garaj' ? <GarageOverlay height={h} /> : tab === 'arac' ? <CarOverlay height={h} /> : null}</View>
    </Animated.View>
  );
}
