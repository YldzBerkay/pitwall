/**
 * The lobby: what stands between signing in and a garage. Who you are, the
 * garages you hold, and the ways to a new one: three offers, every open
 * league, a friend's code, a league of your own. Open without an account too;
 * the name is asked for under the contract.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, Lock, Settings } from 'lucide-react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { difficulty, num, offersOf, rankOf, seasonGoal, sortOpen, teamInfo, trackOf } from '@pitwall/shared';
import type { LobbyFilter, Offer, OpenLeague } from '@pitwall/shared';
import { get } from '@/api/client';
import type { Card } from '@/api/types';
import { starterOf } from '@/scene/avatar';
import { CAR_STILL } from '@/scene/assets';
import { Bust } from '@/scene/portrait';
import { useLeague } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, themeOf, useTheme } from '@/theme';
import { Coin, Seg, TeamMark } from '@/ui/bits';
import { useLayout } from '@/ui/layout';
import { Kerb } from '@/ui/marks';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span, useNow } from '@/ui/time';
import { ENGINEER_NAME } from '@/lib/next';
import { Field } from './basla';

const WHITE = '#FFFFFF';
const zone = () => -new Date().getTimezoneOffset();

/** The slats of a garage door, `down` of the way to the floor. */
function Door({ down, h }: { down: number; h: number }) {
  const n = Math.ceil((h * down) / 13);
  return <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h * down, overflow: 'hidden', pointerEvents: 'none' }}>{Array.from({ length: n }, (_, i) => <View key={i} style={{ height: 12, marginBottom: 1, backgroundColor: i === n - 1 ? '#8C8F96' : '#5C5F66' }} />)}</View>;
}

const H = 152;
function Garage({ c, on, onOpen, width }: { c: Card; on: boolean; onOpen: () => void; width: number }) {
  const t = themeOf(c.team);
  const now = serverNow();
  const next = c.phase === 'break' ? 'Kış arası' : c.step === 2 ? 'Yarış sürüyor' : `${c.step === 0 ? 'Sıralamaya' : 'Yarışa'} ${span((c.step === 0 ? c.qualiAt : c.raceAt) - now)}`;
  return (
    <Tap accessibilityLabel={`${teamInfo(c.team).name}, ${c.name}, ${c.position}. sırada. ${next}`} onPress={onOpen} style={{ width, height: H, backgroundColor: t.main, overflow: 'hidden', borderRadius: 4 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H * 0.3, backgroundColor: t.floor }} />
      <T c={t.on} style={{ position: 'absolute', right: 11, top: 5, fontFamily: F.wide, fontSize: 30, lineHeight: 36, letterSpacing: -1 }}>{c.position}</T>
      {CAR_STILL[c.team] && <Image source={CAR_STILL[c.team]} resizeMode="contain" style={{ position: 'absolute', left: width * 0.14, right: -10, bottom: 2, width: width * 0.9, height: H * 0.66 }} />}
      <View style={{ padding: 11 }}>
        <T v="h2" c={t.on} numberOfLines={1} style={{ paddingRight: 44 }}>{teamInfo(c.team).short}</T>
        <T v="small" c={t.on} numberOfLines={1}>{c.name}, {c.round}/{c.rounds}</T>
        <T v="small" c={t.on} tab style={{ fontFamily: F.bold, marginTop: 1 }}>{next}</T>
      </View>
      {c.parcels > 0 && <View style={{ position: 'absolute', left: 11, bottom: 9, backgroundColor: WHITE, borderRadius: 3, paddingHorizontal: 7 }}><T style={{ fontFamily: F.tightBold, fontSize: 14, lineHeight: 22 }}>{c.parcels} iş bitti</T></View>}
      {on && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: WHITE }} />}
    </Tap>
  );
}
/** An empty garage stands half open; a closed one has its price on the door. */
function Vacant({ width, price, onPress }: { width: number; price?: number; onPress: () => void }) {
  const t = useTheme();
  return (
    <Tap accessibilityLabel={price ? `Kapalı garaj, açmak ${price} jeton` : 'Boş garaj, takım bul'} onPress={onPress} style={{ width, height: H, overflow: 'hidden', borderRadius: 4, backgroundColor: price ? '#3B3E44' : t.night3 }}>
      {!price && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H * 0.34, backgroundColor: '#FFFFFF1F' }} />}
      <Door down={price ? 1 : 0.38} h={H} />
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
        {price ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', backgroundColor: '#17181A', borderRadius: 3, paddingHorizontal: 9, height: 32 }}><Lock size={15} color={WHITE} strokeWidth={2.6} /><Coin size={16} /><T v="row" c={WHITE}>{price}</T></View>
          : <><T v="h2" c={WHITE}>Boş garaj</T><T v="small" c={WHITE}>Bir takım daha al</T></>}
      </View>
    </Tap>
  );
}

