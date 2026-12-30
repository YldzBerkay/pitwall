import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import Svg, { Circle, Line as SvgLine } from 'react-native-svg';
import {
  APPROACH, APPROACHES, AXES, AXIS_LABEL, FUTURE_FROM, GREY_FINE, K_CAR, LEAN_CARE, LEAN_STEP, MAX_LEVEL, PART_LABEL, PHASES, PHASE_LEVELS, SIDE_LABEL, SPREAD, TEST_COST, TEST_XP, ZONES, axesOf, copyShare, futureLevels, leanWish, midLevel, money, need, num, partCost, partGain,
  partHours, partSlots, phaseOf, queueSize, ruleOn, signShare, trackOf, trackScore, tunnelShare,
} from '@pitwall/shared';
import type { Approach, Car, Lean, PartKey } from '@pitwall/shared';
import { sfx } from '@/lib/sfx';
import { useStage } from '@/scene/stage';
import { Engines } from '@/screens/engines';
import { StagePage } from '@/screens/stage-page';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { Bar, Line, Seg, TrackLine } from '@/ui/bits';
import { JobLine } from '@/ui/job';
import { LiveRun } from '@/ui/run';
import { useLayout } from '@/ui/layout';
import { Kerb, Paint, Slot, Tag } from '@/ui/marks';
import { Ground, Band } from '@/ui/screen';
import { Btn, Go, Tap } from '@/ui/tap';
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
            <T center numberOfLines={2} maxFontSizeMultiplier={1.1} c={on ? C.ink : C.ink2} style={{ fontFamily: on ? F.tightBold : F.tight, fontSize: 14.5, lineHeight: 16, paddingTop: 7 }}>{name}</T>
          </View>
        );
      })}
    </View>
  );
}

/** What a part is like: which of its two characters it leans to, and how far the road has proven it. */
function Nature({ part }: { part: PartKey }) {
  const v = useView();
  const t = useTheme();
  const { lean, trust } = v.me.car[part];
  const [a, b] = SIDE_LABEL[part];
  return (
    <View style={{ marginTop: 18, gap: 14 }}>
      <View accessible accessibilityLabel={`Karakteri: ${lean < -0.1 ? a : lean > 0.1 ? b : 'dengeli'}`}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T c={lean < -0.1 ? C.ink : C.ink2} style={{ fontFamily: lean < -0.1 ? F.bold : F.medium, fontSize: 14 }}>{a}</T><T c={lean > 0.1 ? C.ink : C.ink2} style={{ fontFamily: lean > 0.1 ? F.bold : F.medium, fontSize: 14 }}>{b}</T></View>
        <View style={{ height: 22, justifyContent: 'center' }}>
          <View style={{ height: 4, backgroundColor: C.line }} />
          <View style={{ position: 'absolute', left: '50%', width: 2, top: 4, bottom: 4, marginLeft: -1, backgroundColor: C.paint }} />
          <View style={{ position: 'absolute', left: `${50 + Math.min(0, lean) * 50}%`, width: `${Math.abs(lean) * 50}%`, height: 8, backgroundColor: t.pale }} />
          <View style={{ position: 'absolute', left: `${50 + lean * 48}%`, marginLeft: -6, width: 12, height: 22, borderRadius: 3, backgroundColor: t.ink }} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <T v="strong" style={{ width: 78 }}>Sağlamlık</T>
        <View style={{ flex: 1 }}><Bar value={trust} height={10} color={trust < 45 ? C.bad : trust < 65 ? '#B97A00' : C.good} /></View>
        <T v="row" style={{ width: 28, textAlign: 'right' }}>{trust}</T>
      </View>
      {trust < 65 && <T v="small" c={C.ink2} style={{ fontSize: 14, marginTop: -6 }}>Yeni parça bozulabilir. Antrenmanda dene.</T>}
    </View>
  );
}

