/**
 * The picture behind the first screen: a pit lane in the evening, five lights,
 * and one team's car after the other. A still stands until the live scene is
 * ready, so nobody ever looks at an empty wall.
 */
import { useEffect, useRef, useState } from 'react';
import { AppState, Image, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { TEAMS } from '@pitwall/shared';
import { useSession } from '@/store/session';
import { themeOf } from '@/theme';
import { useLayout } from '@/ui/layout';
import { CAR_STILL, STAGE_PAGE, TITLE_POSTER } from './assets';
import { Page } from './web';
import type { PageHandle } from './web';

const FIRST = 'erguvan';
const EACH = 6200;

/** The start lights as our own drawing, for as long as the scene has not taken over. */
function Lights({ on }: { on: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 9, padding: 8, borderRadius: 6, backgroundColor: '#0B0B0D99' }}>
      {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: i < on ? '#FF3B2F' : '#3A1A18' }} />)}
    </View>
  );
}

export function TitleScene({ hold, onTeam }: { /** somebody is typing: the lights wait */ hold: boolean; onTeam: (key: string) => void }) {
  const l = useLayout();
  const calm = useSession((s) => s.settings.calm);
  const page = useRef<PageHandle>(null);
  const [live, setLive] = useState(false);
  const [team, setTeam] = useState(FIRST);
  const [lamp, setLamp] = useState(0);
  const mix = useSharedValue(1);
  const [ground, setGround] = useState<[string, string]>([themeOf(FIRST).night, themeOf(FIRST).night]);
  const flood = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(mix.value, [0, 1], ground) }));
  const send = (m: object) => page.current?.send(m);
  const turn = useRef(onTeam);
  useEffect(() => { turn.current = onTeam; });
  const change = (key: string) => {
    setTeam((old) => {
      setGround([themeOf(old).night, themeOf(key).night]);
      return key;
    });
    mix.value = 0;
    mix.value = withTiming(1, { duration: 600 });
    turn.current(key);
  };
  // Without the live scene the same story is told with the pictures at hand.
  useEffect(() => {
    if (live || hold || calm) return;
    let t = 0;
    const timer = setInterval(() => {
      t += 1;
      const step = t % 7;
      setLamp(step <= 5 ? step : 0);
      if (step === 6) setTeam((old) => {
        const next = TEAMS[(TEAMS.findIndex((x) => x.key === old) + 1) % TEAMS.length].key;
        setTimeout(() => change(next), 0);
        return old;
      });
    }, EACH / 7);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `change` only touches state
  }, [live, hold, calm]);
  useEffect(() => { if (live) send({ type: 'title', hold, calm }); }, [live, hold, calm]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => send({ type: s === 'active' ? 'play' : 'pause' }));
    return () => sub.remove();
  }, []);
  const insets = l.wide ? { left: l.left / l.width, right: l.right / l.width, top: 0, bottom: 0 } : { top: l.top / l.height, bottom: 0.2, left: 0, right: 0 };
  const poster = TITLE_POSTER[l.wide ? 'landscape' : 'portrait'];
  const w = l.wide ? l.width * 0.56 : l.width * 1.04;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, flood, { overflow: 'hidden' }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Page
        ref={page} page={STAGE_PAGE} touch={false} label="Pit yolu" style={StyleSheet.absoluteFill}
        onMessage={(m) => {
          if (m.type === 'ready') {
            send({ type: 'scene', scene: 'title', insets });
            send({ type: 'title', team: FIRST, hold, calm });
          }
          if (m.type === 'title') setLive(true);
          if (m.type === 'team' && typeof m.key === 'string') change(m.key);
        }}
      />
      {!live && (
        <Animated.View exiting={FadeOut.duration(500)} style={StyleSheet.absoluteFill}>
          <Animated.View style={[StyleSheet.absoluteFill, flood]} />
          {poster ? <Image source={poster} resizeMode="cover" style={StyleSheet.absoluteFill} /> : (
            <>
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: l.wide ? '30%' : '34%', backgroundColor: themeOf(team).night2 }} />
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: l.wide ? '30%' : '34%', height: l.height * (l.wide ? 0.36 : 0.2), backgroundColor: themeOf(team).board }} />
              <View style={{ position: 'absolute', top: l.height * (l.wide ? 0.07 : 0.31), left: l.wide ? l.width * 0.56 : 0, right: 0, alignItems: 'center' }}><Lights on={lamp} /></View>
              {CAR_STILL[team] && <Animated.Image key={team} source={CAR_STILL[team]} resizeMode="contain" style={{ position: 'absolute', left: l.wide ? l.width * 0.04 : -l.width * 0.02, bottom: l.height * (l.wide ? 0.08 : 0.22), width: w, height: w * 0.52 }} />}
            </>
          )}
        </Animated.View>
      )}
    </Animated.View>
  );
}
