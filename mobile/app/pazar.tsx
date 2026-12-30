import { useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_DRIVERS, ROLE_LABEL, ROLE_TEXT, money, overall, saleChance, seatDrivers, teamInfo, valueOfPerson } from '@pitwall/shared';
import type { Driver, Listing } from '@pitwall/shared';
import { Bust, Face } from '@/scene/portrait';
import { Skills, mood } from '@/screens/driver';
import { useLeague, useView } from '@/store/league';
import { serverNow } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { Line, PaintTabs } from '@/ui/bits';
import { Empty, Head, TopCap } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

type Sort = 'power' | 'cheap' | 'young';
const tag = (m: Listing): { text: string; c: string } => {
  const r = m.price / Math.max(0.1, valueOfPerson(m.person));
  return r < 0.94 ? { text: `▼ %${Math.round((1 - r) * 100)} ucuz`, c: C.good } : r > 1.12 ? { text: `▲ %${Math.round((r - 1) * 100)} pahalı`, c: C.bad } : { text: 'değerinde', c: C.ink2 };
};

function Market() {
  const v = useView();
  const t = useTheme();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'driver' | 'staff'>(params.tab === 'staff' ? 'staff' : 'driver');
  const [sort, setSort] = useState<Sort>('power');
  const [open, setOpen] = useState<string | null>(null);
  const [a, b] = seatDrivers(v.me);
  const weak = Math.min(overall(a), overall(b));
  const mine = v.market.filter((m) => m.seller === v.me.key);
  const list = useMemo(() => {
    const power = (m: Listing) => (m.person.kind === 'driver' ? overall(m.person) : m.person.skill);
    return v.market.filter((m) => m.person.kind === tab && m.seller !== v.me.key).sort((x, y) => (sort === 'power' ? power(y) - power(x) : sort === 'cheap' ? x.price / valueOfPerson(x.person) - y.price / valueOfPerson(y.person) : x.person.age - y.person.age));
  }, [v.market, v.me.key, tab, sort]);
  const m = v.market.find((x) => x.id === open) ?? null;
  const p = m?.person;
  const full = v.me.drivers.length >= MAX_DRIVERS;
  const buy = async () => {
    if (!m || !p) return;
    if (await act({ do: 'buy', listing: m.id })) {
      say(`${p.name} artık senin takımında.`, 'good');
      setOpen(null);
    }
  };
  const next: Record<Sort, Sort> = { power: 'cheap', cheap: 'young', young: 'power' };
  const name: Record<Sort, string> = { power: 'Güce göre', cheap: 'Ucuza göre', young: 'Yaşa göre' };
  return (
    <View style={{ flex: 1, backgroundColor: C.sheet }}>
      <Head title="Pazar" right={<T tab c={t.on} style={{ fontFamily: F.tightBold, fontSize: 20 }}>{money(v.me.money)}</T>} style={{ paddingBottom: 0 }}><View style={{ marginLeft: -6, marginTop: 6 }}><PaintTabs items={[{ key: 'driver', label: 'Sürücüler' }, { key: 'staff', label: 'Teknik ekip' }]} value={tab} onChange={setTab} /></View></Head>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + 30 }}>
        {tab === 'driver' && mine.map((x) => (
          <View key={x.id} style={{ height: 96, backgroundColor: t.second, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderBottomWidth: 1, borderBottomColor: t.main }}>
            <Bust id={x.person.face} team={v.me.key} width={100} height={92} style={{ alignSelf: 'flex-end' }} />
            <Tap accessibilityLabel={`${x.person.name} satışını geri çek`} disabled={busy} onPress={() => void act({ do: 'unlist', listing: x.id })} style={{ minHeight: 60, justifyContent: 'center', width: width - 226 }}><T v="h3" c={t.onSecond} numberOfLines={1}>{x.person.name}</T><T c={t.onSecond}>{money(x.price)} istedin</T><T v="strong" c={t.onSecond} style={{ textDecorationLine: 'underline' }}>Geri çek</T></Tap>
            <View style={{ flex: 1, alignItems: 'flex-end', paddingRight: S.edge }}><T c={t.onSecond} style={{ fontFamily: F.wide, fontSize: 28, lineHeight: 32 }}>%{Math.round(saleChance(x.price, valueOfPerson(x.person), serverNow() - x.at) * 100)}</T><T v="cell" c={t.onSecond}>bir günde satılır</T></View>
          </View>
        ))}
        <View style={{ backgroundColor: C.card }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.edge, height: 58 }}><T v="h2">{list.length} {tab === 'driver' ? 'sürücü' : 'kişi'}</T><Tap accessibilityLabel={`${name[sort]} sıralı, değiştir`} onPress={() => setSort(next[sort])} style={{ height: 48, flexDirection: 'row', alignItems: 'center', gap: 7 }}><T v="h3" style={{ fontSize: 15 }}>{name[sort]}</T><Svg width={15} height={15} viewBox="0 0 24 24"><Path d="M4 8l8 8 8-8" fill="none" stroke={C.ink} strokeWidth={3} /></Svg></Tap></View>
          {list.map((x) => {
            const g = tag(x);
            const d = x.person.kind === 'driver' ? x.person : null;
            const power = d ? overall(d) : (x.person as { skill: number }).skill;
            const reach = d ? d.potential : power;
            const share = (n: number) => `${Math.max(3, Math.min(100, ((n - 50) / 50) * 100))}%` as const;
            return (
              <Tap key={x.id} accessibilityLabel={`${x.person.name}, gücü ${power}, ${money(x.price)}, ${g.text}`} onPress={() => setOpen(x.id)} style={{ height: 106, flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line }}>
                <Bust id={x.person.face} team={x.seller} width={102} height={100} style={{ alignSelf: 'flex-end' }} />
                <View style={{ flex: 1, paddingTop: 13 }}>
                  <T v="h3" numberOfLines={1}>{x.person.name}</T>
                  <T v="small" c={C.ink2} numberOfLines={1} style={{ fontSize: 14 }}>{d ? `${d.age} yaşında${x.seller ? `, ${teamInfo(x.seller).short}` : ''}` : ROLE_LABEL[(x.person as { role: 'coach' }).role]}</T>
                  <View style={{ height: 12, backgroundColor: '#E4E5DF', marginTop: 9, width: 150 }}><View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: share(reach), backgroundColor: t.pale }} /><View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: share(power), backgroundColor: t.ink }} /></View>
                  <View style={{ width: 150, height: 20, marginTop: 1 }}><T tab style={{ position: 'absolute', left: share(power), marginLeft: -18, fontFamily: F.tightBold, fontSize: 15 }}>{power}</T>{reach > power + 5 && <T tab c={C.ink2} style={{ position: 'absolute', left: share(reach), marginLeft: -18, fontFamily: F.tight, fontSize: 15 }}>{reach}</T>}</View>
                </View>
                <View style={{ alignItems: 'flex-end', paddingTop: 13, paddingRight: S.edge }}><T style={{ fontFamily: F.wideBold, fontSize: 18, lineHeight: 23 }}>{money(x.price)}</T><T v="strong" c={g.c} style={{ fontSize: 14 }}>{g.text}</T></View>
              </Tap>
            );
          })}
        </View>
        {list.length === 0 && <View style={{ paddingHorizontal: S.edge }}><Empty title="Bugün kimse yok" text="Pazar her yarıştan sonra yenilenir. Yarın sabah uğra." /></View>}
        <T c={C.ink2} style={{ padding: S.edge }}>{tab === 'driver' ? 'Koyu şerit bugünkü gücü, açık şerit varabileceği yer. ' : ''}Pazar her yarıştan sonra yenilenir. İlk alan kapar, öteki takımlar da bakıyor.</T>
      </ScrollView>
      <TopCap />
      <Sheet open={!!m} onClose={() => setOpen(null)} title={p?.name} note={p ? (p.kind === 'driver' ? `${p.age} yaş, ${mood((p as Driver).form)}` : `${ROLE_LABEL[p.role]}, ${p.age} yaş`) : ''} foot={m && p ? <><Btn label={full && p.kind === 'driver' ? 'Kadroda yer yok' : 'Satın al'} note={money(m.price)} disabled={busy || v.me.money < m.price || (full && p.kind === 'driver') || v.phase !== 'racing'} onPress={() => void buy()} />{v.me.money < m.price ? <T v="small" c={C.bad}>Bütçen {money(m.price - v.me.money)} eksik.</T> : null}</> : null}>
        {p && m && (
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
              <Face id={p.face} team={m.seller} size={104} />
              <View style={{ flex: 1 }}>
                <T v="hero" c={t.ink}>{p.kind === 'driver' ? overall(p) : p.skill}</T>
                <T c={C.ink2}>{p.kind === 'driver' ? (p.potential > overall(p) ? `Çalışırsa ${p.potential} olabilir.` : 'Zirvesinde.') : ROLE_TEXT[p.role]}</T>
              </View>
            </View>
            {p.kind === 'driver' && <Skills d={p} />}
            <View>
              <Line label="Değeri" value={money(valueOfPerson(p))} />
              <Line label="Maaşı" note="Her yarıştan sonra" value={money(p.wage)} last={p.kind === 'staff'} />
              {p.kind === 'driver' && <Line label="Senin zayıf koltuğun" value={`${weak}`} note={overall(p) > weak ? `${overall(p) - weak} puan güçlenirsin` : 'Bu sürücü daha güçlü değil, yedek ya da yatırım olur'} last />}
              {p.kind === 'staff' && v.me.staff[p.role] ? <T v="small" c={C.ink2} style={{ marginTop: 8 }}>Şimdiki {v.me.staff[p.role]!.name} ({v.me.staff[p.role]!.skill}) ayrılır.</T> : null}
            </View>
          </View>
        )}
      </Sheet>
    </View>
  );
}

export default needLeague(Market);
