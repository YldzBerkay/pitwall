import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLayout, usePage } from '@/ui/layout';
import { SETUP, WHO, lapTime, lastName, outlineOf, qualiPace, racePace, raceTarget, seatDrivers, teamInfo, trackOf } from '@pitwall/shared';
import type { DriverPlan, QualiRisk, SetupKey } from '@pitwall/shared';
import { ENGINEER_NAME } from '@/lib/next';
import { Bust } from '@/scene/portrait';
import { Strategy } from '@/screens/strategy';
import { PROGRAM, PracticeSheet } from '@/screens/practice-sheet';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { blend } from '@/theme/color';
import { Seg, TeamMark, TyreStrip } from '@/ui/bits';
import { Kerb, Paint, Tag } from '@/ui/marks';
import { Ground, Band, Page } from '@/ui/screen';
import { LiveRun } from '@/ui/run';
import { Slider } from '@/ui/slider';
import { Btn, Go, Tap } from '@/ui/tap';
import { T, fit } from '@/ui/text';
import { hhmm, long, span, useNow } from '@/ui/time';
import { say } from '@/ui/toast';

const DIAL: Record<SetupKey, { label: string; ends: [string, string] }> = { wing: { label: 'Kanat açısı', ends: ['Düzlük hızı', 'Viraj tutuşu'] }, ride: { label: 'Yükseklik', ends: ['Bordürde rahat', 'Yere yakın'] }, gear: { label: 'Vites oranı', ends: ['Son hız', 'Kalkış'] } };
const WORD = { bilinmiyor: 'Bu bir tahmin. Antrenman yapınca netleşir.', kusursuz: 'Ayar tam.', iyi: 'Ayar iyi.', 'idare eder': 'Ayar orta. Bir antrenman daha iyileştirir.', uzak: 'Ayar kötü. Antrenmanda ayar turu yap.' };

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
  const size = page.wide ? Math.min(width * 0.94, page.height - 66 - 74) : Math.min(width * 0.72, 300);
  const [[x, y], [u, w]] = [points[0], points[2]];
  const n = Math.hypot(u - x, w - y) || 1;
  const [px, py] = [(-(w - y) / n) * 4.5, ((u - x) / n) * 4.5];
  const { corner, straight, traction } = track.demand;
  const asks = [{ k: 'Viraj', x: corner, bg: t.second, c: t.onSecond }, { k: 'Düzlük', x: straight, bg: blend(t.main, '#FFFFFF', 0.28), c: t.on }, { k: 'Çekiş', x: traction, bg: t.floor, c: '#FFFFFF' }];
  return (
    <View style={{ backgroundColor: t.main, flexGrow: 1 }}>
      <View style={{ height: page.wide ? undefined : top + 74 + size, flexGrow: page.wide ? 1 : 0, overflow: 'hidden' }}>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute', right: (width - size) / 2, top: page.wide ? 68 : top + 66 }} accessibilityLabel={`${track.name} pist çizgisi`}>
          <Path d={path} fill="none" stroke={t.floor} strokeWidth={5.8} strokeLinejoin="round" /><Path d={path} fill="none" stroke={t.on} strokeWidth={2.5} strokeLinejoin="round" /><Path d={`M${x - px} ${y - py}L${x + px} ${y + py}`} stroke={t.on} strokeWidth={1.6} />
        </Svg>
        <View style={{ paddingTop: top + 4, paddingHorizontal: S.edge }}>
          <T v="giant" c={t.on} accessibilityRole="header" numberOfLines={1} style={{ fontSize: fit(track.name, width - 32, 44) }}>{track.name}</T>
          <T c={t.on} style={{ fontFamily: F.medium, fontSize: 15, lineHeight: 20, paddingTop: 2 }}>{track.country}, {v.round}. yarış, {track.laps} tur{track.night ? ', gece' : ''}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', height: 66 }}>
        {asks.map((a, i) => <View key={a.k} style={{ flex: Math.max(a.x, 0.17), backgroundColor: a.bg, paddingTop: 9, paddingLeft: i ? 11 : S.edge }}><T c={a.c} style={{ fontFamily: F.wideBold, fontSize: 23, lineHeight: 27 }}>%{Math.round(a.x * 100)}</T><T c={a.c} style={{ fontFamily: F.medium, fontSize: 14, lineHeight: 18 }}>{a.k}</T></View>)}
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
  const pass = track.passing > 0.6 ? 'geçmek kolay' : track.passing > 0.3 ? 'geçmek zor' : 'geçmek çok zor';
  // Where nobody passes, one lap decides; where everybody does, the race does.
  const [p, q] = seatDrivers(v.me);
  const by = track.passing <= 0.3 ? qualiPace : track.passing > 0.6 ? racePace : null;
  const suits = by && p && q && Math.abs(by(p) - by(q)) >= 2 ? `Burada ${by === qualiPace ? 'sıralama' : 'yarış hızı'} önemli, en hızlın ${lastName((by(p) > by(q) ? p : q).name)}. ` : '';
  return (
    <Band style={{ flexDirection: 'row', alignItems: 'center', gap: 18, paddingTop: 18, paddingBottom: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Svg width={34} height={34} viewBox="0 0 24 24">{wet ? <Path d="M12 2.5c4 5.2 6.6 8.6 6.6 12a6.6 6.6 0 0 1-13.2 0c0-3.4 2.6-6.8 6.6-12z" fill={c} /> : <><Circle cx={12} cy={12} r={5.2} fill={c} /><Path d="M12 1.5v3.4M12 19.1v3.4M1.5 12h3.4M19.1 12h3.4M4.6 4.6L7 7M17 17l2.4 2.4M4.6 19.4L7 17M17 7l2.4-2.4" stroke={c} strokeWidth={2.4} /></>}</Svg>
        <T c={c} style={{ fontFamily: F.wide, fontSize: 43.5, lineHeight: 51}}>%{rain}</T>
      </View>
      <T style={{ flex: 1 }}>{wet ? 'yağmur ihtimali' : 'yağmur, kuru görünüyor'}. Pist {wear}, {pass}. {suits}<T v="strong">Hedefin: bir aracın ilk {raceTarget(v.me.goal)}.</T></T>
    </Band>
  );
}

function Practice() {
  const v = useView();
  const now = useNow(1000);
  const [open, setOpen] = useState<0 | 1 | 2 | null>(null);
  const round = v.rounds[v.round - 1];
  const k = v.me.knowledge;
  return (
    <Band tone="asphalt" title="Antrenman" right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T v="small" c={C.asphaltInk2} style={{ fontSize: 14 }}>Sıralamaya</T><Tag text={long(round.qualiAt - now)} /></View>}>
      <View style={{ flexDirection: 'row', gap: 11 }}>
        {([0, 1, 2] as const).map((i) => {
          const run = k.runs.find((r) => r.session === i);
          const out = v.me.jobs.some((j) => j.kind === 'practice' && j.session === i);
          const can = now >= round.practice[i] && !run && !out;
          return (
            <View key={i} style={{ flex: 1 }}>
              <Tap disabled={!can} accessibilityLabel={`${i + 1}. antrenman, ${run ? 'yapıldı' : out ? 'araçlar pistte' : can ? 'açık, piste çık' : `${hhmm(round.practice[i])} açılıyor`}`} onPress={() => setOpen(i)} style={{ height: 96, paddingTop: 15, paddingHorizontal: 12 }}>
                <Paint color={can ? '#FFFFFF' : '#85888F'} full={can} w={can ? 4 : 3} />
                <T c="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 19 }}>{run ? PROGRAM.find((p) => p.key === run.program)!.label : out ? 'Pistte' : can ? 'Piste çık' : hhmm(round.practice[i])}</T>
                <T v="small" c={C.asphaltInk2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{run && !run.own ? 'asistan yaptı' : `${i + 1}. seans${can ? ' açık' : ''}`}</T>
                <View style={{ paddingTop: 9 }}>{run ? <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M4 12.5l5.2 5.2L20 6.5" fill="none" stroke="#5BD493" strokeWidth={3.4} /></Svg> : can ? <Go color="#FFFFFF" size={22} /> : out ? <View style={{ width: 11, height: 11, borderRadius: 6, marginTop: 5, backgroundColor: C.up }} /> : <T v="cell" c={C.asphaltInk2}>{span(round.practice[i] - now)}</T>}</View>
              </Tap>
            </View>
          );
        })}
      </View>
      {v.me.jobs.filter((j) => j.kind === 'practice').map((j) => <LiveRun key={j.id} dark job={j} track={round.track} title={PROGRAM.find((p) => p.key === j.program)!.label} />)}
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
        {[{ l: 'Ayar bilgisi', x: k.setup }, { l: 'Lastik bilgisi', x: k.tyre }].map((q) => <View key={q.l} style={{ flex: 1, gap: 6 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small" c={C.asphaltInk2}>{q.l}</T><T v="cell" c="#FFFFFF">%{q.x}</T></View><Kerb value={q.x / 100} height={8} dark /></View>)}
      </View>
      <PracticeSheet session={open} onClose={() => setOpen(null)} />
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
      <T style={{ fontSize: 16, lineHeight: 22, marginTop: -4 }}><T style={{ fontFamily: F.bold, fontSize: 16 }}>{ENGINEER_NAME}, {WHO.e1}: </T>{WORD[word]}</T>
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

/** The plan as it is being changed, and the one button that makes it count. It is held by the page, so that the button can stay in sight. */
function usePlan() {
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const round = v.rounds[v.round - 1];
  const server = JSON.stringify([v.round, v.season, v.me.plan.quali, v.me.plan.drivers]);
  const [quali, setQuali] = useState<QualiRisk>(v.me.plan.quali);
  const [drivers, setDrivers] = useState<[DriverPlan, DriverPlan]>(v.me.plan.drivers);
  useEffect(() => {
    const [, , q, d] = JSON.parse(server) as [number, number, QualiRisk, [DriverPlan, DriverPlan]];
    setQuali(q);
    setDrivers(d);
  }, [server]);
  const changed = JSON.stringify([quali, drivers]) !== JSON.stringify([v.me.plan.quali, v.me.plan.drivers]);
  const open = !v.me.plan.own || changed;
  const approve = <Btn label={v.me.plan.own && !changed ? 'Plan onaylı' : v.me.plan.own ? 'Değişikliği onayla' : 'Planı onayla'} disabled={busy || (v.me.plan.own && !changed)} onPress={() => void act({ do: 'plan', quali, drivers }).then((ok) => ok && say('Plan kaydedildi.', 'good'))} />;
  return { quali, setQuali, drivers, setDrivers, open, approve, round };
}
function Plan({ plan }: { plan: ReturnType<typeof usePlan> }) {
  const v = useView();
  const { quali, setQuali, drivers, setDrivers, round } = plan;
  const track = trackOf(round.track);
  const [i, setI] = useState<0 | 1>(0);
  const seats = seatDrivers(v.me);
  return (
    <>
      {v.step === 0 && (
        <Band tone="sheet" title="Sıralama turu" style={{ paddingBottom: 14 }}>
          <Seg items={[{ key: 'safe', label: 'Temkinli' }, { key: 'normal', label: 'Normal' }, { key: 'max', label: 'Sonuna kadar' }]} value={quali} onChange={setQuali} />
          <T v="small" c={C.ink2} style={{ marginTop: 9, fontSize: 14 }}>{quali === 'max' ? '0,1-0,2 saniye kazandırır, kaza riski üç katına çıkar.' : quali === 'safe' ? 'Biraz yavaş, kaza riski çok düşük.' : 'Dengeli hız ve risk.'}</T>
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
      <Ground style={{ paddingBottom: 22 }}>
        <Strategy key={i} driver={seats[i]} car={v.me.car} track={track} tyreKnow={v.me.knowledge.tyre / 100} plan={drivers[i]} onChange={(p) => setDrivers(i === 0 ? [p, drivers[1]] : [drivers[0], p])} />
        <View style={{ paddingHorizontal: S.edge, paddingTop: 20, gap: 10 }}><T v="small" c={C.ink2} style={{ fontSize: 14 }}>{v.step === 0 ? `Ayar saat ${hhmm(round.qualiAt)} olunca kilitlenir. Strateji yarış başlayana kadar değişir.` : 'Yarış başlayana kadar değiştirebilirsin.'}</T></View>
      </Ground>
    </>
  );
}

export default function RaceWeek() {
  const v = useView();
  const router = useRouter();
  const now = useNow(1000);
  const start = v.race?.startAt ?? 0;
  const racing = v.phase === 'racing';
  const plan = usePlan();
  const first = useLocalSearchParams<{ plan?: string }>().plan === '1';
  return (
    <Page tab share={0.42} head={<Hero />} foot={racing && v.step <= 1 && plan.open ? <View style={{ backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, paddingHorizontal: S.edge, paddingVertical: 10 }}>{plan.approve}</View> : undefined}>
      {/* Whoever came to change the plan finds it at once. */}
      {racing && v.step <= 1 && first && <Plan plan={plan} />}
      {!racing ? <Band title="Sezon bitti"><T c={C.ink2}>Yeni takvim kış arasının sonunda açıklanacak.</T></Band> : v.step === 2 ? (
        <Band title={now < start ? 'Formasyon turu' : 'Yarış sürüyor'}><Kerb value={(now - start) / ((v.race?.lapMs ?? 1) * (v.race?.laps ?? 1))} /><Btn label="Pit duvarına geç" style={{ marginTop: 16 }} onPress={() => router.push('/canli')} /></Band>
      ) : <Weather />}
      {racing && v.step <= 1 && v.me.drop.some((x) => x > 0) && <Band style={{ paddingTop: 14, paddingBottom: 14 }}><T v="strong" c={C.bad}>{v.me.drop.map((x, i) => (x ? `${lastName(seatDrivers(v.me)[i].name)} yeni motor için ${x} sıra geriden başlar.` : '')).filter(Boolean).join(' ')}</T></Band>}
      {racing && v.step >= 1 && <Grid />}
      {racing && v.step === 0 && <Practice />}
      {racing && v.step <= 1 && !first && <Plan plan={plan} />}
      {racing && v.step === 0 && <Setup />}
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