function OfferCard({ o, width, onPress, now, i }: { o: Offer; width: number; onPress: () => void; now: number; i: number }) {
  const info = teamInfo(o.team);
  const t = themeOf(o.team);
  const goal = seasonGoal(info.expected);
  return (
    <Animated.View entering={FadeInRight.delay(90 * i).duration(240)}>
      <Tap accessibilityLabel={`${info.name} teklifi: ${difficulty(info.expected)}, ${o.league ? `${o.league.name}, ${o.league.humans} kişi` : 'yeni lig'}`} onPress={onPress} style={{ width, height: 178, backgroundColor: t.main, borderRadius: 4, overflow: 'hidden' }}>
        <View style={{ padding: 12 }}>
          <T v="h2" c={t.on} numberOfLines={1}>{info.short}</T>
          <T c={t.on} v="small" style={{ fontSize: 14 }}>{difficulty(info.expected)}, {goal === 1 ? 'şampiyonluk' : `hedef ilk ${goal}`}</T>
        </View>
        {CAR_STILL[o.team] && <Image source={CAR_STILL[o.team]} resizeMode="contain" style={{ position: 'absolute', left: 4, top: 46, width: width - 4, height: 82 }} />}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.deep, paddingHorizontal: 12, paddingVertical: 7 }}>
          <T c={WHITE} style={{ fontFamily: F.bold, fontSize: 14, lineHeight: 18 }} numberOfLines={1}>{o.league ? o.league.name : 'Yeni lig'}</T>
          <T c={WHITE} tab style={{ fontFamily: F.tight, fontSize: 14, lineHeight: 18 }} numberOfLines={1}>{o.league ? `${o.league.humans} kişi, yarışa ${span(o.league.raceAt - now)}` : 'İlk koltuk senin'}</T>
        </View>
      </Tap>
    </Animated.View>
  );
}

