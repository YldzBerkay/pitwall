/**
 * The player's car alone in the studio, to be looked at from all sides: for
 * trying on a paint or an advert before anything is agreed. A finger turns it.
 */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import type { StyleProp, ViewStyle } from 'react-native';
import { teamInfo } from '@pitwall/shared';
import type { Look, ZoneKey } from '@pitwall/shared';
import { useIsFocused } from 'expo-router';
import { useView } from '@/store/league';
import { useSession } from '@/store/session';
import { useTheme } from '@/theme';
import { STAGE_PAGE } from './assets';
import { carMessage } from './stage';
import type { Decal } from './stage';
import { Page } from './web';
import type { PageHandle } from './web';

export interface CarStageHandle { /** the car from above on nothing, as a picture; null when the page does not answer */ top: () => Promise<string | null> }
export const CarStage = forwardRef<CarStageHandle, { look?: Look | null; show?: { zone: ZoneKey; decal: Decal }; /** a place for adverts to turn to */ zone?: ZoneKey | null; /** shares of the picture that words take */ insets?: { top: number; bottom: number }; style?: StyleProp<ViewStyle> }>(function CarStage({ look, show, zone, insets, style }, ref) {
  const v = useView();
  const t = useTheme();
  const page = useRef<PageHandle>(null);
  const wait = useRef<((url: string | null) => void) | null>(null);
  const [ready, setReady] = useState(0);
  const [shown, setShown] = useState(false);
  const focused = useIsFocused();
  const calm = useSession((s) => s.settings.calm);
  const no = v.me.drivers.find((d) => d.id === v.me.seats[0])?.no ?? 1;
  const send = (m: object) => page.current?.send(m);
  const key = useMemo(() => JSON.stringify(carMessage(v.me.key, v.me.car, v.me.sponsors, no, look, show)), [v.me, no, look, show]);
  const room = JSON.stringify({ left: 0, right: 0, top: insets?.top ?? 0, bottom: insets?.bottom ?? 0 });
  useEffect(() => { if (ready) send({ type: 'scene', scene: 'studio', insets: JSON.parse(room) as object }); }, [ready, room]);
  useEffect(() => { if (ready) send(JSON.parse(key) as object); }, [ready, key]);
  useEffect(() => { if (ready) send({ type: 'focus', part: zone ? `z:${zone}` : null }); }, [ready, zone]);
  useEffect(() => { if (ready) send({ type: focused && !calm ? 'play' : 'pause' }); }, [ready, focused, calm]);
  useImperativeHandle(ref, () => ({
    top: () => new Promise((done) => {
      wait.current?.(null);
      wait.current = done;
      send({ type: 'snapshot', id: 'top', width: 440, height: 178, transparent: true, mime: 'image/webp', quality: 0.86, camera: { top: true, fov: 12 }, shadow: false });
      setTimeout(() => done(null), 2500);
    }),
  }), []);
  return (
    <View style={[{ backgroundColor: t.main, overflow: 'hidden' }, style]}>
      <Page
        ref={page} page={STAGE_PAGE} touch before={`window.PITWALL_STAGE = { scene: 'studio' }; true;`} label={`${teamInfo(v.me.key).name} aracı, parmağınla çevir`} style={StyleSheet.absoluteFill}
        onMessage={(m) => {
          if (m.type === 'ready') setReady((n) => n + 1);
          if (m.type === 'anchors') setShown(true);
          if (m.type === 'snapshot') {
            wait.current?.(typeof m.dataUrl === 'string' ? m.dataUrl : null);
            wait.current = null;
          }
        }}
      />
      {!shown && <Animated.View exiting={FadeOut.duration(300)} style={[StyleSheet.absoluteFill, { backgroundColor: t.main, pointerEvents: 'none' }]} />}
    </View>
  );
});
