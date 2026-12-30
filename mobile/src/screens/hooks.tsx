/**
 * The rail under the car: what the factory has finished, what it is working on
 * and the hooks that hang empty. The first row of the garage, always in reach.
 */
import { useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { PART_LABEL, benchPart, partSlots } from '@pitwall/shared';
import type { Job, JobResult, LeagueView, PartKey } from '@pitwall/shared';
import { partStill } from '@/scene/part-still';
import { useStage } from '@/scene/stage';
import { useView } from '@/store/league';
import { useSession } from '@/store/session';
import { F, useTheme } from '@/theme';
import { Done, Hook, Thing } from '@/ui/board';
import { SkipSheet, jobTitle } from '@/ui/job';
import { useColumn } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span, useNow } from '@/ui/time';
import { useDesk } from './desk-store';
import { parcelTitle } from './parcels';

export const RAIL_H = 138;
const WHITE = '#FFFFFF';
const WORD: Partial<Record<Job['kind'], string>> = { train: 'SÜRÜCÜ', crew: 'PİT EKİBİ', build: 'İNŞAAT', spy: 'CASUS', repair: 'ONARIM', future: 'ÇİZİM', test: 'PİSTTE', practice: 'PİSTTE', engine: 'MOTOR', retire: 'VEDA', paint: 'BOYA', sale: 'SATIŞ' };

/** To the car page, on a part that can be worked on right away. */
export function toBench(router: ReturnType<typeof useRouter>, v: LeagueView) {
  const part = benchPart(v);
  if (part) useStage.getState().show({ focus: part });
  router.push('/arac');
}