/** Which way to draw it: what the next five circuits say to either answer. */
function Direction({ part, lean, onLean }: { part: PartKey; lean: Lean; onLean: (l: Lean) => void }) {
  const v = useView();
  const next = v.rounds.slice(v.round - 1, v.round + 4).map((r) => ({ r, track: trackOf(r.track) }));
  const wish = leanWish(part, next.map((x) => x.track));
  const [a, b] = SIDE_LABEL[part];
  const gain = (n: number): number => {
    const track = next[n].track;
    const car: Car = { ...v.me.car, [part]: { ...v.me.car[part], lean: Math.max(-1, Math.min(1, v.me.car[part].lean + (lean || (wish > 0 ? 1 : -1)) * LEAN_STEP)) } };
    return (trackScore(axesOf(car), track) - trackScore(axesOf(v.me.car), track)) * K_CAR * track.lapSec;
  };
  return (
    <View style={{ paddingHorizontal: S.edge, paddingTop: 16, gap: 10, borderTopWidth: 1, borderTopColor: C.line }}>
      <T v="h3">Yönü</T>
      <Seg items={[{ key: '-1', label: a }, { key: '0', label: 'Koru' }, { key: '1', label: b }]} value={String(lean)} onChange={(k) => onLean(Number(k) as Lean)} />
      <View style={{ flexDirection: 'row' }} accessible accessibilityLabel={`Önündeki beş pist ${wish > LEAN_CARE ? b : wish < -LEAN_CARE ? a : 'ikisini de eşit'} istiyor`}>
        {next.map((x, i) => {
          const g = lean ? gain(i) : 0;
          return (
            <View key={x.r.n} style={{ flex: 1, alignItems: 'center', opacity: lean ? 1 : 0.55 }}>
              <TrackLine track={x.r.track} size={30} width={7} start={false} color={!lean || Math.abs(g) < 0.004 ? C.ink3 : g > 0 ? C.good : C.bad} />
              <T tab c={!lean || Math.abs(g) < 0.004 ? C.ink2 : g > 0 ? C.good : C.bad} style={{ fontFamily: F.tightBold, fontSize: 14.5, lineHeight: 17 }}>{lean ? `${g > 0 ? '−' : '+'}${num(Math.abs(g), 2)}` : x.track.nat}</T>
            </View>
          );
        })}
      </View>
      <T v="small" c={C.ink2} style={{ fontSize: 14 }}>Sıradaki 5 pist: {Math.abs(wish) < LEAN_CARE ? 'fark etmez' : (wish > 0 ? b : a).toLocaleLowerCase('tr')}{lean ? '. Sayılar tur başına saniye' : ''}</T>
    </View>
  );
}

