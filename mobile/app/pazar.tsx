import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { MAX_DRIVERS, ROLE_LABEL, ROLE_TEXT, STYLE, money, overall, saleChance, seatDrivers, styleOf, teamInfo, valueOfPerson } from '@pitwall/shared';
import type { Driver } from '@pitwall/shared';
import { Bust, Face } from '@/scene/portrait';
import { Skills, Style, mood } from '@/screens/driver';
import { Mark } from '@/screens/market-strip';
import type { OnSale } from '@/screens/market-strip';
import { Offers } from '@/screens/paddock';
import { useLeague, useView } from '@/store/league';
import { serverNow } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { Line, PaintTabs, Seg } from '@/ui/bits';
import { usePage } from '@/ui/layout';
import { Empty, Head, Page } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span, useNow } from '@/ui/time';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

type Sort = 'power' | 'new' | 'cheap' | 'young';
const SORTS: { key: Sort; label: string }[] = [{ key: 'power', label: 'Güçlü' }, { key: 'new', label: 'Yeni' }, { key: 'cheap', label: 'Ucuz' }, { key: 'young', label: 'Genç' }];
/** One name: how strong, how much stronger than the weaker seat, what it costs and who else is looking. */
function Row({ x, now, weak, onPress }: { x: OnSale; now: number; weak: number; onPress: () => void }) {
  const p = x.person;
  const power = p.kind === 'driver' ? overall(p) : p.skill;
  const up = p.kind === 'driver' ? power - weak : 0;
  const cheaper = !!x.first && x.first - x.price > 0.05;
  const style = p.kind === 'driver' ? styleOf(p) : 'even';
  const line = p.kind === 'driver' ? `${p.age} yaş${style !== 'even' ? `, ${STYLE[style].label.toLocaleLowerCase('tr')}` : x.seller ? `, ${teamInfo(x.seller).short}` : ''}` : ROLE_LABEL[p.role];
  return (
    <Tap accessibilityLabel={`${p.name}, gücü ${power}, ${money(x.price)}${up > 0 ? `, sürücünden ${up} puan güçlü` : ''}${x.wanted ? `, ${x.wanted} takım bakıyor` : ''}`} onPress={onPress} style={{ height: 112, flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: x.star ? '#FFF6DE' : C.card }}>
      <Bust id={p.face} team={x.seller} width={98} height={104} style={{ alignSelf: 'flex-end' }} />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 24 }}>{p.name}</T>
        <T c={C.ink2} numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 20 }}>{line}</T>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
          <T style={{ fontFamily: F.say, fontSize: 28, lineHeight: 32 }}>{power}</T>
          {p.kind === 'driver' && p.potential > power + 1 ? <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}>{p.potential} olabilir</T> : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', justifyContent: 'center', paddingLeft: 8, paddingRight: S.edge, gap: 1 }}>
        <Mark m={x} now={now} />
        <T style={{ fontFamily: F.say, fontSize: 22, lineHeight: 26 }}>{money(x.price)}</T>
        {cheaper ? <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 19, textDecorationLine: 'line-through' }}>{money(x.first!)}</T> : null}
        {up > 0 ? <T c={C.good} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 20 }}>sürücünden +{up}</T> : x.wanted ? <T c={C.bad} style={{ fontFamily: F.big, fontSize: 16.5, lineHeight: 20 }}>{x.wanted} takım bakıyor</T> : null}
      </View>
    </Tap>
  );
}