/** Something that wants to be taken down swings a little, now and then. */
function Swing({ children }: { children: React.ReactNode }) {
  const calm = useSession((s) => s.settings.calm);
  const a = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    const to = (v: number, d: number) => withTiming(v, { duration: d, easing: Easing.inOut(Easing.quad) });
    a.value = withRepeat(withDelay(2300, withSequence(to(5, 210), to(-4, 300), to(2.6, 300), to(-1.4, 330), to(0, 330))), -1);
    return () => { a.value = 0; };
  }, [a, calm]);
  const move = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.value}deg` }], transformOrigin: '50% 2px' }));
  return <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 100 }, move]}>{children}</Animated.View>;
}

function Hung({ part, word, w }: { part?: PartKey; word?: string; w: number }) {
  const v = useView();
  const still = part ? partStill(v.me, part) : undefined;
  return (
    <>
      <Hook style={{ left: w / 2 - 14 }} />
      {still ? <Image source={still} resizeMode="contain" style={{ position: 'absolute', left: w / 2 - 50, top: 25, width: 100, height: 62 }} />
        : <Thing name="etiket" color="#E8E5D8" width={104} height={52} style={{ position: 'absolute', left: w / 2 - 34, top: 34 }}><T c="#1B2124" numberOfLines={1} adjustsFontSizeToFit style={{ position: 'absolute', left: 20, right: 7, top: 14, textAlign: 'center', fontFamily: F.sign, fontSize: 19, lineHeight: 26 }}>{word}</T></Thing>}
    </>
  );
}
const Name = ({ top = 100, children }: { top?: number; children: string }) => <T c={WHITE} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: 6, right: 6, top, textAlign: 'center', fontFamily: F.say, fontSize: 17.5, lineHeight: 20 }}>{children}</T>;

function Finished({ r, w, onOpen }: { r: JobResult; w: number; onOpen: () => void }) {
  return (
    <Tap feel="light" accessibilityLabel={`${parcelTitle(r)}, aç`} onPress={onOpen} style={{ width: w, height: RAIL_H }}>
      <Swing><Hung part={r.kind === 'part' ? r.part : undefined} word={WORD[r.kind]} w={w} /><Done style={{ position: 'absolute', left: w / 2 - 28, top: 53, transform: [{ rotate: '-7deg' }] }} /></Swing>
      <Name>{r.kind === 'part' ? PART_LABEL[r.part!] : r.kind === 'train' ? r.name!.split(' ')[0] : r.kind === 'repair' || r.kind === 'engine' ? `${r.car! + 1}. araç` : r.kind === 'test' ? 'Gizli test' : r.kind === 'practice' ? `${r.session! + 1}. antrenman` : r.kind === 'paint' ? 'Yeni boya' : r.kind === 'sale' || r.kind === 'retire' ? r.name!.split(' ').slice(-1)[0] : r.kind === 'spy' ? 'Adamın döndü' : parcelTitle(r).replace(/ (hazır|büyüdü|bitti)$/, '')}</Name>
    </Tap>
  );
}
function Running({ job, w }: { job: Job; w: number }) {
  const v = useView();
  const t = useTheme();
  const now = useNow(1000);
  const [open, setOpen] = useState(false);
  const left = Math.max(0, job.endsAt - now);
  const share = 1 - left / Math.max(1, job.endsAt - job.startedAt);
  return (
    <>
      <Tap accessibilityLabel={`${jobTitle(job, v)}, ${left > 0 ? `${span(left)} kaldı` : 'bitmek üzere'}. Hızlandırma seçenekleri`} onPress={() => setOpen(true)} style={{ width: w, height: RAIL_H }}>
        <Hung part={job.kind === 'part' ? job.part : undefined} word={WORD[job.kind]} w={w} />
        <View style={{ position: 'absolute', left: w / 2 - 43, width: 86, top: 89, height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden' }}><View style={{ width: `${Math.max(3, share * 100)}%`, height: 6, backgroundColor: t.tab }} /></View>
        <Name top={96}>{job.kind === 'part' ? PART_LABEL[job.part!] : jobTitle(job, v)}</Name>
        <T c={WHITE} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: 0, right: 0, top: 116, textAlign: 'center', fontFamily: F.lean, fontSize: 16, lineHeight: 18 }}>{left > 0 ? span(left) : 'bitti'}</T>
      </Tap>
      <SkipSheet job={job} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function Hooks() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const width = useColumn();
  const fresh = v.me.results.filter((r) => !r.seen).sort((a, b) => Number(b.kind === 'part') - Number(a.kind === 'part') || a.at - b.at);
  const bench = v.me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future');
  const rest = v.me.jobs.filter((j) => j.kind !== 'part' && j.kind !== 'future');
  const free = v.phase === 'racing' ? Math.max(0, partSlots(v.me.facilities.factory) - bench.length) : 0;
  const n = fresh.length + bench.length + rest.length + free;
  const w = Math.max(112, width / Math.max(1, Math.min(n, 3)));
  return (
    <View style={{ height: RAIL_H, backgroundColor: t.nav }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={n > 3} contentContainerStyle={{ minWidth: width }}>
        {n === 0 && <View style={{ width, height: RAIL_H, alignItems: 'center' }}><Hook style={{ left: width / 2 - 14 }} /><View style={{ position: 'absolute', top: 51, height: 40, paddingHorizontal: 16, borderRadius: 4, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', justifyContent: 'center' }}><T c={WHITE} maxFontSizeMultiplier={1} style={{ fontFamily: F.say, fontSize: 18.5, lineHeight: 23 }}>Kış arası, tezgâhlar kapalı</T></View></View>}
        {fresh.map((r) => <Finished key={r.id} r={r} w={w} onOpen={() => useDesk.setState({ sheet: { parcels: true } })} />)}
        {bench.map((j) => <Running key={j.id} job={j} w={w} />)}
        {Array.from({ length: free }, (_, i) => (
          <Tap key={i} accessibilityLabel="Boş tezgâh, parça yaptır" onPress={() => toBench(router, v)} style={{ width: w, height: RAIL_H }}>
            <Hook style={{ left: w / 2 - 14 }} />
            <View style={{ position: 'absolute', left: w / 2 - 54, width: 108, top: 51, height: 40, borderRadius: 4, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' }}><T c="#171D20" maxFontSizeMultiplier={1} style={{ fontFamily: F.say, fontSize: 18.5, lineHeight: 23 }}>Parça yaptır</T></View>
            <Name>Boş tezgâh</Name>
          </Tap>
        ))}
        {rest.map((j) => <Running key={j.id} job={j} w={w} />)}
      </ScrollView>
      {/* the rail itself: two shades of the same steel */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: -4, height: 8, backgroundColor: '#8E969C', pointerEvents: 'none' }}><View style={{ height: 3, backgroundColor: '#CDD3D7' }} /></View>
    </View>
  );
}
