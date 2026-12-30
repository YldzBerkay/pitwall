import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { create } from 'zustand';
import Svg, { Path } from 'react-native-svg';
import { APPROACH, FACILITIES, PART_LABEL, PRESENTERS, TASKS, benchPart, lastName, money, openZones, partSlots, repairCost, repairHours } from '@pitwall/shared';
import type { Job, LeagueView } from '@pitwall/shared';
import { askForNotices } from '@/lib/notices';
import { ENGINEER_NAME, nextMoment, nextStep } from '@/lib/next';
import type { Step } from '@/lib/next';
import { Bust } from '@/scene/portrait';
import { Ballot, ChoiceCard, DuelCard, Offers } from '@/screens/paddock';
import { PlanSheet } from '@/screens/plan-sheet';
import { PracticeSheet } from '@/screens/practice-sheet';
import { Recap } from '@/screens/recap';
import { StagePage } from '@/screens/stage-page';
import { useStage } from '@/scene/stage';
import { useLeague, useView } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { Bar } from '@/ui/bits';
import { SkipSheet, jobTitle } from '@/ui/job';
import { Board, Kerb, Paint, Tag } from '@/ui/marks';
import { Band } from '@/ui/screen';
import { Btn, Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { useColumn } from '@/ui/layout';
import { long, span, useNow } from '@/ui/time';

/** To the car page, on a part that can be worked on right away. */
function toBench(router: ReturnType<typeof useRouter>, me: LeagueView['me']) {
  const part = benchPart(me);
  if (part) useStage.getState().show({ focus: part });
  router.push('/arac');
}

/** What lies open on the desk: the engineer's button and the list of the day lead to the same sheets. */
const useDesk = create<{ sheet: Step['open'] | null }>(() => ({ sheet: null }));
function Desk() {
  const sheet = useDesk((s) => s.sheet);
  const close = () => useDesk.setState({ sheet: null });
  return (
    <>
      <PlanSheet open={!!sheet && 'plan' in sheet} onClose={close} />
      <PracticeSheet session={sheet && 'session' in sheet ? sheet.session : null} onClose={close} />
    </>
  );
}

function Now() {
  const v = useView();
  const now = useNow(1000);
  const router = useRouter();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const step = nextStep(v, now);
  const moment = nextMoment(v, now);
  // Beside the board the words need a column of their own; where there is none they go under it.
  const under = useColumn() < 370 && !!moment;
  const go = () => {
    if (step.act === 'stay') void act({ do: 'stay', stay: true });
    else if (step.act === 'repair') void act({ do: 'repair', car: step.car ?? 0 });
    else if (step.open) useDesk.setState({ sheet: step.open });
    else if (step.part) toBench(router, v.me);
    else if (step.to) router.push(step.to as never);
  };
  return (
    <Band first style={{ paddingBottom: 20 }}>
      <View style={{ flexDirection: under ? 'column' : 'row', gap: under ? 9 : 16, alignItems: under ? 'stretch' : 'flex-start', /* the button below keeps its place whatever she says */ minHeight: under ? 134 : 92 }}>
        {moment && <Board title={moment.label} text={long(moment.at - now)} />}
        <T style={{ flex: under ? undefined : 1, paddingTop: 3, fontSize: 16, lineHeight: 22 }}><T style={{ fontFamily: F.bold, fontSize: 16, lineHeight: 22 }}>{ENGINEER_NAME}: </T>{step.say}</T>
      </View>
      <Btn label={step.label} onPress={go} disabled={busy} style={{ marginTop: 18 }} />
    </Band>
  );
}

const Tick = ({ size = 16, color = C.good }: { size?: number; color?: string }) => <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M4 12.5l5.2 5.2L20 6.5" fill="none" stroke={color} strokeWidth={3.4} /></Svg>;
const DONE: Record<string, string> = { choice: 'günün kararı', read: 'bülten', parts: 'parça işleri', train: 'antrenman', practice: 'seans', plan: 'yarış planı' };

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
    const session = v.rounds[v.round - 1].practice.findIndex((p, i) => at >= p && !v.me.knowledge.runs.some((r) => r.session === i));
    if (key === 'plan') useDesk.setState({ sheet: { plan: true } });
    else if (key === 'practice' && session >= 0) useDesk.setState({ sheet: { session: session as 0 | 1 | 2 } });
    else if (key === 'parts') toBench(router, v.me);
    else router.push(to[key] as never);
  };
  const words = done.map((x) => DONE[x.key]);
  const text = words.length > 1 ? `${words.slice(0, -1).join(', ')} ve ${words[words.length - 1]}` : words[0] ?? '';
  return (
    <Band tone="sheet" title="Bugün" right={open.length ? `Hepsi bitince ${money(pay)}` : `${money(pay)} kazandın`}>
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

function Bench({ job }: { job: Job }) {
  const v = useView();
  const now = useNow(1000);
  const [open, setOpen] = useState(false);
  const left = Math.max(0, job.endsAt - now);
  return (
    <>
      <Tap accessibilityLabel={`${jobTitle(job, v)}, ${span(left)} kaldı`} onPress={() => setOpen(true)} style={{ height: 110, paddingHorizontal: 14, paddingTop: 15 }}>
        <Paint color="#FFFFFF" />
        <T v="h3" c="#FFFFFF" numberOfLines={1}>{jobTitle(job, v)}</T>
        <T v="small" c={C.asphaltInk2} numberOfLines={1} style={{ marginBottom: 9 }}>{job.approach ? APPROACH[job.approach].label : 'Sürüyor'}</T>
        <Kerb value={1 - left / Math.max(1, job.endsAt - job.startedAt)} height={10} dark />
        <Tag text={left > 0 ? span(left) : 'bitti'} style={{ marginTop: 8 }} />
      </Tap>
      <SkipSheet job={job} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Benches() {
  const v = useView();
  const router = useRouter();
  const n = partSlots(v.me.facilities.factory);
  const jobs = v.me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future');
  const rest = v.me.jobs.filter((j) => j.kind !== 'part' && j.kind !== 'future');
  const all = [...jobs, ...rest];
  const free = Math.max(0, n - jobs.length);
  return (
    <Band tone="asphalt" title="Tezgâhlar" right={v.me.queue.length ? `Sırada ${v.me.queue.map((q) => PART_LABEL[q.part].toLocaleLowerCase('tr')).join(', ')}` : undefined}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {all.map((j) => <View key={j.id} style={{ width: '46%', flexGrow: 1 }}><Bench job={j} /></View>)}
        {Array.from({ length: free }, (_, i) => (
          <View key={i} style={{ width: '46%', flexGrow: 1 }}>
            <Tap accessibilityLabel="Boş tezgâh, iş koy" onPress={() => toBench(router, v.me)} style={{ height: 110, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Paint color="#FFFFFF" />
              <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M12 4v16M4 12h16" stroke="#FFFFFF" strokeWidth={3} /></Svg><T v="h3" c="#FFFFFF">İş koy</T>
            </Tap>
          </View>
        ))}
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

function Door({ title, note, to, first }: { title: string; note: string; to: string; first?: boolean }) {
  const router = useRouter();
  return (
    <Tap accessibilityLabel={`${title}. ${note}`} onPress={() => router.push(to as never)} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
      <View style={{ flex: 1 }}><T v="h3">{title}</T><T v="small" c={C.ink2} numberOfLines={1} style={{ fontSize: 14 }}>{note}</T></View>
      <Go color={C.ink2} size={18} />
    </Tap>
  );
}

export default function Garage() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const [pulling, setPulling] = useState(false);
  // A bot may have left work on the benches; only the player's own first job is worth a question.
  const jobs = v.me.started;
  useEffect(() => {
    if (!jobs || useSession.getState().seen.includes('notices')) return;
    useSession.getState().mark('notices');
    void askForNotices();
  }, [jobs]);
  const news = v.news.find((n) => n.kind === 'report' || n.kind === 'preview' || n.kind === 'quali' || n.kind === 'season');
  const zones = openZones(v.me.facilities.marketing);
  const free = zones.filter((z) => !v.me.sponsors[z]).length;
  const build = v.me.jobs.find((j) => j.kind === 'build');
  const by = news && news.by !== 'desk' ? PRESENTERS[news.by] : PRESENTERS.p1;
  return (
    <StagePage tab="garaj" pulling={pulling} onPull={() => { setPulling(true); void Promise.all([useSession.getState().refresh(), useLeague.getState().load(v.id, true)]).finally(() => setPulling(false)); }}>
      <Recap />
      <Now />
      <Desk />
      {v.phase === 'racing' && <Condition />}
      <ChoiceCard />
      <Offers />
      {v.vote && !v.vote.mine && <Ballot />}
      <DuelCard quiet />
      <Today />
      {v.phase === 'racing' && <Benches />}
      {news && (
        <Tap accessibilityLabel={`Bülteni oku: ${news.title}`} onPress={() => router.push('/bulten')} style={{ height: 150, backgroundColor: t.second, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: S.edge, top: 0, bottom: 0, right: 142, justifyContent: 'center' }}><T v="small" style={{ fontSize: 14 }} c={t.onSecond}>{by.name}</T><T c={t.onSecond} numberOfLines={3} style={{ fontFamily: F.wideBold, fontSize: 21, lineHeight: 26, letterSpacing: -0.2, paddingTop: 4 }}>{news.title}</T></View>
          <Bust alive id={by.face} team={null} width={150} height={138} style={{ position: 'absolute', right: 2, bottom: 0 }} />
        </Tap>
      )}
      <Band tone="sheet" title="Takımın" style={{ paddingBottom: 8 }}>
        <Door first title="Sponsorlar" note={free ? `${free} reklam alanı boş, para masada` : `${zones.length} alanın hepsi dolu`} to="/sponsor" />
        <Door title="Tesisler" note={build ? `İnşaat ${span(build.endsAt - serverNow())} sonra biter` : `Toplam ${FACILITIES.reduce((s, f) => s + v.me.facilities[f], 0)} seviye`} to="/tesis" />
        <Door title="Kasa" note={`${money(v.me.money)} var`} to="/kasa" />
        <Door title="Nasıl oynanır" note="Sekiz kart ve bir dakikalık deneme yarışı" to="/nasil" />
        <Door title="Kariyerin" note="Kupa dolabı, rütbe ve sıralama" to="/kariyer" />
      </Band>
    </StagePage>
  );
}
