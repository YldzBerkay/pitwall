import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { FACILITIES, PRESENTERS, TASKS, WHO, drivenOr, lastName, money, openZones, repairCost, repairHours } from '@pitwall/shared';
import { warmAds } from '@/lib/ads';
import { askForNotices } from '@/lib/notices';
import { Bust } from '@/scene/portrait';
import { Ballot, ChoiceCard, Offers } from '@/screens/paddock';
import { isNew } from '@/screens/market-strip';
import { Parcels } from '@/screens/parcels';
import { PlanSheet } from '@/screens/plan-sheet';
import { PracticeSheet } from '@/screens/practice-sheet';
import { Recap } from '@/screens/recap';
import { useDesk } from '@/screens/desk-store';
import { MainButton } from '@/screens/garaj-overlay';
import { Hooks, toBench } from '@/screens/hooks';
import { StagePage } from '@/screens/stage-page';
import { useLeague, useView } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { Bar } from '@/ui/bits';
import { Kerb, Tag } from '@/ui/marks';
import { Band } from '@/ui/screen';
import { Btn, Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { useBleed, useColumn, useLayout } from '@/ui/layout';
import { span } from '@/ui/time';

function Desk() {
  const sheet = useDesk((s) => s.sheet);
  const close = () => useDesk.setState({ sheet: null });
  return (
    <>
      <PlanSheet open={!!sheet && 'plan' in sheet} onClose={close} />
      <PracticeSheet session={sheet && 'session' in sheet ? sheet.session : null} onClose={close} />
      <Parcels open={!!sheet && 'parcels' in sheet} onClose={close} />
    </>
  );
}

const Tick = ({ size = 16, color = C.good }: { size?: number; color?: string }) => <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M4 12.5l5.2 5.2L20 6.5" fill="none" stroke={color} strokeWidth={3.4} /></Svg>;
const DONE: Record<string, string> = { choice: 'soru', read: 'bülten', parts: 'parça işleri', train: 'sürücü', practice: 'antrenman', plan: 'yarış planı' };

function Today() {
  const v = useView();
  const router = useRouter();
  const pay = useLeague((s) => s.dailyMoney);
  if (v.phase !== 'racing') return null;
  const open = TASKS.filter((x) => !v.me.tasks.includes(x.key));
  const done = TASKS.filter((x) => v.me.tasks.includes(x.key));
  const to: Record<string, string> = { choice: '/garaj', read: '/bulten', parts: '/arac', train: '/kadro', practice: '/yaris', plan: '/yaris' };
  const tap = (key: string) => {
    const at = serverNow();
    const session = v.rounds[v.round - 1].practice.findIndex((p, i) => at >= p && !drivenOr(v.me, i as 0 | 1 | 2));
    if (key === 'plan') useDesk.setState({ sheet: { plan: true } });
    else if (key === 'practice' && session >= 0) useDesk.setState({ sheet: { session: session as 0 | 1 | 2 } });
    else if (key === 'parts') toBench(router, v);
    else router.push(to[key] as never);
  };
  const words = done.map((x) => DONE[x.key]);
  const text = words.length > 1 ? `${words.slice(0, -1).join(', ')} ve ${words[words.length - 1]}` : words[0] ?? '';
  return (
    <Band tone="sheet" title="Bugün" right={open.length ? `Hepsini bitir: +${money(pay)}` : `${money(pay)} kazandın`}>
      <Kerb value={done.length / TASKS.length} />
      <View style={{ marginTop: 14, marginBottom: -12 }}>
        {open.filter((x) => x.key !== 'choice').map((x) => (
          <Tap key={x.key} accessibilityLabel={x.label} onPress={() => tap(x.key)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52, borderTopWidth: 1, borderTopColor: C.line }}>
            <T v="h3">{x.label}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{x.key === 'parts' ? <T v="row" c={C.ink2}>{Math.min(2, v.me.started)}/2</T> : null}<Go color={C.ink2} size={18} /></View>
          </Tap>
        ))}
        {done.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderTopWidth: 1, borderTopColor: C.line }}><Tick /><T v="small" c={C.ink2} style={{ fontSize: 14, flex: 1 }}>{text.charAt(0).toLocaleUpperCase('tr') + text.slice(1)} tamam</T></View>}
      </View>
    </Band>
  );
}

