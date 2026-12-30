import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLayout, usePage } from '@/ui/layout';
import { PARTS, PART_LABEL, SETUP, lapTime, lastName, outlineOf, raceTarget, seatDrivers, teamInfo, trackOf } from '@pitwall/shared';
import type { DriverPlan, Program, QualiRisk, SetupKey } from '@pitwall/shared';
import { ENGINEER_NAME } from '@/lib/next';
import { Bust } from '@/scene/portrait';
import { DuelCard } from '@/screens/paddock';
import { Strategy } from '@/screens/strategy';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { blend } from '@/theme/color';
import { Seg, TeamMark, TyreStrip } from '@/ui/bits';
import { Kerb, Paint, Tag } from '@/ui/marks';
import { Band, Page } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Slider } from '@/ui/slider';
import { Btn, Go, Tap } from '@/ui/tap';
import { T, fit } from '@/ui/text';
import { hhmm, long, span, useNow } from '@/ui/time';
import { say } from '@/ui/toast';

const PROGRAM: { key: Program; label: string; text: string }[] = [
  { key: 'setup', label: 'Ayar turu', text: 'Mühendis doğru ayarı daha dar bir bantta söyler.' },
  { key: 'long', label: 'Uzun sürüş', text: 'Lastiği öğrenirsin: yarışta daha geç biter, strateji hesabı tutar.' },
  { key: 'parts', label: 'Parça denemesi', text: 'Yeni parçalar yolda denenir: hepsinin güveni artar, biri de gelişir.' },
];
const DIAL: Record<SetupKey, { label: string; ends: [string, string] }> = { wing: { label: 'Kanat açısı', ends: ['Düzlük hızı', 'Viraj tutuşu'] }, ride: { label: 'Yükseklik', ends: ['Bordürde rahat', 'Yere yakın'] }, gear: { label: 'Vites oranı', ends: ['Son hız', 'Kalkış'] } };
const WORD = { bilinmiyor: 'Bu bir tahmin. İlk seanstan sonra doğrusunu söylerim.', kusursuz: 'Araba kusursuz. Bir daha dokunma.', iyi: 'Ayar iyi, küçük bir pay kaldı.', 'idare eder': 'İdare eder. Bir seans daha bandı daraltır.', uzak: 'Araba piste oturmadı, ayar turu şart.' };

/** The circuit painted on the team's wall, and below it what it asks for, each share as wide as it weighs. */
function Hero() {
  const v = useView();
  const t = useTheme();
  const { top: safe } = useLayout();
  const page = usePage(true, 0.42);
  const width = page.head;
  const top = page.wide ? 8 : safe;
  const round = v.rounds[v.round - 1];
  const track = trackOf(round.track);
  const { path, points } = outlineOf(track);
  const size = page.wide ? Math.min(width * 0.94, page.height - 66 - 74) : Math.min(width * 0.8, 340);
  const [[x, y], [u, w]] = [points[0], points[2]];
  const n = Math.hypot(u - x, w - y) || 1;
  const [px, py] = [(-(w - y) / n) * 4.5, ((u - x) / n) * 4.5];
  const { corner, straight, traction } = track.demand;
  const asks = [{ k: 'Viraj', x: corner, bg: t.second, c: t.onSecond }, { k: 'Düzlük', x: straight, bg: blend(t.main, '#FFFFFF', 0.28), c: t.on }, { k: 'Çekiş', x: traction, bg: t.floor, c: '#FFFFFF' }];
  return (
    <View style={{ backgroundColor: t.main, flexGrow: 1 }}>
      <View style={{ height: page.wide ? undefined : top + 26 + size, flexGrow: page.wide ? 1 : 0, overflow: 'hidden' }}>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute', right: page.wide ? (width - size) / 2 : -size * 0.04, top: page.wide ? 68 : top + 22 }} accessibilityLabel={`${track.name} pist çizgisi`}>
          <Path d={path} fill="none" stroke={t.floor} strokeWidth={5.8} strokeLinejoin="round" /><Path d={path} fill="none" stroke={t.on} strokeWidth={2.5} strokeLinejoin="round" /><Path d={`M${x - px} ${y - py}L${x + px} ${y + py}`} stroke={t.on} strokeWidth={1.6} />
        </Svg>
        <View style={{ paddingTop: top + 4, paddingHorizontal: S.edge }}>
          <T v="giant" c={t.on} accessibilityRole="header" numberOfLines={1} style={{ fontSize: fit(track.name, width - 32, 44) }}>{track.name}</T>
          <T c={t.on} style={{ fontFamily: F.medium, fontSize: 15, lineHeight: 20, paddingTop: 2 }}>{track.country}, {v.round}. yarış, {track.laps} tur{track.night ? ', gece' : ''}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', height: 66 }}>
        {asks.map((a, i) => <View key={a.k} style={{ flex: Math.max(a.x, 0.17), backgroundColor: a.bg, paddingTop: 9, paddingLeft: i ? 11 : S.edge }}><T c={a.c} style={{ fontFamily: F.wideBold, fontSize: 20, lineHeight: 24 }}>%{Math.round(a.x * 100)}</T><T c={a.c} style={{ fontFamily: F.medium, fontSize: 14, lineHeight: 18 }}>{a.k}</T></View>)}
      </View>
    </View>
  );
}

