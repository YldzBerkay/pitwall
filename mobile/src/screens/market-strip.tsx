/** The market, seen from outside its door: who has just come, what they ask, and when the next names arrive. */
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { HOUR, MARKET_EVERY, MAX_DRIVERS, lastName, money, overall, seatDrivers } from '@pitwall/shared';
import type { Driver, LeagueView } from '@pitwall/shared';
import { Bust } from '@/scene/portrait';
import { useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { useBleed } from '@/ui/layout';
import { Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span, useNow } from '@/ui/time';

export type OnSale = LeagueView['market'][number];
/** Came with the last round. */
export const isNew = (m: OnSale, now: number): boolean => m.seller === null && now - m.at < MARKET_EVERY * HOUR;
export const weakSeat = (v: LeagueView): number => Math.min(...seatDrivers(v.me).map(overall));
/** How much stronger than the player's weaker seat. */
export const lift = (v: LeagueView, m: OnSale): number => (m.person.kind === 'driver' ? overall(m.person) - weakSeat(v) : 0);
/** Somebody new who would make this team stronger today: worth a mark on the way to the squad. */
export const worthALook = (v: LeagueView, now: number): boolean => v.phase === 'racing' && v.me.drivers.length < MAX_DRIVERS && v.market.some((m) => m.seller !== v.me.key && m.person.kind === 'driver' && (m.star || isNew(m, now)) && lift(v, m) >= 2 && m.price <= v.me.money);

export const Plaque = ({ text, bg }: { text: string; bg: string }) => <View style={{ backgroundColor: bg, borderRadius: 3, paddingHorizontal: 6, alignSelf: 'flex-start' }}><T c={C.lane} maxFontSizeMultiplier={1.05} style={{ fontFamily: F.say, fontSize: 14.5, lineHeight: 19 }}>{text}</T></View>;

export function Mark({ m, now }: { m: OnSale; now: number }) {
  const { phase, season } = useView();
  const racing = phase === 'racing';
  const [text, bg] = !racing ? [null, ''] : m.star ? ['YALNIZ BUGÜN', C.jeton] : m.person.kind === 'driver' && m.person.last ? ['SON SEZONU', C.laneInk2] : m.person.kind === 'driver' && m.person.rookie === season ? ['ÇAYLAK', C.wait] : isNew(m, now) ? ['YENİ', C.wait] : [null, ''];
  return text ? <Plaque text={text} bg={bg} /> : null;
}

function Card({ m, now }: { m: OnSale; now: number }) {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const d = m.person as Driver;
  const up = lift(v, m);
  return (
    <Tap accessibilityLabel={`${d.name}, gücü ${overall(d)}, ${money(m.price)}${up > 0 ? `, sürücünden ${up} puan güçlü` : ''}`} onPress={() => router.push({ pathname: '/pazar', params: { kim: m.id } })} style={{ width: 128, borderRadius: 6, overflow: 'hidden', backgroundColor: t.nav }}>
      <View style={{ height: 104, alignItems: 'center', justifyContent: 'flex-end' }}><Bust id={d.face} team={m.seller} width={118} height={98} /><View style={{ position: 'absolute', left: 6, top: 6 }}><Mark m={m} now={now} /></View></View>
      <View style={{ backgroundColor: C.card, paddingHorizontal: 9, paddingTop: 6, paddingBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><T style={{ fontFamily: F.say, fontSize: 25, lineHeight: 28 }}>{overall(d)}</T>{up > 0 ? <T c={C.good} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 21 }}>+{up}</T> : null}</View>
        <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: F.big, fontSize: 17.5, lineHeight: 21 }}>{lastName(d.name)}</T>
        <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 20 }}>{money(m.price)}</T>
      </View>
    </Tap>
  );
}

/** The strip on the squad page: the most interesting names first. */
export function MarketStrip() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const now = useNow(30_000);
  const edges = useBleed(0);
  if (v.phase !== 'racing') return null;
  const all = v.market.filter((m) => m.person.kind === 'driver' && m.seller !== v.me.key);
  const rank = (m: OnSale) => (m.star ? 1000 : 0) + (isNew(m, now) ? 60 : 0) + Math.min(20, lift(v, m)) * 3 - (m.price > v.me.money ? 40 : 0);
  const best = all.slice().sort((a, b) => rank(b) - rank(a)).slice(0, 6);
  return (
    <View style={{ backgroundColor: t.asphalt, ...edges, paddingTop: 18, paddingBottom: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: S.edge, marginBottom: 12 }}>
        <T v="h2" c="#FFFFFF" accessibilityRole="header">Sürücü pazarı</T>
        <T c={C.asphaltInk2} tab style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}>yeni isim {span(v.marketAt - now)} sonra</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: S.edge, gap: 10 }}>
        {best.map((m) => <Card key={m.id} m={m} now={now} />)}
        <Tap accessibilityLabel={`Bütün pazar, ${all.length} sürücü`} onPress={() => router.push('/pazar')} style={{ width: 104, height: 193, borderRadius: 6, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', gap: 4 }}><T c="#FFFFFF" style={{ fontFamily: F.say, fontSize: 30, lineHeight: 34 }}>{all.length}</T><T c="#FFFFFF" center style={{ fontFamily: F.big, fontSize: 18, lineHeight: 21 }}>Bütün{'\n'}pazar</T><Go color="#FFFFFF" /></Tap>
      </ScrollView>
    </View>
  );
}
