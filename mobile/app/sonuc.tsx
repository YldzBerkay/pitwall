/** After the flag: how it ended, why, and what it brought. */
import { useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { SlideInUp } from 'react-native-reanimated';
import { X } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { PRESENTERS, WHO, brandOf, lapTime, lastName, teamInfo, millions, money, num, numEk, racePointsXp, raceTarget, rankOf, trackOf } from '@pitwall/shared';
import type { RaceResultRow } from '@pitwall/shared';
import { useAdReady, watchAd } from '@/lib/ads';
import { CAR_TOP } from '@/scene/assets';
import { LivePodium } from '@/scene/cast';
import { Bust, Person } from '@/scene/portrait';
import { PosChart } from '@/screens/pos-chart';
import { useLeague, useView } from '@/store/league';
import { useSession } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { Thing } from '@/ui/board';
import { Kerb } from '@/ui/marks';
import { useLayout, usePage } from '@/ui/layout';
import { Band, Bleed, Empty, Head, Page } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

/** One of the player's two: the number that hangs over them, and how far they came. The plate drops in on its wires, like the board in the garage. */
function Mine({ r, width, height, first }: { r: RaceResultRow; width: number; height: number; first: boolean }) {
  const t = useTheme();
  const calm = useSession((s) => s.settings.calm);
  const out = r.status !== 'finished';
  const from = out ? `${r.laps}. turda kaldı` : r.grid === r.pos ? 'yerini korudu' : `${numEk(r.grid, 'den')} geldi`;
  // Where there is little height the plate hangs beside the driver instead of over them.
  const low = height < 290;
  const pw = low ? Math.min(width * 0.4, height * 0.4) : Math.min(width * 0.56, first ? 110 : 97, height * 0.275);
  const ph = pw * 1.385;
  const wire = low ? (first ? 14 : 30) : first ? 8 : 24;
  const body = low ? Math.min(width * 0.78, height * 0.86) : width * 0.92;
  return (
    <View style={{ width, height, overflow: 'hidden' }} accessible accessibilityLabel={`${r.driver}, ${out ? (r.status === 'mechanical' ? 'arıza' : 'kaza') : `${r.pos}.`}, ${from}`}>
      <Person alive id={r.face} team={r.team} width={body} fade={out} style={{ position: 'absolute', left: low ? width - body * 0.86 : (width - body) / 2, bottom: 44 - body * 0.1 }} />
      <Animated.View entering={calm ? undefined : SlideInUp.springify().damping(13).stiffness(95).delay(first ? 80 : 220)} style={{ position: 'absolute', top: 0, left: low ? 12 : (width - pw) / 2 }}>
        {[0.24, 0.76].map((x) => <View key={x} style={{ position: 'absolute', left: pw * x, top: -160, width: 2.5, height: 160 + wire + 4, backgroundColor: '#B4BCC1' }} />)}
        <Thing name="plaka" color={out ? '#C9CFCB' : first ? t.tab : '#F1EFE4'} width={pw} height={ph} style={{ marginTop: wire }}>
          <T c={first && !out ? t.onTab : '#1B2124'} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: 0, right: 0, top: out ? ph * 0.34 : ph * 0.05, textAlign: 'center', fontFamily: out ? F.sign : F.wide, fontSize: out ? pw * 0.3 : r.pos > 9 ? pw * 0.94 : pw * 1.2, lineHeight: out ? pw * 0.4 : ph * (r.pos > 9 ? 0.99 : 1) }}>{out ? (r.status === 'mechanical' ? 'ARIZA' : 'KAZA') : r.pos}</T>
        </Thing>
      </Animated.View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 44, backgroundColor: t.nav, alignItems: 'center', justifyContent: 'center' }}>
        <T c="#FFFFFF" numberOfLines={1} style={{ fontFamily: F.say, fontSize: 18.5, lineHeight: 21 }}>{lastName(r.driver)}</T>
        <T c={C.laneInk2} numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 15.5, lineHeight: 18 }}>{from}{r.points ? `, ${r.points} puan` : ''}</T>
      </View>
    </View>
  );
}

const Mark = ({ good }: { good: boolean }) => <Svg width={16} height={16} viewBox="0 0 16 16" style={{ marginTop: 4 }}><Path d={good ? 'M8 2l7 12H1z' : 'M8 14l7-12H1z'} fill={good ? C.good : C.bad} /></Svg>;

