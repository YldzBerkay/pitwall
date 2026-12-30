/** Every league with a free seat: who sits in it, when it races, which teams are left. */
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { sortOpen, trackOf } from '@pitwall/shared';
import type { LobbyFilter, OpenLeague } from '@pitwall/shared';
import { get } from '@/api/client';
import { C, F, ThemeContext, themeOf } from '@/theme';
import { Seg, TeamMark } from '@/ui/bits';
import { Head, Page } from '@/ui/screen';
import { Btn, Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { useNow, when } from '@/ui/time';

const zone = () => -new Date().getTimezoneOffset();

function LeagueRow({ l, now, onPress, first }: { l: OpenLeague; now: number; onPress: () => void; first: boolean }) {
  return (
    <Tap accessibilityLabel={`${l.name}, ${l.humans} oyuncu, ${l.free.length} boş koltuk, ${l.round}. yarış`} onPress={onPress} style={{ paddingVertical: 15, borderTopWidth: first ? 0 : 1, borderTopColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <T numberOfLines={1} style={{ flex: 1, fontFamily: F.say, fontSize: 22, lineHeight: 26 }}>{l.name}</T>
          <T style={{ fontFamily: F.big, fontSize: 18, lineHeight: 24 }}>{l.humans} oyuncu</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {[...l.free.map((k) => [k, true] as const), ...Array.from({ length: 11 - l.free.length }, (_, i) => [`dolu${i}`, false] as const)].map(([k, free]) => (free ? <TeamMark key={k} team={k} size={21} /> : <View key={k} style={{ width: 23, height: 21, borderRadius: 4, borderWidth: 2, borderColor: '#C2C6C4' }} />))}
        </View>
        <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}>{l.round}. yarış {trackOf(l.track).country}, {when(l.raceAt, now)}</T>
      </View>
      <Go color={C.ink2} size={19} />
    </Tap>
  );
}

export default function Leagues() {
  const router = useRouter();
  const now = useNow(30_000);
  const [list, setList] = useState<OpenLeague[] | null>(null);
  const [by, setBy] = useState<LobbyFilter>('fit');
  const load = useCallback(() => { void get<{ leagues: OpenLeague[] }>(`/league/open?utcOffset=${zone()}`).then((r) => setList((old) => (r.ok ? r.data.leagues : old ?? []))); }, []);
  useFocusEffect(useCallback(() => {
    load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, [load]));
  const rows = useMemo(() => (list ? sortOpen(list, by) : []), [list, by]);
  return (
    <ThemeContext.Provider value={themeOf(null)}>
      <Page pad cap={C.lane} head={<Head title="Ligler" note="Renkli kareler boş koltuklar" style={{ backgroundColor: C.lane }} />}>
        <Seg items={[{ key: 'fit', label: 'Sana uygun' }, { key: 'crowd', label: 'Kalabalık' }, { key: 'fresh', label: 'Yeni başlayan' }]} value={by} onChange={setBy} />
        <Animated.View key={by} entering={FadeInDown.duration(160)} style={{ marginTop: 6 }}>
          {rows.map((x, i) => <LeagueRow key={x.code} l={x} now={now} first={i === 0} onPress={() => router.push({ pathname: '/lobi', params: { lig: x.code } })} />)}
          {list && rows.length === 0 && <View style={{ paddingVertical: 20, gap: 14 }}><T style={{ fontFamily: F.lean, fontSize: 18, lineHeight: 24 }}>Bu akşam açık lig yok. İlk koltuğa sen otur, ligi biz açalım.</T><Btn label="Yeni ligde başla" onPress={() => router.push('/lobi?bolum=yeni')} /></View>}
        </Animated.View>
      </Page>
    </ThemeContext.Provider>
  );
}
