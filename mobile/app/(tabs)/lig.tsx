import { useEffect, useRef, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronsUpDown } from 'lucide-react-native';
import { countryShort, trackOf } from '@pitwall/shared';
import { useDesk } from '@/screens/desk-store';
import { DriverLanes, SpeedLanes, TeamLanes } from '@/screens/lanes';
import { Ballot, WireBand } from '@/screens/paddock';
import { useLeague, useView } from '@/store/league';
import { serverNow } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { PaintTabs, TeamMark, TrackLine } from '@/ui/bits';
import { Kerb, Paint } from '@/ui/marks';
import { useBleed, useLayout, usePage } from '@/ui/layout';
import { Page } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { T, fit } from '@/ui/text';

type Tab = 'teams' | 'speed' | 'paddock' | 'drivers' | 'calendar';
const DAY = 86_400_000;

function Calendar() {
  const v = useView();
  const t = useTheme();
  const page = usePage(true, SHARE);
  const cols = page.wide && page.body >= 620 ? 2 : 1;
  const today = Math.floor((serverNow() + v.config.utcOffset * 60_000) / DAY);
  return (
    <View style={{ backgroundColor: C.card, ...useBleed(0), flexDirection: page.wide ? 'row' : 'column', flexWrap: 'wrap' }}>
      {v.rounds.map((r, i) => {
        const x = trackOf(r.track);
        const done = v.results.find((q) => q.round === r.n);
        const now = r.n === v.round && v.phase === 'racing';
        const day = Math.floor((r.raceAt + v.config.utcOffset * 60_000) / DAY) - today;
        const ink = now ? t.on : C.ink;
        return (
          <View key={r.n} style={{ width: `${100 / cols}%`, flexDirection: 'row', alignItems: 'center', gap: page.wide ? 9 : 13, height: page.wide ? 58 : 68, paddingHorizontal: page.wide ? 12 : S.edge, backgroundColor: now ? t.main : C.card, borderTopWidth: i >= cols ? 1 : 0, borderTopColor: C.line }}>
            <T c={ink} style={{ width: page.wide ? 20 : 28, fontFamily: F.wideBold, fontSize: 18 }}>{r.n}</T>
            <TrackLine track={r.track} size={46} width={5.5} color={ink} start={false} />
            <View style={{ flex: 1 }}><T v="h3" c={ink} numberOfLines={1}>{x.name}</T><T v="small" c={now ? t.on : C.ink2} numberOfLines={1} style={{ fontSize: 14 }}>{done ? `${done.podium[0]} kazandı` : `${countryShort(x)}, ${x.laps} tur`}</T></View>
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
                <T c={t.on} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontFamily: F.tight, fontSize: 15, lineHeight: 18, maxWidth: w - 6 }}>{countryShort(trackOf(r.track))}</T>
              </View>
            );
          })}
        </View>
        <Kerb value={(today - 0.5) / v.rounds.length} height={14} wall />
      </View>
    </ScrollView>
  );
}

const SHARE = 0.36;
export default function LeagueScreen() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const code = useLeague((s) => s.code);
  const { top } = useLayout();
  const page = usePage(true, SHARE);
  const asked = useLocalSearchParams<{ tab?: string }>().tab;
  const [tab, setTab] = useState<Tab>('teams');
  useEffect(() => { if (asked === 'paddock') setTab('paddock'); }, [asked]);
  const waiting = v.vote && !v.vote.mine ? 1 : 0;
  const humans = v.teams.filter((x) => x.human).length;
  const invite = humans < 11 ? <Btn label="Arkadaşını çağır" note={code} kind={page.wide ? 'light' : 'quiet'} size={page.wide ? 's' : 'm'} onPress={() => void Share.share({ message: `Pit Wall'da ${v.config.name} liginde yarışıyorum. Kodla gel, bir takım al: ${code}` }).catch(() => undefined)} /> : null;
  const tabs = <PaintTabs up={page.wide} items={[{ key: 'teams', label: 'Puan' }, { key: 'speed', label: 'Hız' }, { key: 'paddock', label: waiting ? `Padok ${waiting}` : 'Padok' }, { key: 'drivers', label: 'Sürücüler' }, { key: 'calendar', label: 'Takvim' }]} value={tab} onChange={setTab} />;
  const sub = `${v.season}. sezon, ${humans} kişi`;
  return (
    <Page tab share={SHARE} head={
      <View style={{ backgroundColor: t.main, paddingTop: page.wide ? 10 : top + 4, flexGrow: 1 }}>
        <View style={{ flexDirection: page.wide ? 'column' : 'row', alignItems: page.wide ? 'flex-start' : 'center', minHeight: 50, paddingHorizontal: S.edge, gap: page.wide ? 0 : 10 }}>
          <View style={{ flex: page.wide ? undefined : 1, alignItems: 'flex-start' }}>
            <Tap accessibilityLabel={`${v.config.name} ligi. Başka ligdeki takımına geç`} onPress={() => useDesk.setState({ teams: true })} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T c={t.on} accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.wide, fontSize: fit(v.config.name, page.head - (page.wide ? 58 : 176), page.wide ? 24 : 27), lineHeight: 32}}>{v.config.name}</T>
              <ChevronsUpDown size={20} color={t.on} strokeWidth={2.4} />
            </Tap>
          </View>
          <T c={t.on} v="small" style={{ fontSize: 14 }}>{sub}</T>
        </View>
        <View style={{ marginTop: page.wide ? 4 : 0 }}><Road /></View>
        <View style={{ marginTop: page.wide ? 12 : 18, marginLeft: 8, marginRight: page.wide ? 8 : 0 }}>{tabs}</View>
        {page.wide && <View style={{ marginTop: 'auto', padding: S.edge }}>{invite}</View>}
      </View>
    }>
      {tab === 'teams' ? <TeamLanes onOpen={(key) => router.push(`/takim/${key}`)} /> : tab === 'speed' ? <SpeedLanes onOpen={(key) => router.push(`/takim/${key}`)} /> : tab === 'paddock' ? <><Ballot /><WireBand /></> : tab === 'drivers' ? <DriverLanes /> : <Calendar />}
      <View style={{ padding: S.edge, gap: 16 }}>
        {tab === 'teams' && <T c={C.ink2}>Sezon ödülü: hedefi tuttur 40 jeton, fazladan her sıra 12.</T>}
        {!page.wide && invite}
      </View>
    </Page>
  );
}