/** What the player's own decisions were worth, in seconds against the middle of the field. */
function Decisions({ rows, wet, all }: { rows: RaceResultRow[]; wet: boolean; all: RaceResultRow[] }) {
  const mine = rows.filter((r) => r.ledger);
  if (!mine.length) return null;
  const gaps = all.filter((r) => r.gap !== null).map((r) => r.gap!);
  const place = gaps.length > 2 ? gaps[gaps.length - 1] / (gaps.length - 1) : 0;
  const lines = [['plan', 'Strateji ve lastik'], ...(wet ? [['wet', 'Yağmur lastiği']] : []), ['crew', 'Pit ekibi'], ['engine', 'Motorun yaşı']] as [keyof NonNullable<RaceResultRow['ledger']>, string][];
  const cell = (x: number) => <T tab right c={Math.abs(x) < 0.5 ? C.ink2 : x > 0 ? C.good : C.bad} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ width: 78, marginLeft: 8, fontFamily: F.tightBold, fontSize: 18, lineHeight: 22 }}>{Math.abs(x) < 0.05 ? '0' : `${x > 0 ? '+' : '−'}${num(Math.abs(x), 1)} sn`}</T>;
  return (
    <Band title="Kararların ne kazandırdı">
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingBottom: 6 }}>
        <T c={C.ink2} style={{ flex: 1, fontFamily: F.lean, fontSize: 16, lineHeight: 20 }}>Rakiplerin ortasına göre</T>
        {mine.map((r) => <T key={r.car} right numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ width: 78, marginLeft: 8, fontFamily: F.lean, fontSize: 16, lineHeight: 20 }}>{lastName(r.driver)}</T>)}
      </View>
      {lines.map(([k, label]) => (
        <View key={k} accessible accessibilityLabel={`${label}: ${mine.map((r) => `${lastName(r.driver)} ${num(r.ledger![k], 1)} saniye`).join(', ')}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.line }}>
          <T numberOfLines={1} style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{label}</T>
          {mine.map((r) => <View key={r.car}>{cell(r.ledger![k])}</View>)}
        </View>
      ))}
      {place > 0 && <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 20, paddingTop: 10 }}>Bu yarışta bir sıra yaklaşık {num(place, 1)} saniyeydi.</T>}
    </Band>
  );
}

function Result() {
  const v = useView();
  const router = useRouter();
  const t = useTheme();
  const { bottom, top, height, wide } = useLayout();
  const col = usePage(false, 0.46).head;
  const { home } = useSession();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const s = v.last;
  useAdReady(v.me.raceAd > 0 && (home?.ads.left ?? 0) > 0);
  if (!s) return <View style={{ flex: 1, backgroundColor: C.sheet }}><Head title="Sonuç" close /><Band tone="sheet"><Empty title="Henüz yarış yok" text="İlk yarıştan sonra sonuç burada görünür." /></Band></View>;
  const track = trackOf(s.track);
  const mine = s.rows.filter((r) => r.team === v.me.key).sort((a, b) => a.pos - b.pos);
  const target = raceTarget(v.me.goal);
  const met = mine[0].pos <= target;
  const { why } = v;
  const of = (k: string) => v.me.finance.filter((f) => f.round === s.round && f.kind === k);
  const sum = (k: string) => of(k).reduce((a, f) => a + f.amount, 0);
  const book = [
    { l: 'Yarış ödülü', n: `, ${mine.map((r) => `${r.pos}.`).join(' ve ')}`, x: sum('prize') }, { l: 'Yarış hedefi', n: '', x: sum('objective') },
    { l: 'Sponsorlar', n: of('sponsor').length ? `, ${of('sponsor').slice(0, 3).map((f) => brandOf(f.note ?? '').name).join(', ')}` : '', x: sum('sponsor') }, { l: 'Maaş ve işletme', n: '', x: sum('wages') },
  ].filter((q) => q.x !== 0);
  const total = book.reduce((a, q) => a + q.x, 0);
  const rows = all ? s.rows : s.rows.filter((r) => r.pos <= 10 || r.team === v.me.key);
  const xp = racePointsXp(mine[0].pos, mine.reduce((a, r) => a + r.points, 0), v.me.expected, met);
  const rank = home ? rankOf(home.profile.xp) : null;
  const report = v.news.find((n) => n.kind === 'report');
  const by = PRESENTERS[report?.by === 'p1' ? 'p1' : 'p2'];
  const boost = async () => {
    if (!home) return;
    setBusy(true);
    const r = await watchAd({ placement: 'race', league: v.id }, home.profile.id);
    setBusy(false);
    if (!r.ok) return say(r.text, 'bad');
    say(`${money(v.me.raceAd)} bütçene eklendi.`, 'good');
    void useLeague.getState().load(v.id, true);
    void useSession.getState().refresh();
  };
  const tall = wide ? Math.max(210, height - 168) : Math.round(Math.min(410, Math.max(300, height * 0.44)));
  const facts: [string, string, string?][] = [
    ['Yarış hedefi', `ilk ${target}`, met ? 'tuttu' : 'kaçtı'], ...(total ? [['Kazanç', millions(total)] as [string, string]] : []),
  ];
  return (
    <Page share={0.46} ground={t.second} cap={t.main} contentContainerStyle={{ paddingBottom: 0 }} head={
      <View style={{ backgroundColor: t.main, overflow: 'hidden' }}>
        <View style={{ paddingTop: Math.max(top, 8) + 4, paddingHorizontal: S.edge + 2, flexDirection: 'row', alignItems: 'flex-start', zIndex: 2 }}>
          <View style={{ flex: 1 }}><T c={t.on} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.sign, fontSize: 27, lineHeight: 32 }}>{track.name.toLocaleUpperCase('tr')}</T><T c={t.on} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 20 }}>{s.round}. yarış bitti</T></View>
          <Tap accessibilityLabel="Kapat" onPress={() => router.replace('/garaj')} style={{ width: 46, height: 46, marginRight: -10, alignItems: 'center', justifyContent: 'center' }}><X size={27} color={t.on} strokeWidth={2.8} /></Tap>
        </View>
        <View style={{ flexDirection: 'row', height: tall, marginTop: 8 }}>{mine.map((r, i) => <Mine key={r.car} r={r} first={i === 0} width={col / Math.max(1, mine.length)} height={tall} />)}</View>
        <View style={{ height: 6, backgroundColor: '#A9B1B7' }}><View style={{ height: 2.5, backgroundColor: '#CDD3D7' }} /></View>
        <View style={{ backgroundColor: t.nav, paddingHorizontal: S.edge + 2, paddingTop: 13, paddingBottom: 14 }}>
          {facts.map(([k, a, b]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'baseline', minHeight: 29 }}><T c={C.laneInk2} style={{ width: 116, fontFamily: F.lean, fontSize: 18, lineHeight: 24 }}>{k}</T><T c="#FFFFFF" style={{ flex: 1, fontFamily: F.big, fontSize: 20, lineHeight: 25 }}>{a}</T>{b ? <T c={b === 'tuttu' || b === 'senin' ? C.wait : '#FF9A8A'} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 25 }}>{b}</T> : null}</View>)}
          <Tap feel="light" accessibilityLabel="Garaja dön" onPress={() => router.replace('/garaj')} style={{ height: 56, marginTop: 11, borderRadius: 6, backgroundColor: t.tab, alignItems: 'center', justifyContent: 'center' }}><T c={t.onTab} style={{ fontFamily: F.say, fontSize: 25, lineHeight: 30 }}>Garaja dön</T></Tap>
        </View>
      </View>}>
      <Band style={{ paddingTop: 10, paddingBottom: 18 }}>
        <Bleed>
        <LivePodium rows={s.rows.slice(0, 3)} height={250} />
        <View style={{ flexDirection: 'row' }}>{[1, 0, 2].map((i) => { const r = s.rows[i]; return <View key={i} style={{ flex: 1 }}><T v="strong" center numberOfLines={1} style={{ marginTop: 6 }}>{lastName(r.driver)}</T><T v="small" center c={C.ink2} tab style={{ fontSize: 14 }}>{i === 0 ? teamInfo(r.team).short : `+${num(r.gap ?? 0, 1)}`}</T></View>; })}</View>
        </Bleed>
      </Band>
      <Band tone="sheet" title="Neden böyle bitti">
        <View style={{ marginBottom: -10 }}>{why.map((w, i) => <View key={i} style={{ flexDirection: 'row', gap: 13, paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line }}><Mark good={w.good} /><T style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{w.text}</T></View>)}</View>
      </Band>
      <Decisions rows={mine} wet={s.wet} all={s.rows} />
      {book.length > 0 && (
        <Band title="Kazanç" right={<T style={{ fontFamily: F.wide, fontSize: 29.5, lineHeight: 35}}>{money(total)}</T>}>
          {book.map((q) => <View key={q.l} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line }}><T numberOfLines={2} style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{q.l}<T c={C.ink2} style={{ fontSize: 16 }}>{q.n}</T></T><T v="row" c={q.x < 0 ? C.bad : C.ink} style={{ fontSize: 17 }}>{num(q.x, 2)}</T></View>)}
          {v.me.raceAd > 0 && <Btn label={busy ? 'Reklam yükleniyor' : 'Primi büyüt: reklam izle'} note={`+${money(v.me.raceAd)}`} kind="quiet" disabled={busy || (home?.ads.left ?? 0) <= 0} onPress={() => void boost()} style={{ marginTop: 8 }} />}
        </Band>
      )}
      {rank && (
        <Band tone="sheet" title={rank.rank.name} right={<T v="strong">+{xp} kariyer puanı</T>}><Kerb value={rank.share} /><T v="small" c={C.ink2} style={{ marginTop: 9, fontSize: 14 }}>{rank.next ? `${rank.next.name} olmaya ${num(rank.next.from - home!.profile.xp)} puan` : 'En üst basamaktasın'}</T></Band>
      )}
      <Band title="Tur tur"><PosChart s={s} me={v.me.key} /></Band>
      <Band tone="asphalt" title="Sonuçlar" right={s.fastest ? `En hızlı tur ${lapTime(s.fastest.time)}` : undefined} flush>
        {rows.map((r) => {
          const me = r.team === v.me.key;
          const ink = me ? t.on : '#FFFFFF';
          return (
            <View key={r.car} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: me ? 44 : 38, paddingHorizontal: S.edge, backgroundColor: me ? t.main : 'transparent' }}>
              <T v="row" c={ink} style={{ width: 24, textAlign: 'right' }}>{r.pos}</T>{CAR_TOP[r.team] && <Image source={CAR_TOP[r.team]} resizeMode="contain" style={{ width: 46, height: 22 }} />}
              <T v="row" c={ink} numberOfLines={1} style={{ flex: 1 }}>{r.driver}</T>
              <T v="cell" c={r.status !== 'finished' ? '#FF9A8A' : me ? t.on : C.asphaltInk2}>{r.status !== 'finished' ? (r.status === 'mechanical' ? 'arıza' : 'kaza') : r.pos === 1 ? `${r.stops.length - 1} duruş` : `+${num(r.gap!, 1)}`}</T>
              <T v="row" c={ink} style={{ width: 27, textAlign: 'right' }}>{r.points || ''}</T>
            </View>
          );
        })}
        <Tap accessibilityLabel={all ? 'Kısalt' : 'Bütün sonuçlar'} onPress={() => setAll(!all)} style={{ height: 46, justifyContent: 'center', paddingHorizontal: S.edge }}><T v="strong" c="#FFFFFF">{all ? 'Kısalt' : 'Hepsini göster'}</T></Tap>
      </Band>
      <Band tone="second" style={{ paddingTop: 0, paddingBottom: bottom + 20 }}>
        <View style={{ height: 196, justifyContent: 'center', paddingRight: 150 }}>
          <T c={t.onSecond} style={{ fontFamily: F.medium, fontSize: 14 }}>{by.name}, {WHO[by.face]}</T><T c={t.onSecond} numberOfLines={3} style={{ fontFamily: F.wideBold, fontSize: 25, lineHeight: 29, paddingTop: 4 }}>{report?.title ?? 'Yarış özeti'}</T>
          <Bust alive id={by.face} team={null} width={170} height={190} style={{ position: 'absolute', right: -14, bottom: 0 }} />
        </View>
        <Btn label="Bülteni oku" onPress={() => router.replace('/bulten')} />
      </Band>
    </Page>
  );
}

export default needLeague(Result);