function LeagueRow({ l, now, onPress, first }: { l: OpenLeague; now: number; onPress: () => void; first: boolean }) {
  const t = useTheme();
  return (
    <Tap accessibilityLabel={`${l.name}, ${l.humans} kişi, ${l.free.length} boş koltuk, ${l.round}. yarış`} onPress={onPress} style={{ paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: t.night3, gap: 9 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <T v="h3" c={WHITE} numberOfLines={1} style={{ flex: 1 }}>{l.name}</T>
        <T v="row" c={WHITE}>{l.humans} kişi</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[...l.free.map((k) => [k, true] as const), ...Array.from({ length: l.humans }, (_, i) => [`dolu${i}`, false] as const)].map(([k, free]) => (free ? <TeamMark key={k} team={k} size={21} /> : <View key={k} style={{ width: 21, height: 21, borderRadius: 4, borderWidth: 2, borderColor: '#85888F' }} />))}
      </View>
      <T c={C.asphaltInk2} tab style={{ fontFamily: F.tight, fontSize: 15, lineHeight: 19 }}>{l.round}. yarış, {trackOf(l.track).country}. {span(l.raceAt - now)} sonra{l.near ? '' : ', senin akşamın değil'}</T>
    </Tap>
  );
}

export default function Lobby() {
  const router = useRouter();
  const t = useTheme();
  const l = useLayout();
  const now = useNow(30_000);
  const { token, home, current, refresh, open, dropped } = useSession();
  const [list, setList] = useState<OpenLeague[] | null>(null);
  const [by, setBy] = useState<LobbyFilter>('fit');
  const [ask, setAsk] = useState(false);
  const [code, setCode] = useState('');
  const load = useCallback(() => { void get<{ leagues: OpenLeague[] }>(`/league/open?utcOffset=${zone()}`).then((r) => setList((old) => (r.ok ? r.data.leagues : old ?? []))); }, []);
  useFocusEffect(useCallback(() => {
    load();
    if (useSession.getState().token) void useSession.getState().refresh();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, [load]));
  useEffect(() => { if (token && !home) void refresh(); }, [token, home, refresh]);
  const day = Math.floor((serverNow() + zone() * 60_000) / 86_400_000);
  const offers = useMemo(() => (list ? offersOf(list.filter((x) => !home?.leagues.some((c) => c.name === x.name)), day) : []), [list, day, home?.leagues]);
  const rows = useMemo(() => (list ? sortOpen(list, by) : []), [list, by]);
  const mine = home?.leagues ?? [];
  const free = home ? home.slots - mine.length : 1;
  const xp = home?.profile.xp ?? 0;
  const { rank, share } = rankOf(xp);

  const enter = async (id: string) => {
    open(id);
    await useLeague.getState().load(id);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/garaj');
  };
  // Somebody new goes straight to the contract; an account that plays already sees the league's seats first.
  const take = (o: Offer) => router.push({ pathname: token ? '/takim-sec' : '/sozlesme', params: token ? { ilk: o.team, ...(o.league ? { code: o.league.code } : {}) } : { team: o.team, ...(o.league ? { code: o.league.code } : {}) } });

  const pad = 16;
  const gutter = l.wide ? l.right : 0;
  const side = l.wide ? Math.round(Math.min(300, l.width * 0.33)) : 0;
  const room = (l.wide ? l.width - side - l.left - l.right : l.width) - pad * 2;
  // Wide enough that the next door always shows a little.
  const half = Math.min(204, (room - 10) / (l.wide ? 2.2 : 1.85));
  const you = (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
      <Bust alive id={starterOf(home?.avatar ?? null)} team={mine.find((c) => c.id === current)?.team ?? mine[0]?.team ?? null} width={l.wide ? 104 : 96} height={l.wide ? 118 : 108} head={0.62} style={{ marginLeft: -8 }} />
      <View style={{ flex: 1, paddingBottom: 12 }}>
        <T v="h1" c={t.on} numberOfLines={1} adjustsFontSizeToFit>{home?.profile.nicknameBase ?? 'Yeni patron'}</T>
        <T c={t.on} v="small" style={{ fontSize: 14 }}>{rank.name}</T>
        <Kerb value={share} wall height={9} style={{ marginTop: 7 }} />
      </View>
    </View>
  );
  const facts = home && (
    <View style={{ flexDirection: 'row', gap: 20, alignItems: 'center' }}>
      <Tap accessibilityLabel={`${home.profile.jeton} jeton, mağazayı aç`} onPress={() => router.push('/magaza')} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7 }}><Coin size={20} /><T v="num" c={t.on}>{num(home.profile.jeton)}</T></Tap>
      <Tap accessibilityLabel="Kariyerini aç" onPress={() => router.push('/kariyer')} style={{ minHeight: 44, justifyContent: 'center' }}><T v="strong" c={t.on}>Kariyer</T></Tap>
      <View style={{ flex: 1 }} />
      <Tap accessibilityLabel="Ayarlar" onPress={() => router.push('/ayarlar')} style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}><Settings size={22} color={t.on} strokeWidth={2.2} /></Tap>
    </View>
  );
  const doors = home && (mine.length > 0 || home.slots > 1) && (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginLeft: -pad, marginRight: -pad - gutter, flexGrow: 0 }} contentContainerStyle={{ paddingLeft: pad, paddingRight: pad + gutter, gap: 10 }}>
      {mine.map((c) => <Garage key={c.id} c={c} on={c.id === current} onOpen={() => void enter(c.id)} width={half} />)}
      {Array.from({ length: Math.max(0, free) }, (_, i) => <Vacant key={`b${i}`} width={half} onPress={() => router.push({ pathname: '/takim-sec' })} />)}
      {home.slots < home.maxSlots && <Vacant width={half} price={home.prices.slot} onPress={() => router.push('/magaza')} />}
    </ScrollView>
  );
  const calls = free > 0 && (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <Bust alive id="e1" team={mine[0]?.team ?? null} width={72} height={66} style={{ marginLeft: -8 }} />
        <T c={WHITE} style={{ flex: 1, fontSize: 17, lineHeight: 23, paddingBottom: 6 }}><T c={WHITE} style={{ fontFamily: F.bold, fontSize: 17, lineHeight: 23 }}>{ENGINEER_NAME}: </T>{dropped ? 'Dört gün uğramadın, koltuğuna bot oturdu. Kariyerin duruyor, üç takım seni bekliyor.' : mine.length ? 'Telefon susmuyor. Üç takım daha seni istiyor.' : 'Patron, üç takım seninle görüşmek istiyor.'}</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginLeft: -pad, marginRight: -pad - gutter }} contentContainerStyle={{ paddingLeft: pad, paddingRight: pad + gutter, gap: 10, minHeight: 178 }}>
        {offers.map((o, i) => <OfferCard key={o.team} o={o} i={i} now={now} width={Math.max(168, Math.min(230, (room - 20) / (l.wide ? 3 : 2.15)))} onPress={() => take(o)} />)}
      </ScrollView>
    </View>
  );
  const all = free > 0 && (
    <View>
      <T v="h2" c={WHITE} accessibilityRole="header" style={{ marginBottom: 10 }}>Bütün ligler</T>
      <Seg on="asphalt" items={[{ key: 'fit', label: 'Sana uygun' }, { key: 'crowd', label: 'Kalabalık' }, { key: 'fresh', label: 'Yeni başlayan' }]} value={by} onChange={setBy} />
      <Animated.View key={by} entering={FadeInDown.duration(160)} style={{ marginTop: 6 }}>
        {rows.map((x, i) => <LeagueRow key={x.code} l={x} now={now} first={i === 0} onPress={() => router.push({ pathname: '/takim-sec', params: { code: x.code } })} />)}
        {list && rows.length === 0 && <View style={{ paddingVertical: 16, gap: 12 }}><T c={WHITE}>Bu akşam açık lig yok. İlk koltuğa sen otur, ligi biz açalım.</T><Btn label="Yeni ligde başla" kind="light" onPress={() => router.push('/takim-sec')} /></View>}
      </Animated.View>
    </View>
  );
  const friends = (
    <View style={{ gap: 10 }}>
      <T v="h2" c={WHITE} accessibilityRole="header">Arkadaşınla</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Btn label="Kodla katıl" kind="line" size="s" disabled={free <= 0} onPress={() => setAsk(true)} style={{ borderWidth: 2, borderColor: WHITE }} /></View>
        {home && <View style={{ flex: 1 }}><Btn label="Kendi ligini kur" kind="line" size="s" onPress={() => router.push(free > 0 ? '/lig-kur' : '/magaza')} style={{ borderWidth: 2, borderColor: WHITE }} /></View>}
      </View>
      {free <= 0 && <T v="small" c={C.asphaltInk2}>Garajların dolu. Bir takımı bırak ya da yeni garaj aç.</T>}
    </View>
  );
  const back = router.canGoBack() && <Tap accessibilityLabel="Geri" onPress={() => router.back()} style={{ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={27} color={t.on} strokeWidth={2.4} /></Tap>;
  return (
    <View style={{ flex: 1, flexDirection: l.wide ? 'row' : 'column', backgroundColor: t.night }}>
      <StatusBar style={t.on === WHITE ? 'light' : 'dark'} hidden={l.wide} />
      <View style={[{ backgroundColor: t.main, paddingHorizontal: pad }, l.wide ? { width: side + l.left, paddingLeft: l.left + pad, paddingTop: 10, justifyContent: 'space-between' } : { paddingTop: l.top + 2 }]}>
        {back || (l.wide ? <T v="h2" c={t.on} accessibilityRole="header" style={{ paddingTop: 8 }}>Pit Wall</T> : null)}
        <View>{you}{facts}{l.wide && <View style={{ height: Math.max(l.bottom, 12) }} />}</View>
      </View>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: pad, paddingRight: pad + (l.wide ? l.right : 0), paddingBottom: l.bottom + 28, gap: 26 }}>
        {doors}
        {calls}
        {all}
        {friends}
      </ScrollView>
      <Sheet open={ask} onClose={() => setAsk(false)} title="Lig kodu" note="Arkadaşının paylaştığı altı harf." foot={<Btn label="Ligi bul" disabled={code.trim().length !== 6} onPress={() => { setAsk(false); router.push({ pathname: '/takim-sec', params: { code: code.trim().toUpperCase() } }); }} />}>
        <Field label="Kod" value={code} onChangeText={(x) => setCode(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} autoFocus maxLength={6} style={{ fontFamily: F.wide, fontSize: 26, letterSpacing: 3, minHeight: 62 }} />
      </Sheet>
    </View>
  );
}
