/** After the flag: how it ended, why, and what it brought. */
import { useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { PRESENTERS, brandOf, lapTime, lastName, teamInfo, money, num, numEk, racePointsXp, raceTarget, rankOf, trackOf } from '@pitwall/shared';
import type { RaceResultRow } from '@pitwall/shared';
import { watchAd } from '@/lib/ads';
import { CAR_TOP } from '@/scene/assets';
import { LivePodium } from '@/scene/cast';
import { Bust } from '@/scene/portrait';
import { PosChart } from '@/screens/pos-chart';
import { useLeague, useView } from '@/store/league';
import { useSession } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { Kerb } from '@/ui/marks';
import { useColumn, useLayout } from '@/ui/layout';
import { Band, Bleed, Empty, Head, Page } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

/** One of the player's cars: the place it finished in, as large as it deserves, and the car in its slot. */
function Mine({ r }: { r: RaceResultRow }) {
  const t = useTheme();
  const width = useColumn();
  const w = Math.min(200, width * 0.5);
  const out = r.status !== 'finished';
  const from = r.grid === r.pos ? 'yerini korudu' : `${numEk(r.grid, 'den')} geldi`;
  return (
    <View style={{ paddingTop: 6 }}>
      <View style={{ height: 118, flexDirection: 'row', alignItems: 'center' }}>
        <T c={t.on} style={{ fontFamily: F.wide, fontSize: out ? 50 : r.pos > 9 ? 100 : 122, lineHeight: 122, letterSpacing: out ? -1.5 : -5, paddingRight: 8 }}>{out ? (r.status === 'mechanical' ? 'arıza' : 'kaza') : r.pos}</T>
        <View style={{ position: 'absolute', right: 0, width: w, height: w * 0.52, justifyContent: 'center' }}>
          <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: w * 0.42, borderColor: t.on, borderRightWidth: 4, borderTopWidth: 4, borderBottomWidth: 4 }} />
          {CAR_TOP[r.team] && <Image source={CAR_TOP[r.team]} resizeMode="contain" style={{ width: w * 0.95, height: w * 0.42, opacity: out ? 0.5 : 1 }} />}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T c={t.on} v="strong">{r.driver}</T><T c={t.on}>{out ? `${r.laps}. turda kaldı` : from}{r.points ? `, ${r.points} puan` : ''}</T></View>
    </View>
  );
}

const Mark = ({ good }: { good: boolean }) => <Svg width={16} height={16} viewBox="0 0 16 16" style={{ marginTop: 4 }}><Path d={good ? 'M8 2l7 12H1z' : 'M8 14l7-12H1z'} fill={good ? C.good : C.bad} /></Svg>;

function Result() {
  const v = useView();
  const router = useRouter();
  const t = useTheme();
  const { bottom } = useLayout();
  const { home } = useSession();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const s = v.last;
  if (!s) return <View style={{ flex: 1, backgroundColor: C.sheet }}><Head title="Sonuç" close /><Band tone="sheet"><Empty title="Henüz yarış yok" text="İlk yarış bitince her şeyi burada anlatacağız." /></Band></View>;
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
    say(`${money(v.me.raceAd)} kasana girdi.`, 'good');
    void useLeague.getState().load(v.id, true);
    void useSession.getState().refresh();
  };
  return (
    <Page share={0.44} ground={t.second} contentContainerStyle={{ paddingBottom: 0 }} head={
      <Head title={`${track.name} bitti`} close small right={<T c={t.on} v="small" style={{ fontSize: 14 }}>Hedef ilk {target}, {met ? 'tuttu' : 'kaçtı'}</T>}>{mine.map((r) => <Mine key={r.car} r={r} />)}</Head>}>
      <Band style={{ paddingTop: 10, paddingBottom: 18 }}>
        <Bleed>
        <LivePodium rows={s.rows.slice(0, 3)} height={250} />
        <View style={{ flexDirection: 'row' }}>{[1, 0, 2].map((i) => { const r = s.rows[i]; return <View key={i} style={{ flex: 1 }}><T v="strong" center numberOfLines={1} style={{ marginTop: 6 }}>{lastName(r.driver)}</T><T v="small" center c={C.ink2} tab style={{ fontSize: 14 }}>{i === 0 ? teamInfo(r.team).short : `+${num(r.gap ?? 0, 1)}`}</T></View>; })}</View>
        </Bleed>
      </Band>
      <Band tone="sheet" title="Neden böyle bitti">
        <View style={{ marginBottom: -10 }}>{why.map((w, i) => <View key={i} style={{ flexDirection: 'row', gap: 13, paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line }}><Mark good={w.good} /><T style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{w.text}</T></View>)}</View>
      </Band>
      {book.length > 0 && (
        <Band title="Kasaya giren" right={<T style={{ fontFamily: F.wide, fontSize: 26, lineHeight: 30, letterSpacing: -0.6 }}>{money(total)}</T>}>
          {book.map((q) => <View key={q.l} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line }}><T numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>{q.l}<T c={C.ink2} style={{ fontSize: 16 }}>{q.n}</T></T><T v="row" c={q.x < 0 ? C.bad : C.ink} style={{ fontSize: 17 }}>{num(q.x, 2)}</T></View>)}
          {v.me.raceAd > 0 && <Btn label={busy ? 'Açılıyor' : 'Primi büyüt: reklam izle'} note={`+${money(v.me.raceAd)}`} kind="quiet" disabled={busy || (home?.ads.left ?? 0) <= 0} onPress={() => void boost()} style={{ marginTop: 8 }} />}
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
          <T c={t.onSecond} style={{ fontFamily: F.medium, fontSize: 14 }}>{by.name}</T><T c={t.onSecond} numberOfLines={3} style={{ fontFamily: F.wideBold, fontSize: 22, lineHeight: 27, letterSpacing: -0.3, paddingTop: 4 }}>{report?.title ?? 'Yarışın hikâyesi'}</T>
          <Bust alive id={by.face} team={null} width={170} height={190} style={{ position: 'absolute', right: -14, bottom: 0 }} />
        </View>
        <Btn label="Bülteni oku" onPress={() => router.replace('/bulten')} />
      </Band>
    </Page>
  );
}

export default needLeague(Result);