function Market() {
  const v = useView();
  const t = useTheme();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const page = usePage(false, 0.32);
  const width = page.body;
  const params = useLocalSearchParams<{ tab?: string; /** the listing to open on */ kim?: string }>();
  const now = useNow(30_000);
  const [tab, setTab] = useState<'driver' | 'staff'>(params.tab === 'staff' ? 'staff' : 'driver');
  const [sort, setSort] = useState<Sort>('power');
  const [open, setOpen] = useState<string | null>(params.kim ?? null);
  const [a, b] = seatDrivers(v.me);
  const weak = Math.min(overall(a), overall(b));
  const ratio = (x: OnSale) => x.price / Math.max(0.1, valueOfPerson(x.person));
  const mine = v.market.filter((m) => m.seller === v.me.key);
  const list = useMemo(() => {
    const power = (q: OnSale) => (q.person.kind === 'driver' ? overall(q.person) : q.person.skill);
    return v.market.filter((m) => m.person.kind === tab && m.seller !== v.me.key).sort((x, y) => Number(!!y.star) - Number(!!x.star) || (sort === 'power' ? power(y) - power(x) : sort === 'new' ? y.at - x.at : sort === 'cheap' ? ratio(x) - ratio(y) : x.person.age - y.person.age));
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
  return (
    <View style={{ flex: 1, backgroundColor: C.sheet }}>
      <Page stay ground={C.card} share={0.32} head={<Head title="Pazar" right={<T tab c={t.on} style={{ fontFamily: F.tightBold, fontSize: 22.5 }}>{money(v.me.money)}</T>} style={{ paddingBottom: 0 }}><View style={{ marginLeft: -6, marginTop: 6 }}><PaintTabs items={[{ key: 'driver', label: 'Sürücüler' }, { key: 'staff', label: 'Teknik ekip' }]} value={tab} onChange={setTab} up={page.wide} /></View></Head>}>
        {tab === 'driver' && <Offers first />}
        {tab === 'driver' && mine.map((x) => (
          <View key={x.id} style={{ height: 96, backgroundColor: t.second, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderBottomWidth: 1, borderBottomColor: t.main }}>
            <Bust id={x.person.face} team={v.me.key} width={100} height={92} style={{ alignSelf: 'flex-end' }} />
            <Tap accessibilityLabel={`${x.person.name} satışını geri çek`} disabled={busy} onPress={() => void act({ do: 'unlist', listing: x.id })} style={{ minHeight: 60, justifyContent: 'center', width: width - 226 }}><T v="h3" c={t.onSecond} numberOfLines={1}>{x.person.name}</T><T c={t.onSecond}>{money(x.price)} istedin</T><T v="strong" c={t.onSecond} style={{ textDecorationLine: 'underline' }}>Geri çek</T></Tap>
            <View style={{ flex: 1, alignItems: 'flex-end', paddingRight: S.edge }}><T c={t.onSecond} style={{ fontFamily: F.wide, fontSize: 32, lineHeight: 37 }}>%{Math.round(saleChance(x.price, valueOfPerson(x.person), serverNow() - x.at) * 100)}</T><T v="cell" c={t.onSecond}>bir günde satılır</T></View>
          </View>
        ))}
        <View style={{ backgroundColor: C.card }}>
          <View style={{ backgroundColor: C.lane, paddingHorizontal: S.edge, paddingVertical: 11 }}><T c="#FFFFFF" style={{ fontFamily: F.big, fontSize: 18, lineHeight: 22 }}>{v.phase === 'racing' ? `Yeni isim ${span(v.marketAt - now)} sonra, bekleyen ucuzlar` : 'Kış arası, pazar kapalı'}</T></View>
          {v.phase === 'racing' && <View style={{ paddingHorizontal: S.edge, paddingTop: 12, paddingBottom: 12 }}><Seg items={SORTS} value={sort} onChange={setSort} /></View>}
          {v.phase === 'racing' && list.map((x) => <Row key={x.id} x={x} now={now} weak={weak} onPress={() => setOpen(x.id)} />)}
        </View>
        {v.phase !== 'racing' ? <View style={{ paddingHorizontal: S.edge }}><Empty title="Herkes evinde" text={`Pazar yeni sezonla açılır${v.nextSeasonAt ? `, ${span(v.nextSeasonAt - now)} sonra` : ''}. Bütçen de yenilenir.`} /></View> : list.length === 0 && <View style={{ paddingHorizontal: S.edge }}><Empty title="Pazar boş" text="Günde sekiz kez yeni sürücü gelir." /></View>}
      </Page>
      <Sheet open={!!m} onClose={() => setOpen(null)} title={p?.name} note={p ? (p.kind === 'driver' ? `${p.age} yaş, ${(p as Driver).last ? 'son sezonu' : mood((p as Driver).form)}` : `${ROLE_LABEL[p.role]}, ${p.age} yaş`) : ''} foot={m && p ? <><Btn label={full && p.kind === 'driver' ? 'Kadroda yer yok' : 'Satın al'} note={money(m.price)} disabled={busy || v.me.money < m.price || (full && p.kind === 'driver') || v.phase !== 'racing'} onPress={() => void buy()} />{v.me.money < m.price ? <T v="small" c={C.bad}>Bütçen {money(m.price - v.me.money)} eksik.</T> : null}</> : null}>
        {p && m && (
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
              <Face id={p.face} team={m.seller} size={104} />
              <View style={{ flex: 1 }}>
                <T v="hero" c={t.ink}>{p.kind === 'driver' ? overall(p) : p.skill}</T>
                <T c={C.ink2}>{p.kind === 'driver' ? (p.potential > overall(p) ? `En çok ${p.potential} olabilir.` : 'Zirvesinde.') : ROLE_TEXT[p.role]}</T>
              </View>
            </View>
            {p.kind === 'driver' && <Style d={p} />}
            {p.kind === 'driver' && <Skills d={p} />}
            <View>
              {m.wanted ? <Line label={`${m.wanted} takım daha bakıyor`} value="acele et" tone="bad" /> : null}
              {m.seller === null ? <Line label={m.star ? 'Yalnız bugün burada' : m.until <= v.round ? 'Bu yarıştan sonra gider' : 'Pazarda kalacağı süre'} value={m.star || m.until <= v.round ? span(v.rounds[v.round - 1].endAt - now) : `${m.until - v.round + 1}`} /> : null}
              <Line label="Değeri" value={money(valueOfPerson(p))} />
              <Line label="Maaşı" note="Her yarıştan sonra" value={money(p.wage)} last={p.kind === 'staff'} />
              {p.kind === 'driver' && <Line label="Zayıf sürücün" value={`${weak}`} note={overall(p) > weak ? `${overall(p) - weak} puan güçlenirsin` : 'Şimdiki sürücünden güçlü değil'} last />}
              {p.kind === 'staff' && v.me.staff[p.role] ? <T v="small" c={C.ink2} style={{ marginTop: 8 }}>Şimdiki {v.me.staff[p.role]!.name} ({v.me.staff[p.role]!.skill}) ayrılır.</T> : null}
            </View>
          </View>
        )}
      </Sheet>
    </View>
  );
}

export default needLeague(Market);