function Weather() {
  const v = useView();
  const round = v.rounds[v.round - 1];
  const track = trackOf(round.track);
  const rain = Math.round(round.rainChance * 100);
  const wet = rain > 18;
  const c = wet ? C.wet : '#B97A00';
  const wear = track.wear > 0.7 ? 'lastiği yorar' : track.wear > 0.45 ? 'lastiği orta yorar' : 'lastiği korur';
  const pass = track.passing > 0.6 ? 'geçmek kolay' : track.passing > 0.3 ? 'geçmek cesaret ister' : 'geçmek çok zor';
  return (
    <Band style={{ flexDirection: 'row', alignItems: 'center', gap: 18, paddingTop: 18, paddingBottom: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Svg width={34} height={34} viewBox="0 0 24 24">{wet ? <Path d="M12 2.5c4 5.2 6.6 8.6 6.6 12a6.6 6.6 0 0 1-13.2 0c0-3.4 2.6-6.8 6.6-12z" fill={c} /> : <><Circle cx={12} cy={12} r={5.2} fill={c} /><Path d="M12 1.5v3.4M12 19.1v3.4M1.5 12h3.4M19.1 12h3.4M4.6 4.6L7 7M17 17l2.4 2.4M4.6 19.4L7 17M17 7l2.4-2.4" stroke={c} strokeWidth={2.4} /></>}</Svg>
        <T c={c} style={{ fontFamily: F.wide, fontSize: 38, lineHeight: 42, letterSpacing: -0.8 }}>%{rain}</T>
      </View>
      <T style={{ flex: 1 }}>{wet ? 'Yarışta yağmur ihtimali.' : 'Yağmur ihtimali, kuru görünüyor.'} Pist {wear}, {pass}. Beklenen: bir araç ilk {raceTarget(v.me.goal)}.</T>
    </Band>
  );
}

function Practice() {
  const v = useView();
  const now = useNow(1000);
  const act = useLeague((s) => s.act);
  const [open, setOpen] = useState<0 | 1 | 2 | null>(null);
  const round = v.rounds[v.round - 1];
  const k = v.me.knowledge;
  const busy = v.me.jobs.find((j) => j.kind === 'part')?.part ?? PARTS.slice().sort((a, b) => v.me.car[a].level - v.me.car[b].level)[0];
  return (
    <Band tone="asphalt" title="Antrenman" right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T v="small" c={C.asphaltInk2} style={{ fontSize: 14 }}>Sıralamaya</T><Tag text={long(round.qualiAt - now)} /></View>}>
      <View style={{ flexDirection: 'row', gap: 11 }}>
        {([0, 1, 2] as const).map((i) => {
          const run = k.runs.find((r) => r.session === i);
          const can = now >= round.practice[i] && !run;
          return (
            <View key={i} style={{ flex: 1 }}>
              <Tap disabled={!can} accessibilityLabel={`${i + 1}. antrenman, ${run ? 'yapıldı' : can ? 'açık, seansa çık' : `${hhmm(round.practice[i])} açılıyor`}`} onPress={() => setOpen(i)} style={{ height: 96, paddingTop: 15, paddingHorizontal: 12 }}>
                <Paint color={can ? '#FFFFFF' : '#85888F'} full={can} w={can ? 4 : 3} />
                <T c="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 19 }}>{run ? PROGRAM.find((p) => p.key === run.program)!.label : can ? 'Seansa çık' : hhmm(round.practice[i])}</T>
                <T v="small" c={C.asphaltInk2} numberOfLines={1}>{run && !run.own ? 'asistan yaptı' : `${i + 1}. seans${can ? ' açık' : ''}`}</T>
                <View style={{ paddingTop: 9 }}>{run ? <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M4 12.5l5.2 5.2L20 6.5" fill="none" stroke="#5BD493" strokeWidth={3.4} /></Svg> : can ? <Go color="#FFFFFF" size={22} /> : <T v="cell" c={C.asphaltInk2}>{span(round.practice[i] - now)}</T>}</View>
              </Tap>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
        {[{ l: 'Ayar bilgisi', x: k.setup }, { l: 'Lastik bilgisi', x: k.tyre }].map((q) => <View key={q.l} style={{ flex: 1, gap: 6 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small" c={C.asphaltInk2}>{q.l}</T><T v="cell" c="#FFFFFF">%{q.x}</T></View><Kerb value={q.x / 100} height={8} dark /></View>)}
      </View>
      <Sheet open={open !== null} onClose={() => setOpen(null)} title={`${(open ?? 0) + 1}. antrenman`} note="Ne için sürelim? Her seansta bir program.">
        <View style={{ marginHorizontal: -S.edge }}>
          {PROGRAM.map((p) => (
            <Tap key={p.key} feel="light" accessibilityLabel={`${p.label}. ${p.text}`} onPress={() => { const s = open!; setOpen(null); void act({ do: 'practice', session: s, program: p.key }).then((ok) => ok && say(`Araçlar döndü, veriler ${ENGINEER_NAME}'de.`, 'good')); }} style={{ paddingHorizontal: S.edge, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flex: 1, gap: 2 }}><T v="h2">{p.label}</T><T c={C.ink2}>{p.text}{p.key === 'parts' ? ` Bugün: ${PART_LABEL[busy].toLocaleLowerCase('tr')}.` : ''}</T></View><Go color={C.ink} />
            </Tap>
          ))}
        </View>
      </Sheet>
    </Band>
  );
}

function Setup() {
  const v = useView();
  const act = useLeague((s) => s.act);
  const word = useLeague((s) => s.setup);
  const t = useTheme();
  const server = v.me.plan.setup;
  const [mine, setMine] = useState(server);
  const key = JSON.stringify(server);
  useEffect(() => setMine(JSON.parse(key) as Record<SetupKey, number>), [key]);
  return (
    <Band title="Ayar" right={v.me.plan.hand ? <Tap accessibilityLabel="Ayarı mühendise bırak" onPress={() => void act({ do: 'advice' })} style={{ minHeight: 32, justifyContent: 'center' }}><T v="strong" c={t.ink}>{`${ENGINEER_NAME}'e bırak`}</T></Tap> : undefined}>
      <T style={{ fontSize: 16, lineHeight: 22, marginTop: -4 }}><T style={{ fontFamily: F.bold, fontSize: 16 }}>{ENGINEER_NAME}: </T>{WORD[word]}</T>
      <View style={{ gap: 18, marginTop: 18 }}>{SETUP.map((s) => <Slider key={s} label={DIAL[s].label} ends={DIAL[s].ends} value={mine[s]} band={v.me.knowledge.bands[s]} onChange={(n) => setMine((m) => ({ ...m, [s]: n }))} onDone={(n) => void act({ do: 'setup', setup: { ...mine, [s]: n } })} />)}</View>
    </Band>
  );
}

function Grid() {
  const v = useView();
  const t = useTheme();
  const [all, setAll] = useState(false);
  if (!v.quali) return null;
  const rows = v.quali.rows.map((r) => ({ ...r, ...v.quali!.grid.find((g) => g.car === r.car)! }));
  const show = all ? rows : rows.filter((r) => r.pos <= 5 || r.team === v.me.key);
  return (
    <Band tone="asphalt" title="Izgara" right={<Tap accessibilityLabel={all ? 'Kısalt' : 'Hepsini göster'} onPress={() => setAll(!all)} style={{ minHeight: 32, justifyContent: 'center' }}><T v="strong" c="#FFFFFF">{all ? 'Kısalt' : 'Hepsi'}</T></Tap>} flush>
      {show.map((r) => {
        const me = r.team === v.me.key;
        return (
          <View key={r.car} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: me ? 46 : 38, paddingHorizontal: S.edge, backgroundColor: me ? t.main : 'transparent' }}>
            <T v="row" c={me ? t.on : '#FFFFFF'} style={{ width: 24, textAlign: 'right' }}>{r.pos}</T><View style={{ width: 5, height: 20, backgroundColor: me ? t.second : teamInfo(r.team).primary }} />
            <T v="row" c={me ? t.on : '#FFFFFF'} style={{ flex: 1 }} numberOfLines={1}>{r.driver}</T>
            <T v="cell" c={r.crashed ? '#FF9A8A' : me ? t.on : C.asphaltInk2}>{r.crashed ? 'kaza' : r.pos === 1 ? lapTime(r.time) : `+${(r.time - rows[0].time).toFixed(3).replace('.', ',')}`}</T>
          </View>
        );
      })}
    </Band>
  );
}

function Plan() {
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const round = v.rounds[v.round - 1];
  const track = trackOf(round.track);
  const server = JSON.stringify([v.round, v.season, v.me.plan.quali, v.me.plan.drivers]);
  const [quali, setQuali] = useState<QualiRisk>(v.me.plan.quali);
  const [drivers, setDrivers] = useState<[DriverPlan, DriverPlan]>(v.me.plan.drivers);
  const [i, setI] = useState<0 | 1>(0);
  useEffect(() => {
    const [, , q, d] = JSON.parse(server) as [number, number, QualiRisk, [DriverPlan, DriverPlan]];
    setQuali(q);
    setDrivers(d);
  }, [server]);
  const seats = seatDrivers(v.me);
  const changed = JSON.stringify([quali, drivers]) !== JSON.stringify([v.me.plan.quali, v.me.plan.drivers]);
  const approve = <Btn label={v.me.plan.own && !changed ? 'Plan onaylı' : v.me.plan.own ? 'Değişikliği onayla' : 'Planı onayla'} disabled={busy || (v.me.plan.own && !changed)} onPress={() => void act({ do: 'plan', quali, drivers }).then((ok) => ok && say('Plan duvara asıldı.', 'good'))} />;
  return (
    <>
      {v.step === 0 && (
        <Band tone="sheet" title="Sıralama turu" style={{ paddingBottom: 14 }}>
          <Seg items={[{ key: 'safe', label: 'Temkinli' }, { key: 'normal', label: 'Normal' }, { key: 'max', label: 'Sonuna kadar' }]} value={quali} onChange={setQuali} />
          <T v="small" c={C.ink2} style={{ marginTop: 9, fontSize: 14 }}>{quali === 'max' ? 'Bir iki onluk kazanır, duvar riski üç katına çıkar.' : quali === 'safe' ? 'Biraz yavaş ama kaza neredeyse yok.' : 'Zorladıkça hızlanır, duvara da yaklaşırsın.'}</T>
        </Band>
      )}
      <View style={{ backgroundColor: C.sheet, paddingTop: 14 }}>
        <T v="h2" style={{ paddingHorizontal: S.edge, paddingBottom: 12 }}>Strateji</T>
        <View style={{ flexDirection: 'row' }} accessibilityRole="tablist">
          {seats.map((d, n) => {
            const on = n === i;
            return (
              <View key={d.id} style={{ flex: 1, backgroundColor: on ? C.card : 'transparent' }}>
                <Tap accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${d.name} stratejisi`} onPress={() => setI(n as 0 | 1)} style={{ paddingHorizontal: S.edge, paddingBottom: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', height: 72 }}><Bust id={d.face} team={v.me.key} width={62} height={72} fade={!on} style={{ marginLeft: -6 }} /><T numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, marginLeft: 6, fontFamily: on ? F.bold : F.medium, fontSize: 16.5, lineHeight: 21 }}>{lastName(d.name)}</T></View>
                  <TyreStrip stints={drivers[n].stints} height={24} names={drivers[n].stints.length < 3} />
                </Tap>
              </View>
            );
          })}
        </View>
      </View>
      <View style={{ backgroundColor: C.card, paddingBottom: 22 }}>
        <Strategy key={i} driver={seats[i]} car={v.me.car} track={track} tyreKnow={v.me.knowledge.tyre / 100} plan={drivers[i]} onChange={(p) => setDrivers(i === 0 ? [p, drivers[1]] : [drivers[0], p])} />
        <View style={{ paddingHorizontal: S.edge, paddingTop: 20, gap: 10 }}>{approve}<T v="small" c={C.ink2} style={{ fontSize: 14 }}>{v.step === 0 ? `Ayar saat ${hhmm(round.qualiAt)} olunca mühürlenir. Strateji ışıklar sönene kadar değişir.` : 'Işıklar sönene kadar değiştirebilirsin.'}</T></View>
      </View>
    </>
  );
}

export default function RaceWeek() {
  const v = useView();
  const router = useRouter();
  const now = useNow(1000);
  const start = v.race?.startAt ?? 0;
  const racing = v.phase === 'racing';
  return (
    <Page tab share={0.42} head={<Hero />}>
      {!racing ? <Band title="Sezon bitti"><T c={C.ink2}>Yeni takvim kış arasının sonunda açıklanacak.</T></Band> : v.step === 2 ? (
        <Band title={now < start ? 'Formasyon turu' : 'Yarış sürüyor'}><Kerb value={(now - start) / ((v.race?.lapMs ?? 1) * (v.race?.laps ?? 1))} /><Btn label="Pit duvarına geç" style={{ marginTop: 16 }} onPress={() => router.push('/canli')} /></Band>
      ) : <Weather />}
      {racing && v.step <= 1 && v.me.drop.some((x) => x > 0) && <Band style={{ paddingTop: 14, paddingBottom: 14 }}><T v="strong" c={C.bad}>{v.me.drop.map((x, i) => (x ? `${lastName(seatDrivers(v.me)[i].name)} yeni motor için ${x} sıra geriden başlar.` : '')).filter(Boolean).join(' ')}</T></Band>}
      {racing && v.step >= 1 && <Grid />}
      {racing && <DuelCard quiet />}
      {racing && v.step === 0 && <><Practice /><Setup /></>}
      {racing && v.step <= 1 && <Plan />}
      {v.last && (
        <Tap accessibilityLabel="Son yarışın sonucunu aç" onPress={() => router.push('/sonuc')} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: S.edge, paddingVertical: 18 }}>
          <TeamMark team={v.last.rows[0].team} size={34} />
          <View style={{ flex: 1 }}><T v="h3">Son yarış: {v.last.rows[0].driver} kazandı</T><T v="small" c={C.ink2} style={{ fontSize: 14 }}>{trackOf(v.last.track).country}. Sen {v.last.rows.filter((r) => r.team === v.me.key).map((r) => `${r.pos}.`).join(' ve ')}</T></View>
          <Go color={C.ink2} size={18} />
        </Tap>
      )}
    </Page>
  );
}
