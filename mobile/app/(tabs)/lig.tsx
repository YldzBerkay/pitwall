import { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, Share, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOT_LABEL, teamInfo, trackOf } from '@pitwall/shared';
import { CAR_TOP } from '@/scene/assets';
import { useLeague, useView } from '@/store/league';
import { serverNow } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { PaintTabs, TeamMark, TrackLine } from '@/ui/bits';
import { Kerb, Paint } from '@/ui/marks';
import { Btn, Tap } from '@/ui/tap';
import { T, fit } from '@/ui/text';

type Tab = 'teams' | 'drivers' | 'calendar';
const DAY = 86_400_000;

function Teams() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  return (
    <View style={{ backgroundColor: C.card }}>
      {v.table.map((key, i) => {
        const x = v.teams.find((q) => q.key === key)!;
        const me = key === v.me.key;
        const met = i + 1 <= x.goal;
        const ink = me ? t.on : C.ink;
        return (
          <Tap key={key} accessibilityLabel={`${i + 1}. ${teamInfo(key).name}, ${x.points} puan, hedefi ${x.goal}`} onPress={() => router.push(`/takim/${key}`)} style={{ flexDirection: 'row', alignItems: 'center', height: me ? 70 : 54, paddingHorizontal: S.edge, backgroundColor: me ? t.main : C.card, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <T c={ink} style={{ width: 28, fontFamily: F.wideBold, fontSize: me ? 22 : 16, lineHeight: 26 }}>{i + 1}</T>
            {CAR_TOP[key] && <Image source={CAR_TOP[key]} resizeMode="contain" style={{ width: me ? 94 : 78, height: me ? 44 : 34, marginRight: 11 }} />}
            <View style={{ flex: 1 }}><T c={ink} numberOfLines={1} style={{ fontFamily: me ? F.bold : F.medium, fontSize: me ? 17.5 : 16, lineHeight: 20 }}>{teamInfo(key).short}</T><T c={me ? t.on : C.ink2} numberOfLines={1} style={{ fontFamily: F.tight, fontSize: 14, lineHeight: 17 }}>{x.manager ?? `Bot, ${BOT_LABEL[x.bot].toLocaleLowerCase('tr')}`}</T></View>
            <T style={{ fontFamily: met ? F.tightBold : F.tight, fontSize: 14, width: 62 }} right c={me ? t.on : met ? C.good : C.ink2}>Hedef {x.goal}</T>
            <T tab right c={ink} style={{ width: 48, fontFamily: F.tightBold, fontSize: me ? 23 : 19, lineHeight: 26 }}>{x.points}</T>
          </Tap>
        );
      })}
    </View>
  );
}

function Drivers() {
  const v = useView();
  const t = useTheme();
  const list = v.teams.flatMap((x) => (x.key === v.me.key ? v.me.drivers : x.seats).map((d) => ({ d, team: x.key }))).sort((a, b) => b.d.stats.points - a.d.stats.points || b.d.stats.wins - a.d.stats.wins).slice(0, 24);
  return (
    <View style={{ backgroundColor: C.card }}>
      {list.map(({ d, team }, i) => {
        const me = team === v.me.key;
        return (
          <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 50, paddingHorizontal: S.edge, backgroundColor: me ? t.main : C.card, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <T c={me ? t.on : C.ink} style={{ width: 26, fontFamily: F.wideBold, fontSize: 15 }}>{i + 1}</T><TeamMark team={team} size={24} />
            <T v="h3" c={me ? t.on : C.ink} numberOfLines={1} style={{ flex: 1, fontFamily: me ? F.bold : F.medium }}>{d.name}</T>
            <T v="cell" c={me ? t.on : C.ink2}>{d.stats.wins ? `${d.stats.wins} galibiyet` : d.stats.podiums ? `${d.stats.podiums} podyum` : ''}</T>
            <T tab right c={me ? t.on : C.ink} style={{ width: 42, fontFamily: F.tightBold, fontSize: 19 }}>{d.stats.points}</T>
          </View>
        );
      })}
    </View>
  );
}

function Calendar() {
  const v = useView();
  const t = useTheme();
  const today = Math.floor((serverNow() + v.config.utcOffset * 60_000) / DAY);
  return (
    <View style={{ backgroundColor: C.card }}>
      {v.rounds.map((r, i) => {
        const x = trackOf(r.track);
        const done = v.results.find((q) => q.round === r.n);
        const now = r.n === v.round && v.phase === 'racing';
        const day = Math.floor((r.raceAt + v.config.utcOffset * 60_000) / DAY) - today;
        const ink = now ? t.on : C.ink;
        return (
          <View key={r.n} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, height: 68, paddingHorizontal: S.edge, backgroundColor: now ? t.main : C.card, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <T c={ink} style={{ width: 28, fontFamily: F.wideBold, fontSize: 16 }}>{r.n}</T>
            <TrackLine track={r.track} size={46} width={5.5} color={ink} start={false} />
            <View style={{ flex: 1 }}><T v="h3" c={ink} numberOfLines={1}>{x.name}</T><T v="small" c={now ? t.on : C.ink2} numberOfLines={1} style={{ fontSize: 14 }}>{done ? `${done.podium[0]} kazandı` : `${x.country}, ${x.laps} tur`}</T></View>
            {done ? <TeamMark team={done.teams[0]} size={28} /> : <T v="strong" c={now ? t.on : C.ink2}>{day <= 0 ? 'Bugün' : day === 1 ? 'Yarın' : `${day} gün`}</T>}
          </View>
        );
      })}
    </View>
  );
}

/** The season as a road: the better car's place in every race, the slot of today, and what is still to come. */
function Road() {
  const v = useView();
  const t = useTheme();
  const road = useRef<ScrollView>(null);
  const w = 72;
  const today = v.phase === 'racing' ? v.round : v.rounds.length + 1;
  const dayOf = (at: number) => Math.floor((at + v.config.utcOffset * 60_000) / DAY);
  const next = v.rounds[today - 1];
  const word = next && dayOf(next.raceAt) > dayOf(serverNow()) ? 'Yarın' : 'Bugün';
  useEffect(() => { road.current?.scrollTo({ x: Math.max(0, (today - 3) * w), animated: false }); }, [today]);
  return (
    <ScrollView ref={road} horizontal showsHorizontalScrollIndicator={false}>
      <View>
        <View style={{ flexDirection: 'row' }}>
          {v.rounds.map((r) => {
            const h = v.me.history.find((q) => q.round === r.n);
            const now = r.n === today;
            return (
              <View key={r.n} style={{ width: w, height: 66, alignItems: 'center', paddingTop: 12, opacity: r.n > today ? 0.62 : 1 }}>
                {now && <Paint color={t.on} full />}
                <T c={t.on} style={{ fontFamily: F.wideBold, fontSize: now ? 15 : 20, lineHeight: 25 }}>{now ? word : h ? `${Math.min(...h.pos)}.` : r.n > today ? '·' : '-'}</T>
                <T c={t.on} numberOfLines={1} style={{ fontFamily: F.tight, fontSize: 13.5, lineHeight: 17, maxWidth: w - 8 }}>{trackOf(r.track).country}</T>
              </View>
            );
          })}
        </View>
        <Kerb value={(today - 0.5) / v.rounds.length} height={14} wall />
      </View>
    </ScrollView>
  );
}

export default function LeagueScreen() {
  const v = useView();
  const t = useTheme();
  const code = useLeague((s) => s.code);
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('teams');
  const humans = v.teams.filter((x) => x.human).length;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.sheet }} bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 26 }}>
      <View style={{ backgroundColor: t.main, paddingTop: top + 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 50, paddingLeft: S.edge, paddingRight: S.edge, gap: 10 }}>
          <T c={t.on} accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontFamily: F.wide, fontSize: fit(v.config.name, width - 150, 27), lineHeight: 32, letterSpacing: -0.6 }}>{v.config.name}</T>
          <T c={t.on} v="small" style={{ fontSize: 14 }}>{v.season}. sezon, {humans} kişi</T>
        </View>
        <Road />
        <View style={{ marginTop: 18, marginLeft: 8 }}><PaintTabs items={[{ key: 'teams', label: 'Takımlar' }, { key: 'drivers', label: 'Sürücüler' }, { key: 'calendar', label: 'Takvim' }]} value={tab} onChange={setTab} /></View>
      </View>
      {tab === 'teams' ? <Teams /> : tab === 'drivers' ? <Drivers /> : <Calendar />}
      <View style={{ padding: S.edge, gap: 16 }}>
        {tab === 'teams' && <T c={C.ink2}>Yeşil hedef tuttu demek. Sezon sonunda hedefi tutturmak 40, beklentinin üstündeki her sıra 12 jeton getirir.</T>}
        {humans < 11 && <Btn label="Arkadaşını çağır" note={code} kind="quiet" onPress={() => void Share.share({ message: `Pit Wall'da ${v.config.name} liginde yarışıyorum. Kodla gel, bir takım al: ${code}` }).catch(() => undefined)} />}
      </View>
    </ScrollView>
  );
}
