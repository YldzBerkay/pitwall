import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import Animated, { useAnimatedScrollHandler } from 'react-native-reanimated';
import Svg, { Circle, Line as SvgLine } from 'react-native-svg';
import {
  APPROACH, AXES, AXIS_LABEL, K_CAR, MAX_LEVEL, PART_LABEL, PHASES, PHASE_LEVELS, QUEUE_FACTORY, TEST_COST, axesOf, behindBest, copyShare, money, need, num, partCost, partGain, partHours, partSlots, partYield, phaseOf, trackOf, tunnelShare,
} from '@pitwall/shared';
import type { Approach, League, PartKey } from '@pitwall/shared';
import { sfx } from '@/lib/sfx';
import { useStage } from '@/scene/stage';
import { stageScroll, useStageHeight } from '@/screens/stage-layer';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { Bar, Line, TrackLine } from '@/ui/bits';
import { JobLine } from '@/ui/job';
import { Kerb, Paint, Slot, Tag } from '@/ui/marks';
import { Band } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { say } from '@/ui/toast';

const HOUR = 3_600_000;

/** Five slots, one for every shape the part will take; the kerb inside shows how far it is. */
function Ladder({ part }: { part: PartKey }) {
  const v = useView();
  const { level, xp } = v.me.car[part];
  const phase = phaseOf(level);
  const at = level >= MAX_LEVEL ? MAX_LEVEL : level - 1 + xp / need(level);
  return (
    <View style={{ flexDirection: 'row', gap: 4, paddingTop: 14 }} accessible accessibilityLabel={`${phase}. evre, ${PHASES[phase - 1]}`}>
      {PHASES.map((name, i) => {
        const on = i === phase - 1;
        return (
          <View key={name} style={{ flex: 1 }}>
            <View style={{ height: 32, paddingTop: 11, paddingHorizontal: 5 }}><Paint color={on ? C.ink : C.paint} full /><Kerb value={(at - i * PHASE_LEVELS) / PHASE_LEVELS} height={14} /></View>
            <T center numberOfLines={1} adjustsFontSizeToFit c={on ? C.ink : C.ink2} style={{ fontFamily: on ? F.tightBold : F.tight, fontSize: 12.5, lineHeight: 16, paddingTop: 8 }}>{name}</T>
          </View>
        );
      })}
    </View>
  );
}

