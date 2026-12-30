/**
 * Living people: a presenter who talks, three drivers who cheer, somebody who
 * breathes and looks about. The page is only opened where people are the
 * point; until they are there, the still picture stands in the same place.
 */
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { teamInfo } from '@pitwall/shared';
import type { RaceResultRow } from '@pitwall/shared';
import { useIsFocused } from 'expo-router';
import { useSession } from '@/store/session';
import { useTheme } from '@/theme';
import { useBleed, useColumn } from '@/ui/layout';
import { PEOPLE_PAGE } from './assets';
import { Desk } from './desk';
import { hand } from './pixels';
import { Podium } from './podium';
import { Person } from './portrait';
import { Page } from './web';
import type { PageHandle } from './web';
import type { ReactNode } from 'react';

export const coloursOf = (team: string) => {
  const t = teamInfo(team);
  return { primary: t.primary, secondary: t.secondary, accent: t.accent };
};

function Live({ scene, more, still, style, label }: { scene: object; /** sent whenever it changes, without building the scene anew */ more?: object; still: ReactNode; style?: StyleProp<ViewStyle>; label: string }) {
  const page = useRef<PageHandle>(null);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const calm = useSession((s) => s.settings.calm);
  const focused = useIsFocused();
  const send = (m: object) => page.current?.send(m);
  const key = JSON.stringify(scene);
  const extra = JSON.stringify(more ?? null);
  useEffect(() => { if (ready) send({ ...(JSON.parse(key) as object), calm }); }, [ready, key, calm]);
  useEffect(() => { if (ready && shown && extra !== 'null') send(JSON.parse(extra) as object); }, [ready, shown, extra]);
  useEffect(() => { if (ready) send({ type: focused && !calm ? 'play' : 'pause' }); }, [ready, focused, calm]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => send({ type: s === 'active' && !useSession.getState().settings.calm ? 'play' : 'pause' }));
    return () => sub.remove();
  }, []);
  if (!PEOPLE_PAGE) return <View style={style}>{still}</View>;
  return (
    <View style={style} accessible accessibilityLabel={label}>
      <Page
        ref={page} page={PEOPLE_PAGE} touch={false} label={label} style={StyleSheet.absoluteFill}
        onMessage={(m) => {
          if (m.type === 'ready') { setReady(true); setShown(false); }
          if (m.type === 'need') hand(m.names, send);
          if (m.type === 'shown') setShown(true);
        }}
      />
      {!shown && <Animated.View exiting={FadeOut.duration(260)} style={[StyleSheet.absoluteFill, { overflow: 'hidden', justifyContent: 'flex-end' }]}>{still}</Animated.View>}
    </View>
  );
}

/** Defne and Kerem at work. `talking`: who has the word. */
export function LiveDesk({ mood, talking, height }: { mood: 'neutral' | 'excited' | 'serious'; talking: 'p1' | 'p2' | null; height: number }) {
  const t = useTheme();
  const width = useColumn();
  // The desk reaches both edges of the wall, under the island too.
  const { marginLeft } = useBleed(0);
  return (
    <Live
      label="Defne ve Kerem yayın masasında" style={{ height, marginLeft: marginLeft - 16, marginRight: -16 }} scene={{ type: 'scene', scene: 'desk', mood, colors: { primary: t.floor, secondary: '#FFFFFF', accent: t.accent } }} more={{ type: 'speaker', who: talking }}
      still={<View style={{ paddingHorizontal: 16 }}><Desk mood={mood} width={Math.min(width, 560, height / 0.52)} /></View>}
    />
  );
}

/** The three on the steps, each cheering in their own time. */
export function LivePodium({ rows, height }: { rows: RaceResultRow[]; height: number }) {
  return <Live label={rows.map((r, i) => `${i + 1}. ${r.driver}`).join(', ')} style={{ height }} scene={{ type: 'scene', scene: 'podium', drivers: rows.map((r) => ({ id: r.face, colors: coloursOf(r.team) })) }} still={<Podium rows={rows} plain />} />;
}

/** One person, from the shoes, the belt or the shoulders up. */
export function LivePerson({ id, team, clip = 'idle_a', frame = 'half', width, height, style }: { id: string; team: string | null; clip?: string; frame?: 'bust' | 'half' | 'full'; width: number; height: number; style?: StyleProp<ViewStyle> }) {
  const colors = team ? coloursOf(team) : { primary: '#5E6064', secondary: '#C9CBCD', accent: '#FFFFFF' };
  return <Live label="Karakter" style={[{ width, height }, style]} scene={{ type: 'scene', scene: 'person', id, colors, clip, frame }} still={<View style={{ alignItems: 'center' }}><Person id={id} team={team} width={Math.min(width, height * 0.82)} /></View>} />;
}
