/** Choosing a team paints the whole screen in its colour: the first promise of the game. */
import { useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft } from 'lucide-react-native';
import Animated, { FadeIn, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { TEAMS, difficulty, num, seasonGoal, teamInfo } from '@pitwall/shared';
import { get, post } from '@/api/client';
import type { Peek } from '@/api/types';
import { CAR_STILL, CAR_TOP } from '@/scene/assets';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, F, S, ThemeContext, themeOf } from '@/theme';
import { TeamMark } from '@/ui/bits';
import { Paint } from '@/ui/marks';
import { useLayout } from '@/ui/layout';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';

export default function PickTeam() {
  const router = useRouter();
  const l = useLayout();
  const { top, bottom, wide } = l;
  // Sideways the wall with the car stands on the left, the grid of teams on the right.
  const side = wide ? Math.round(Math.min(l.width * 0.46, 420)) : 0;
  const width = wide ? l.width - side - l.right - l.left : l.width;
  /** With a code the choice is for one league; `yeni` is the league about to be founded. */
  const { code, yeni, ilk } = useLocalSearchParams<{ code?: string; yeni?: string; /** the team the first screen stood at */ ilk?: string }>();
  const [team, setTeam] = useState(ilk && TEAMS.some((x) => x.key === ilk) ? ilk : 'erguvan');
  const [peek, setPeek] = useState<Peek | null>(null);
  const [busy, setBusy] = useState(false);
  const info = teamInfo(team);
  const t = themeOf(team);
  const mix = useSharedValue(1);
  const [colors, setColors] = useState<[string, string]>([t.main, t.main]);
  const wall = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(mix.value, [0, 1], colors) }));
  useEffect(() => {
    if (!code) return;
    void get<Peek>(`/league/peek?code=${code}`).then((r) => {
      if (!r.ok) return say(r.text, 'bad');
      setPeek(r.data);
      const free = r.data.teams.find((x) => x.free && x.key === ilk) ?? r.data.teams.find((x) => x.free);
      if (free) choose(free.key);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per code
  }, [code]);
  const [dropped] = useState(() => useSession.getState().dropped);
  useEffect(() => () => { useSession.setState({ dropped: false }); }, []);
  const choose = (key: string) => {
    setColors([themeOf(team).main, themeOf(key).main]);
    mix.value = 0;
    mix.value = withTiming(1, { duration: 260 });
    setTeam(key);
  };
  const seat = peek?.teams.find((x) => x.key === team);
  const taken = seat ? !seat.free : false;
  const goal = seat?.goal ?? seasonGoal(info.expected);
  const take = async () => {
    // Whoever is new signs a contract first; the name is asked for there.
    if (!useSession.getState().token) return router.push({ pathname: '/sozlesme', params: { team, ...(code ? { code } : {}) } });
    setBusy(true);
    const r = yeni
      ? await post<{ id: string }>('/league/create', { ...(JSON.parse(yeni) as object), team, utcOffset: -new Date().getTimezoneOffset() })
      : code ? await post<{ id: string }>('/league/join', { code, team }) : await post<{ id: string }>('/league/quick', { team, utcOffset: -new Date().getTimezoneOffset() });
    if (!r.ok) {
      setBusy(false);
      return say(r.text, 'bad');
    }
    useSession.getState().open(r.data.id);
    await useSession.getState().refresh();
    useSession.getState().open(r.data.id);
    await useLeague.getState().load(r.data.id);
    setBusy(false);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/garaj');
  };
  const seatOf = (key: string, w: number) => {
    const x = teamInfo(key);
    const on = key === team;
    const gone = peek ? !peek.teams.find((p) => p.key === key)?.free : false;
    return (
      <View key={key} style={{ width: w }}>
        <Tap accessibilityRole="radio" accessibilityState={{ checked: on, disabled: gone }} accessibilityLabel={`${x.name}, ${difficulty(x.expected)}${gone ? ', dolu' : ''}`} onPress={() => choose(key)} style={{ height: wide ? Math.min(104, (l.height - 176) / 2) : 112, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.main : 'transparent' }}>
          <Paint color={on ? '#FFFFFF' : '#85888F'} full={on} w={on ? 4 : 3} />
          {CAR_TOP[key] ? <Image source={CAR_TOP[key]} resizeMode="contain" style={{ width: 98, height: 44, transform: [{ rotate: '-90deg' }], opacity: gone ? 0.28 : 1 }} /> : <TeamMark team={key} size={30} />}
        </Tap>
      </View>
    );
  };
  const cell = ((wide ? side : width) - 24 - 5 * 8) / 6;
  return (
    <ThemeContext.Provider value={t}>
      <Animated.View style={[{ flex: 1, flexDirection: wide ? 'row' : 'column' }, wall]}>
        <StatusBar style={t.on === '#FFFFFF' ? 'light' : 'dark'} />
        <View style={{ flex: 1, paddingTop: top + 6, paddingLeft: wide ? l.left : 0 }}>
          {router.canGoBack() && <Tap accessibilityLabel="Geri" onPress={() => router.back()} style={{ width: 44, height: 40, marginLeft: 8, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={27} color={t.on} strokeWidth={2.4} /></Tap>}
          <Animated.View key={team} entering={FadeIn.duration(220)} style={{ flex: 1, paddingHorizontal: S.edge }}>
            <T c={t.on} accessibilityRole="header" style={{ fontFamily: F.wide, fontSize: wide ? 36 : 44, lineHeight: wide ? 38 : 47, letterSpacing: -1.2 }} numberOfLines={2} adjustsFontSizeToFit>{info.name.split(' ').length > 1 ? info.name.replace(' ', '\n') : info.name}</T>
            <T c={t.on} style={{ fontSize: 17, lineHeight: 23, marginTop: 9, maxWidth: 320 }}>{info.story}</T>
            {CAR_STILL[team] && <Image source={CAR_STILL[team]} resizeMode="contain" accessibilityLabel={`${info.name} aracı`} style={{ flex: 1, width: width + 40, marginLeft: -S.edge - 26, marginTop: -6, marginBottom: 4 }} />}
          </Animated.View>
        </View>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false} style={wide ? { width: side + l.right, flexGrow: 0, backgroundColor: t.asphalt } : { flexGrow: 0, backgroundColor: t.asphalt }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: 15, paddingBottom: bottom + 14, paddingLeft: 12, paddingRight: 12 + (wide ? l.right : 0) }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 20, paddingHorizontal: 4, marginBottom: 13 }}><T v="h2" c="#FFFFFF">{difficulty(info.expected)}</T><T c="#FFFFFF">{goal === 1 ? 'Hedef şampiyonluk' : `Hedef ilk ${goal}`}</T><T c="#FFFFFF">Bütçe {num(info.money)} M</T></View>
          <View style={{ flexDirection: 'row', gap: 8 }}>{TEAMS.slice(0, 6).map((x) => seatOf(x.key, cell))}</View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, justifyContent: 'center' }}>{TEAMS.slice(6).map((x) => seatOf(x.key, cell))}</View>
          <Btn label={busy ? 'Garaj hazırlanıyor' : taken ? `Bu takım ${seat?.manager ?? 'başkasının'}` : 'Bu takımı al'} kind="light" disabled={busy || taken} onPress={() => void take()} style={{ marginTop: 16, marginHorizontal: 4 }} />
          <T v="small" c={C.asphaltInk2} style={{ marginTop: 10, marginHorizontal: 4, fontSize: 14 }}>{dropped ? 'Dört gün uğramadın, eski koltuğuna bot oturdu. Kariyerin ve jetonların duruyor.' : code ? `${peek?.name ?? 'Lig'}: ${peek ? peek.teams.filter((x) => !x.free).length : 0} kişi seni bekliyor.` : yeni ? 'Ligi bu takımla kuruyorsun, arkadaşların kodla gelir.' : info.expected >= 9 ? 'Zayıf takımı yükseltmek en çok jetonu ve puanı getirir.' : info.expected <= 3 ? 'Kolay başlangıç, ama ikincilik bile hayal kırıklığı.' : 'Orta sıra, her yöne gidebilir.'}</T>
        </ScrollView>
      </Animated.View>
    </ThemeContext.Provider>
  );
}