/** One way to do the job. The bar shows where the result may land, the mark what to expect, the dotted line the next level. */
function Way({ a, level, on, pick, mean, scale, goal }: { a: Approach; level: number; on: boolean; pick: () => void; mean: number; scale: number; goal: number }) {
  const v = useView();
  const t = useTheme();
  const x = APPROACH[a];
  const [lo, hi] = [mean * x.lo, mean * x.hi];
  const mid = (lo + hi) / 2;
  const pc = (n: number) => `${Math.min(100, (n / scale) * 100)}%` as const;
  const time = span(partHours(level, a, v.me.facilities.factory) * HOUR);
  return (
    <Tap accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${x.label}, ${time}, beklenen ${Math.round(mid)} gelişim, ${money(partCost(level, a))}. ${x.text}`} onPress={pick} style={{ backgroundColor: on ? t.tint : C.card, borderTopWidth: 1, borderTopColor: C.line, paddingHorizontal: S.edge, minHeight: 70, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 32 }}><Svg width={22} height={22}><Circle cx={11} cy={11} r={on ? 8 : 9.5} fill="none" stroke={on ? t.ink : '#8A8C91'} strokeWidth={on ? 6 : 2} /></Svg></View>
      <View style={{ width: 90 }}><T v="h3" style={{ fontSize: 15.5 }} numberOfLines={1} adjustsFontSizeToFit>{x.label}</T><T v="cell" c={C.ink2}>{money(partCost(level, a))}</T></View>
      <View style={{ flex: 1, height: 54, justifyContent: 'center', marginRight: 10 }}>
        <View style={{ height: 14 }}>
          <View style={{ position: 'absolute', left: pc(lo), width: pc(hi - lo), top: 0, bottom: 0, backgroundColor: '#A6A7AB' }} />
          {hi > goal && <View style={{ position: 'absolute', left: pc(Math.max(lo, goal)), width: pc(hi - Math.max(lo, goal)), top: 0, bottom: 0, backgroundColor: C.good }} />}
          <View style={{ position: 'absolute', left: pc(mid), marginLeft: -1.5, top: -4, bottom: -4, width: 3, backgroundColor: C.ink }} />
        </View>
        <T tab style={{ position: 'absolute', left: pc(mid), marginLeft: -20, width: 40, bottom: 0, textAlign: 'center', fontFamily: F.tightBold, fontSize: 17, lineHeight: 20 }}>{Math.round(mid)}</T>
        {goal < scale && <Svg width={3} height="100%" style={{ position: 'absolute', left: pc(goal), top: 0 }}><SvgLine x1={1} x2={1} y1={0} y2={80} stroke={C.ink} strokeWidth={2} strokeDasharray="3 4" /></Svg>}
      </View>
      <Tag text={time} style={{ alignSelf: 'center' }} />
    </Tap>
  );
}

/** A bench given away now for a head start in the winter. */
function NextYear({ full }: { full: boolean }) {
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const { me } = v;
  const job = me.jobs.find((j) => j.kind === 'future');
  const level = midLevel(me);
  const cost = partCost(level, 'safe');
  const gain = v.yields.future * ((APPROACH.safe.lo + APPROACH.safe.hi) / 2);
  const early = v.round < FUTURE_FROM;
  return (
    <Band tone="asphalt" title="Gelecek sezonun aracı" right={me.future ? `+${num(futureLevels(me.future), 1)} seviye` : undefined}>
      <T c={C.asphaltInk2} style={{ marginBottom: 14 }}>{v.nextRule ? `Gelecek sezon ${PART_LABEL[v.nextRule].toLocaleLowerCase('tr')} herkes için baştan çizilecek. ` : ''}Bugünü yavaşlatır, gelecek sezona önde başlatır.{early ? ` ${FUTURE_FROM}. yarıştan sonra açılır.` : ''}</T>
      {job ? <Tag text={`${span(job.endsAt - v.now)} sonra çizimler hazır`} /> : <Btn label={full ? 'Tezgâhlar dolu' : 'Tezgâh ayır'} note={full ? ' ' : `+${num(futureLevels(me.future + gain) - futureLevels(me.future), 2)} sv, ${money(cost)}`} kind="light" disabled={busy || early || full || v.phase !== 'racing' || me.money < cost} onPress={() => void act({ do: 'future', approach: 'safe' }).then((ok) => ok && say('Çizim masası yeni sezona döndü.', 'good'))} />}
    </Band>
  );
}

export default function CarScreen() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const { wide } = useLayout();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const part: PartKey = useStage((s) => s.focus) ?? 'floor';
  const [way, setWay] = useState<Approach>('normal');
  const [why, setWhy] = useState(false);
  const [leans, setLeans] = useState<Partial<Record<PartKey, Lean>>>({});
  const { me } = v;
  const { level, xp } = me.car[part];
  const phase = phaseOf(level);
  const track = trackOf(v.rounds[v.round - 1].track);
  // Until the player chooses, the arrow follows what the next circuits ask for.
  const wish = leanWish(part, v.rounds.slice(v.round - 1, v.round + 4).map((r) => trackOf(r.track)));
  const lean: Lean = leans[part] ?? (wish > LEAN_CARE ? 1 : wish < -LEAN_CARE ? -1 : 0);
  const slots = partSlots(me.facilities.factory);
  const jobs = me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future');
  const running = jobs.find((j) => j.part === part);
  const free = slots - jobs.length;
  const full = free <= 0;
  const canQueue = me.queue.length < queueSize(me.facilities.factory);
  const place = v.round < 3 ? me.expected : v.table.indexOf(me.key) + 1;
  const behind = Math.max(0, v.best.parts[part] - level);
  const { designer } = me.staff;
  const mean = v.yields[part] + (me.spyBonus[part] ?? 0);
  const x = APPROACH[way];
  const cost = partCost(level, way);
  const mine = axesOf(me.car);
  const goal = need(level) - xp;
  const scale = mean * 2.05;
  const gain = partGain(part, track) * K_CAR * track.lapSec;
  const name = PART_LABEL[part].toLocaleLowerCase('tr');
  const spread = ruleOn({ rule: v.rule, now: v.round - 1 }, 'catchUp') ? SPREAD.catchUp : ruleOn({ rule: v.rule, now: v.round - 1 }, 'equal') ? SPREAD.equal : 1;
  const share = 1 + (tunnelShare(place) - 1) * spread;
  const sign = signShare(designer?.id, part);
  const testing = me.jobs.find((j) => j.kind === 'test');
  const open = !running && level < MAX_LEVEL && v.phase === 'racing';
  const start = async (queue: boolean) => {
    if (await act(queue ? { do: 'queue', part, approach: way, lean } : { do: 'part', part, approach: way, lean })) {
      sfx.play('wrench');
      say(queue ? `${PART_LABEL[part]} sıraya girdi.` : `${PART_LABEL[part]} tezgâhta.`, 'good');
    }
  };
  const go = full ? <Btn label={canQueue ? 'Sıraya koy' : 'Tezgâhlar dolu'} note={canQueue ? money(cost) : ' '} disabled={!canQueue || busy} onPress={() => void start(true)} />
    : <Btn label="İşi başlat" note={money(cost)} disabled={busy || me.money < cost} onPress={() => void start(false)} />;
  return (
    <StagePage tab="arac" foot={open ? <View style={{ paddingHorizontal: S.edge, paddingTop: wide ? 10 : 7, paddingBottom: 10, gap: 5 }}>{!wide && <T v="small" c={C.ink2} numberOfLines={1} style={{ fontSize: 14 }}>{x.label}{lean ? `, ${SIDE_LABEL[part][lean > 0 ? 1 : 0].toLocaleLowerCase('tr')}` : ''}: yaklaşık +{Math.round(mean * ((x.lo + x.hi) / 2))} gelişim</T>}{go}</View> : null}>
      <Band first>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
          <T style={{ fontFamily: F.wideBold, fontSize: 29.5, lineHeight: 35}}>{level}. seviye</T>
          <T v="small" c={C.ink2} style={{ fontSize: 14, flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{level >= MAX_LEVEL ? 'En üst seviye' : phase < 5 ? `${PHASES[Math.min(4, phase)]}: ${phase * PHASE_LEVELS + 1 - level} seviye` : 'Son evre'}</T>
        </View>
        <Ladder part={part} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 14 }}>
          <TrackLine track={track.key} size={42} width={6} start={false} />
          <T style={{ flex: 1 }}>Bir seviye, bu pistte: <T v="strong" c={C.good}>turda {num(gain, 2)} saniye</T></T>
        </View>
        <Nature part={part} />
      </Band>

      <View style={{ height: 8 }} />
      {running ? (
        <Band title="Şu an tezgâhta"><Slot on><JobLine job={running} /></Slot></Band>
      ) : open ? (
        <Ground style={{ paddingTop: 20, paddingBottom: wide ? 8 : 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: S.edge, paddingBottom: 10 }}><T v="h2">Tezgâha iş ver</T><T v="small" c={C.ink2} style={{ fontSize: 14 }}>{full ? 'Tezgâhlar dolu' : `${free} tezgâh boş`}</T></View>
          <View style={{ height: 22 }}>{goal < scale && <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ position: 'absolute', left: S.edge + 120, right: S.edge, fontFamily: F.tightBold, fontSize: 15.5, lineHeight: 18 }}>Gelişim, kesik çizgi {level + 1}. seviye</T>}</View>
          {APPROACHES.map((a) => <Way key={a} a={a} level={level} on={way === a} pick={() => setWay(a)} mean={mean} scale={scale} goal={goal} />)}
          <T c={way === 'grey' ? C.bad : C.ink2} style={{ paddingHorizontal: S.edge, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>{x.text}{way === 'grey' ? ` Yakalanırsa puanı silinir ve ${money(GREY_FINE)} ceza gelir; toplam ihtimal %17.` : ''}</T>
          <Direction part={part} lean={lean} onLean={(l) => setLeans((q) => ({ ...q, [part]: l }))} />
          <View style={{ paddingHorizontal: S.edge, paddingTop: 16, gap: 10 }}>
            {me.money < cost ? <T v="small" c={C.bad}>Bütçen {money(cost - me.money)} eksik. Sponsor bul ya da yedek sürücü sat.</T> : full && !canQueue ? <T v="small" c={C.ink2}>Sırada yer yok. Atölye büyüyünce daha çok iş bekler.</T> : null}
          </View>
        </Ground>
      ) : null}

      {me.queue.length > 0 && (
        <Band title="Sıradaki işler" style={{ marginTop: 8 }}>
          {me.queue.map((q, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flex: 1 }}><T v="h3">{PART_LABEL[q.part]}</T><T v="small" c={C.ink2}>{APPROACH[q.approach].label}{q.lean ? `, ${SIDE_LABEL[q.part][q.lean > 0 ? 1 : 0].toLocaleLowerCase('tr')}` : ''}. Para başlayınca alınır</T></View>
              <Tap accessibilityLabel={`${PART_LABEL[q.part]} işini sıradan çıkar`} onPress={() => void act({ do: 'unqueue', index: i })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Trash2 size={20} color={C.ink2} /></Tap>
            </View>
          ))}
        </Band>
      )}

      <View style={{ height: 8 }} />
      <Engines />
      <NextYear full={full} />

      {level < MAX_LEVEL && (
        <Band tone="sheet" style={{ paddingTop: 6, paddingBottom: why ? 12 : 6 }}>
          <Tap accessibilityLabel={`Neden ${Math.round(mean * ((x.lo + x.hi) / 2))} gelişim?`} accessibilityState={{ expanded: why }} onPress={() => setWhy(!why)} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T v="h2">Neden +{Math.round(mean * ((x.lo + x.hi) / 2))}?</T><View style={{ transform: [{ rotate: why ? '-90deg' : '90deg' }] }}><Go color={C.ink2} /></View></Tap>
          {why && <>
          <Line label={`Rüzgâr tüneli saati, ${place}. sıradasın`} note={spread !== 1 ? 'Oylanan kural bu payı değiştiriyor.' : place <= 4 ? 'Öndekiler daha az saat alır.' : 'Geridekiler daha çok saat alır.'} value={`× ${num(share, 2)}`} tone={share >= 1 ? 'good' : 'bad'} />
          <Line label={behind ? `Rakibe bakmak, en iyi ${name} ${behind} seviye önde` : `En iyi ${name} sende`} value={`+ %${Math.round((copyShare(behind) - 1) * 100)}`} tone={behind ? 'good' : undefined} />
          <Line label={`Tünelin, ${me.facilities.tunnel}. seviye`} value={`+ %${me.facilities.tunnel * 6}`} />
          <Line label={designer ? `Tasarım şefi ${designer.name}` : 'Tasarım şefi yok'} value={`+ %${Math.round((designer?.skill ?? 0) * 0.26)}`} last={sign === 1 && !me.spyBonus[part]} />
          {sign !== 1 && <Line label={sign > 1 ? `Bu parça ${designer!.name.split(' ')[0]} için imza işi` : `Bu parça ${designer!.name.split(' ')[0]} için zayıf nokta`} value={`${sign > 1 ? '+' : '−'} %${Math.round(Math.abs(sign - 1) * 100)}`} tone={sign > 1 ? 'good' : 'bad'} last={!me.spyBonus[part]} />}
          {me.spyBonus[part] ? <Line label="Casusun getirdiği çizimler" value={`+ ${me.spyBonus[part]}`} tone="good" last /> : null}
          </>}
        </Band>
      )}

      <Band title="Arabanın karakteri" right="Çizgi: ligin en iyisi">
        <View style={{ gap: 14 }}>
          {AXES.map((a) => {
            const ask = a === 'corner' || a === 'straight' || a === 'traction' ? track.demand[a] : 0;
            return (
              <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 98 }}><T v="strong">{AXIS_LABEL[a]}</T>{ask > 0.4 ? <T v="tiny" c={t.ink}>bu pistin isteği</T> : null}</View>
                <View style={{ flex: 1 }}><Bar value={mine[a]} best={v.best.axes[a]} height={12} /></View>
                <T v="row" style={{ width: 28, textAlign: 'right' }}>{Math.round(mine[a])}</T>
              </View>
            );
          })}
        </View>
      </Band>

      {testing ? (
        <Band tone="asphalt" title="Gizli test" right={PART_LABEL[testing.part!]}><LiveRun dark job={testing} track={track.key} title="Araban pistte" /></Band>
      ) : v.phase === 'racing' && (
        <Band tone="sheet" title="Gizli test" right={`${me.tests} hak`}>
          <T c={C.ink2} style={{ marginBottom: 14 }}>İki saat pist senin: ayar tam bulunur, {name} +{TEST_XP}.</T>
          <Btn label="Teste çık" note={money(TEST_COST)} kind="quiet" disabled={busy || me.tests <= 0 || v.step !== 0 || me.money < TEST_COST} onPress={() => void act({ do: 'test', part }).then((ok) => ok && say('Araba piste çıktı.', 'good'))} />
        </Band>
      )}
      <View style={{ height: 8 }} />
      <Band title="Görünüşü">
        <View style={{ gap: 10 }}>
          <Btn label="Arabanı boya" kind="quiet" onPress={() => router.push('/boya')} />
          <Btn label="Reklam alanları" note={`${Object.keys(me.sponsors).length}/${ZONES.length}`} kind="quiet" onPress={() => router.push('/sponsor')} />
        </View>
      </Band>
    </StagePage>
  );
}
