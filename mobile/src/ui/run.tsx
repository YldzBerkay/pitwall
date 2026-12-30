/** Cars on the road right now: the dot drives the circuit at its real pace, lap by lap, until the job is done. */
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { lapTime, outlineOf, pointAt, trackOf } from '@pitwall/shared';
import type { Job } from '@pitwall/shared';
import { useIsFocused } from 'expo-router';
import { serverNow, useSession } from '@/store/session';
import { C, F, useTheme } from '@/theme';
import { SkipSheet } from './job';
import { Tap } from './tap';
import { T } from './text';
import { clock } from './time';

export function LiveRun({ job, track: key, title, dark }: { job: Job; track: string; title: string; dark?: boolean }) {
  const t = useTheme();
  const track = trackOf(key);
  const { path } = useMemo(() => outlineOf(track), [track]);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(serverNow);
  const calm = useSession((s) => s.settings.calm);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const timer = setInterval(() => setNow(serverNow()), calm ? 1000 : 90);
    return () => clearInterval(timer);
  }, [calm, focused]);
  const lapMs = track.lapSec * 1000;
  const laps = Math.max(1, Math.ceil((job.endsAt - job.startedAt) / lapMs));
  const run = Math.max(0, now - job.startedAt) / lapMs;
  const lap = Math.min(laps, Math.floor(run) + 1);
  // The clock of the last finished lap: the same for everybody who looks, a little quicker as the run goes on.
  const last = lap > 1 ? track.lapSec + 0.9 * Math.exp(-lap / 9) + 0.35 * Math.sin(lap * 12.9898 + job.startedAt % 97) : 0;
  const left = Math.max(0, job.endsAt - now);
  const [x, y] = pointAt(track, run);
  const [ink, ink2, road] = dark ? ['#FFFFFF', C.asphaltInk2, '#7F848B'] : [C.ink, C.ink2, '#B9BDBB'];
  return (
    <>
      <Tap accessibilityLabel={`${title}, ${lap}. tur, ${clock(left)} kaldı. Hızlandırma seçenekleri`} onPress={() => setOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 108 }}>
        <Svg width={104} height={104} viewBox="-6 -6 112 112"><Path d={path} fill="none" stroke={road} strokeWidth={6} strokeLinejoin="round" /><Circle cx={x} cy={y} r={7} fill={dark ? '#FFFFFF' : t.ink} stroke={dark ? C.asphalt : '#FFFFFF'} strokeWidth={2.5} /></Svg>
        <View style={{ flex: 1 }}>
          <T c={ink2} numberOfLines={1} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 21 }}>{title}</T>
          <T c={ink} tab style={{ fontFamily: F.say, fontSize: 31, lineHeight: 35 }}>Tur {lap}/{laps}</T>
          <T c={ink} tab style={{ fontFamily: F.lean, fontSize: 18, lineHeight: 23 }}>{last ? `Son tur ${lapTime(last)}` : 'Isınma turu'}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}><T c={ink} tab style={{ fontFamily: F.big, fontSize: 22, lineHeight: 27 }}>{clock(left)}</T><T c={ink2} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 19 }}>sonra döner</T></View>
      </Tap>
      <SkipSheet job={job} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