function Condition() {
  const v = useView();
  const tight = useColumn() < 370;
  const act = useLeague((s) => s.act);
  if (v.me.condition.every((c) => c >= 99)) return null;
  const names = v.me.seats.map((id) => lastName(v.me.drivers.find((d) => d.id === id)?.name ?? ''));
  return (
    <Band title="Kaza hasarı">
      <View style={{ gap: 16 }}>
        {v.me.condition.map((c, i) => {
          if (c >= 99) return null;
          const on = v.me.jobs.some((j) => j.kind === 'repair' && j.car === i);
          return (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <View style={{ flex: 1, gap: 7 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="h3" numberOfLines={1} style={{ flexShrink: 1 }}>{names[i]}</T><T v="row">{c}</T></View>
                <Bar value={c} color={c < 60 ? C.bad : c < 80 ? '#B97A00' : C.good} height={8} />
              </View>
              {on ? <Tag text="onarımda" /> : <Btn size="s" wide={false} kind="quiet" disabled={v.step === 2 || v.me.money < repairCost(c)} label="Onar" note={tight ? money(repairCost(c)) : `${money(repairCost(c))}, ${span(repairHours(c, v.me.facilities.pitHall, v.me.staff.chief?.skill ?? 0) * 3_600_000)}`} onPress={() => void act({ do: 'repair', car: i as 0 | 1 })} />}
            </View>
          );
        })}
      </View>
    </Band>
  );
}

function Door({ title, note, to, go, first, night }: { title: string; note: string; to?: string; go?: () => void; first?: boolean; night?: boolean }) {
  const router = useRouter();
  const [ink, ink2, line] = night ? ['#FFFFFF', C.laneInk2, 'rgba(255,255,255,0.16)'] : [C.ink, C.ink2, C.line];
  return (
    <Tap accessibilityLabel={`${title}. ${note}`} onPress={() => (go ? go() : router.push(to as never))} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: line }}>
      <View style={{ flex: 1 }}><T v="h3" c={ink}>{title}</T><T v="small" c={ink2} numberOfLines={1} style={{ fontSize: 14 }}>{note}</T></View>
      <Go color={ink2} size={18} />
    </Tap>
  );
}

export default function Garage() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const { wide } = useLayout();
  const [pulling, setPulling] = useState(false);
  // A bot may have left work on the benches; only the player's own first job is worth a question.
  const jobs = v.me.started;
  // The ad network starts here, quietly, so that the first film is quick when somebody asks for one.
  useEffect(() => { warmAds(); }, []);
  useEffect(() => {
    if (!jobs || useSession.getState().seen.includes('notices')) return;
    useSession.getState().mark('notices');
    void askForNotices();
  }, [jobs]);
  const news = v.news.find((n) => n.kind === 'report' || n.kind === 'preview' || n.kind === 'quali' || n.kind === 'season');
  const zones = openZones(v.me.facilities.marketing);
  const free = zones.filter((z) => !v.me.sponsors[z]).length;
  const build = v.me.jobs.find((j) => j.kind === 'build');
  const came = v.market.filter((m) => isNew(m, serverNow())).length;
  const home = useSession((s) => s.home);
  const teams = home?.leagues.length ?? 1;
  const empty = Math.max(0, (home?.slots ?? teams) - teams);
  const night = useBleed(S.edge);
  const by = news && news.by !== 'desk' ? PRESENTERS[news.by] : PRESENTERS.p1;
  return (
    <StagePage tab="garaj" pulling={pulling} onPull={() => { setPulling(true); void Promise.all([useSession.getState().refresh(), useLeague.getState().load(v.id, true)]).finally(() => setPulling(false)); }}>
      {wide && <View style={{ backgroundColor: t.nav, paddingHorizontal: S.edge, paddingTop: 14, paddingBottom: 18 }}><MainButton /></View>}
      <Hooks />
      <Recap />
      <Desk />
      {v.phase === 'racing' && <Condition />}
      <ChoiceCard />
      <Offers />
      {v.vote && !v.vote.mine && <Ballot />}
      <Today />
      {news && (
        <Tap accessibilityLabel={`Bülteni oku: ${news.title}`} onPress={() => router.push('/bulten')} style={{ height: 150, backgroundColor: t.second, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: S.edge, top: 0, bottom: 0, right: 142, justifyContent: 'center' }}><T v="small" style={{ fontSize: 14 }} c={t.onSecond}>{by.name}, {WHO[by.face]}</T><T c={t.onSecond} numberOfLines={3} style={{ fontFamily: F.wideBold, fontSize: 24, lineHeight: 28, paddingTop: 4 }}>{news.title}</T></View>
          <Bust alive id={by.face} team={null} width={150} height={138} style={{ position: 'absolute', right: 2, bottom: 0 }} />
        </Tap>
      )}
      <Band tone="sheet" title="Takımın" style={{ paddingBottom: 8 }}>
        <Door first title="Sürücü pazarı" note={v.phase === 'racing' ? `${came ? `${came} yeni isim, ` : ''}sıradaki ${span(v.marketAt - serverNow())} sonra` : 'Yeni sezonda açılır'} to="/pazar" />
        <Door title="Sponsorlar" note={free ? `${free} reklam alanı boş` : `${zones.length} alanın hepsi dolu`} to="/sponsor" />
        <Door title="Tesisler" note={build ? `İnşaat ${span(build.endsAt - serverNow())} sonra biter` : `Toplam ${FACILITIES.reduce((s, f) => s + v.me.facilities[f], 0)} seviye`} to="/tesis" />
        <Door title="Kasa" note={`${money(v.me.money)} var`} to="/kasa" />
      </Band>
      <View style={{ backgroundColor: C.lane, ...night, paddingTop: 22, paddingBottom: 10 }}>
        <T v="h2" c="#FFFFFF" accessibilityRole="header" style={{ marginBottom: 8 }}>Sen</T>
        <Door night first title="Takımların" note={`${teams} takım${empty ? `, ${empty} boş garaj` : ''}`} go={() => useDesk.setState({ teams: true })} />
        <Door night title="Kariyerin" note="Kupaların ve rütben" to="/kariyer" />
        <Door night title="Nasıl oynanır" note="Bir dakikalık deneme yarışı" to="/nasil" />
      </View>
    </StagePage>
  );
}