/** One way to do the job. The bar shows where the result may land, the mark what to expect, the dotted line the next level. */
function Way({ a, part, on, pick, mean, scale, goal }: { a: Approach; part: PartKey; on: boolean; pick: () => void; mean: number; scale: number; goal: number }) {
  const v = useView();
  const t = useTheme();
  const { level } = v.me.car[part];
  const x = APPROACH[a];
  const [lo, hi] = [mean * x.lo, mean * x.hi];
  const mid = (lo + hi) / 2;
  const pc = (n: number) => `${Math.min(100, (n / scale) * 100)}%` as const;
  const time = span(partHours(level, a, v.me.facilities.factory) * HOUR);
  return (
    <Tap accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${x.label}, ${time}, beklenen ${Math.round(mid)} puan, ${money(partCost(level, a))}. ${x.text}`} onPress={pick} style={{ backgroundColor: on ? t.tint : C.card, borderTopWidth: 1, borderTopColor: C.line, paddingHorizontal: S.edge, minHeight: 78, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 34 }}><Svg width={22} height={22}><Circle cx={11} cy={11} r={on ? 8 : 9.5} fill="none" stroke={on ? t.ink : '#8A8C91'} strokeWidth={on ? 6 : 2} /></Svg></View>
      <View style={{ width: 96 }}><T v="h3" style={{ fontSize: 16.5 }} numberOfLines={1} adjustsFontSizeToFit>{x.label}</T><T v="cell" c={C.ink2}>{money(partCost(level, a))}</T></View>
      <View style={{ flex: 1, height: 54, justifyContent: 'center', marginRight: 10 }}>
        <View style={{ height: 14 }}>
          <View style={{ position: 'absolute', left: pc(lo), width: pc(hi - lo), top: 0, bottom: 0, backgroundColor: '#A6A7AB' }} />
          {hi > goal && <View style={{ position: 'absolute', left: pc(Math.max(lo, goal)), width: pc(hi - Math.max(lo, goal)), top: 0, bottom: 0, backgroundColor: C.good }} />}
          <View style={{ position: 'absolute', left: pc(mid), marginLeft: -1.5, top: -4, bottom: -4, width: 3, backgroundColor: C.ink }} />
        </View>
        <T tab style={{ position: 'absolute', left: pc(mid), marginLeft: -20, width: 40, bottom: 0, textAlign: 'center', fontFamily: F.tightBold, fontSize: 15, lineHeight: 17 }}>{Math.round(mid)}</T>
        {goal < scale && <Svg width={3} height="100%" style={{ position: 'absolute', left: pc(goal), top: 0 }}><SvgLine x1={1} x2={1} y1={0} y2={80} stroke={C.ink} strokeWidth={2} strokeDasharray="3 4" /></Svg>}
      </View>
      <Tag text={time} style={{ alignSelf: 'center' }} />
    </Tap>
  );
}

export default function CarScreen() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const h = useStageHeight('arac');
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const part: PartKey = useStage((s) => s.focus) ?? 'floor';
  const [way, setWay] = useState<Approach>('normal');
  const scroll = useAnimatedScrollHandler((e) => { stageScroll.value = e.contentOffset.y; });
  const { me } = v;
  const { level, xp } = me.car[part];
  const phase = phaseOf(level);
  const track = trackOf(v.rounds[v.round - 1].track);
  const slots = partSlots(me.facilities.factory);
  const jobs = me.jobs.filter((j) => j.kind === 'part');
  const running = jobs.find((j) => j.part === part);
  const free = slots - jobs.length;
  const full = free <= 0;
  const canQueue = me.facilities.factory >= QUEUE_FACTORY && me.queue.length < slots;
  const place = v.round < 3 ? me.expected : v.table.indexOf(me.key) + 1;
  const behind = behindBest({ teams: Object.fromEntries(v.teams.map((x) => [x.key, { car: x.parts }])) } as unknown as League, { car: me.car } as never, part);
  const designer = me.staff.designer?.skill ?? 0;
  const mean = partYield(me.facilities.tunnel, designer, place, behind) + (me.spyBonus[part] ?? 0);
  const x = APPROACH[way];
  const cost = partCost(level, way);
  const mine = axesOf(me.car);
  const goal = need(level) - xp;
  const scale = mean * 2.05;
  const gain = partGain(part, track) * K_CAR * track.lapSec;
  const name = PART_LABEL[part].toLocaleLowerCase('tr');
  const start = async (queue: boolean) => {
    if (await act(queue ? { do: 'queue', part, approach: way } : { do: 'part', part, approach: way })) {
      sfx.play('wrench');
      say(queue ? `${PART_LABEL[part]} sıraya girdi.` : `${PART_LABEL[part]} tezgâhta.`, 'good');
    }
  };
  return (
    <Animated.ScrollView onScroll={scroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} style={{ flex: 1, backgroundColor: C.sheet }} contentContainerStyle={{ paddingTop: h, paddingBottom: 30 }}>
      <Band first>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <T style={{ fontFamily: F.wideBold, fontSize: 26, lineHeight: 30, letterSpacing: -0.5 }}>{level}. seviye</T>
          <T v="small" c={C.ink2} style={{ fontSize: 14 }}>{level >= MAX_LEVEL ? 'En üst seviye' : phase < 5 ? `${PHASES[Math.min(4, phase)]} ${phase * PHASE_LEVELS + 1 - level} seviye sonra` : 'Son evre'}</T>
        </View>
        <Ladder part={part} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 14 }}>
          <TrackLine track={track.key} size={42} width={6} start={false} />
          <T style={{ flex: 1 }}>{track.name}, bir seviye: <T v="strong" c={C.good}>turda {num(gain, 2)} saniye</T></T>
        </View>
      </Band>

      <View style={{ height: 8 }} />
      {running ? (
        <Band title="Şu an tezgâhta"><Slot on><JobLine job={running} /></Slot></Band>
      ) : level < MAX_LEVEL && v.phase === 'racing' ? (
        <View style={{ backgroundColor: C.card, paddingTop: 20, paddingBottom: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: S.edge, paddingBottom: 10 }}><T v="h2">Tezgâha iş ver</T><T v="small" c={C.ink2} style={{ fontSize: 14 }}>{full ? 'Tezgâhlar dolu' : `${free} tezgâh boş`}</T></View>
          <View style={{ paddingLeft: S.edge + 130, paddingRight: S.edge + 84, height: 22 }}>{goal < scale && <T numberOfLines={1} style={{ position: 'absolute', left: S.edge + 130, width: 230, fontFamily: F.tightBold, fontSize: 13.5, lineHeight: 18 }}>Beklenen puan, çizgi {level + 1}. seviye</T>}</View>
          {(['bold', 'normal', 'safe'] as Approach[]).map((a) => <Way key={a} a={a} part={part} on={way === a} pick={() => setWay(a)} mean={mean} scale={scale} goal={goal} />)}
          <View style={{ paddingHorizontal: S.edge, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 13, gap: 12 }}>
            <T c={C.ink2}>{x.text}</T>
            {full ? <Btn label={canQueue ? 'Sıraya koy' : 'Tezgâhlar dolu'} note={canQueue ? money(cost) : ' '} disabled={!canQueue || busy} onPress={() => void start(true)} />
              : <Btn label="İşi başlat" note={money(cost)} disabled={busy || me.money < cost} onPress={() => void start(false)} />}
            {me.money < cost ? <T v="small" c={C.bad}>Bütçen {money(cost - me.money)} eksik. Sponsor bul ya da yedek sürücü sat.</T> : full && me.facilities.factory < QUEUE_FACTORY ? <T v="small" c={C.ink2}>Atölye {QUEUE_FACTORY}. seviyeye çıkınca sıraya iş koyabilirsin.</T> : null}
          </View>
        </View>
      ) : null}

      {me.queue.length > 0 && (
        <Band title="Sıradaki işler" style={{ marginTop: 8 }}>
          {me.queue.map((q, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View><T v="h3">{PART_LABEL[q.part]}</T><T v="small" c={C.ink2}>{APPROACH[q.approach].label}, para başlayınca alınır</T></View>
              <Tap accessibilityLabel={`${PART_LABEL[q.part]} işini sıradan çıkar`} onPress={() => void act({ do: 'unqueue', index: i })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Trash2 size={20} color={C.ink2} /></Tap>
            </View>
          ))}
        </Band>
      )}

      {level < MAX_LEVEL && (
        <Band tone="sheet" title={`Neden ${Math.round(mean * ((x.lo + x.hi) / 2))} puan?`} style={{ paddingBottom: 12 }}>
          <Line label={`Rüzgâr tüneli saati, ${place}. sıradasın`} note={place <= 4 ? 'Öndekiler daha az saat alır.' : 'Geridekiler daha çok saat alır.'} value={`× ${num(tunnelShare(place), 2)}`} tone={tunnelShare(place) >= 1 ? 'good' : 'bad'} />
          <Line label={behind ? `Rakibe bakmak, en iyi ${name} ${behind} seviye önde` : `En iyi ${name} sende`} value={`+ %${Math.round((copyShare(behind) - 1) * 100)}`} tone={behind ? 'good' : undefined} />
          <Line label={`Tünelin, ${me.facilities.tunnel}. seviye`} value={`+ %${me.facilities.tunnel * 6}`} />
          <Line label={me.staff.designer ? `Tasarım şefi ${me.staff.designer.name}` : 'Tasarım şefi yok'} value={`+ %${Math.round(designer * 0.26)}`} last={!me.spyBonus[part]} />
          {me.spyBonus[part] ? <Line label="Casusun getirdiği çizimler" value={`+ ${me.spyBonus[part]}`} tone="good" last /> : null}
        </Band>
      )}

      <Band title="Arabanın karakteri" right="Çizgi: ligin en iyisi">
        <View style={{ gap: 14 }}>
          {AXES.map((a) => {
            const best = Math.max(...v.teams.map((q) => q.axes[a]));
            const ask = a === 'corner' || a === 'straight' || a === 'traction' ? track.demand[a] : 0;
            return (
              <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 98 }}><T v="strong">{AXIS_LABEL[a]}</T>{ask > 0.4 ? <T v="tiny" c={t.ink}>bu pistin isteği</T> : null}</View>
                <View style={{ flex: 1 }}><Bar value={mine[a]} best={best} height={12} /></View>
                <T v="row" style={{ width: 28, textAlign: 'right' }}>{Math.round(mine[a])}</T>
              </View>
            );
          })}
        </View>
      </Band>

      {v.phase === 'racing' && (
        <Band tone="asphalt" title="Gizli test" right={`${me.tests} hak`}>
          <T c={C.asphaltInk2} style={{ marginBottom: 14 }}>Kimse görmeden pist kirala. Ayarı tam bulursun, seçili parça da 70 puan kazanır. Herkese sezonda üç kez.</T>
          <Btn label="Teste çık" note={money(TEST_COST)} kind="light" disabled={busy || me.tests <= 0 || v.step !== 0 || me.money < TEST_COST} onPress={() => void act({ do: 'test', part }).then((ok) => ok && say('Test bitti. Ayarın hazır, parça gelişti.', 'good'))} />
        </Band>
      )}
      <Band tone="sheet"><Btn label="Reklam alanlarını yönet" kind="quiet" onPress={() => router.push('/sponsor')} /></Band>
    </Animated.ScrollView>
  );
}
