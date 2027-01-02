/** The car: make a part better, look after the engines, see where the car stands. Three short pages instead of one long one. */
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CircleHelp, X } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import {
  APPROACH, APPROACHES, AXES, AXIS_LABEL, FUTURE_FROM, GREY_FINE, LEAN_CARE, MAX_LEVEL, PART_LABEL, PHASE_COUNT, PHASE_LEVELS, SIDE_LABEL, SPREAD, TEST_COST, TEST_XP, ZONES, axesOf, copyShare, futureLevels, leanWish, levelsOf, midLevel, money, need, num, partCost,
  partHours, partSlots, phaseOf, queueSize, ruleOn, signShare, trackOf, tunnelShare,
} from '@pitwall/shared';
import type { Approach, Lean, PartKey } from '@pitwall/shared';
import { haptic } from '@/lib/haptics';
import { PART_STILL } from '@/scene/assets';
import { useStage } from '@/scene/stage';
import { Engines } from '@/screens/engines';
import { StagePage } from '@/screens/stage-page';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { Bar, Line, Seg } from '@/ui/bits';
import { JobLine } from '@/ui/job';
import { LiveRun } from '@/ui/run';
import { Paint } from '@/ui/marks';
import { Band } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { useColumn } from '@/ui/layout';
import { Btn, Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { say } from '@/ui/toast';

const HOUR = 3_600_000;
const plus = (n: number) => `+${num(n, n < 10 ? 1 : 0)}`;
const lean17 = { fontFamily: F.lean, fontSize: 17, lineHeight: 20 };

/** The whole life of a part in one picture: its five shapes, how far it is, what this job adds and where the best team stands. */
function Growth({ part, add, best }: { part: PartKey; add: number; best: number }) {
  const tight = useColumn() < 350;
  const v = useView();
  const t = useTheme();
  const { level, xp } = v.me.car[part];
  const phase = phaseOf(level);
  const at = (level - 1 + (level >= MAX_LEVEL ? 1 : xp / need(level))) / MAX_LEVEL;
  const to = Math.min(1, at + add / MAX_LEVEL);
  const own = useSharedValue(0);
  const more = useSharedValue(0);
  useEffect(() => { own.value = withTiming(at, { duration: 420 }); more.value = withTiming(to, { duration: 420 }); }, [at, to, own, more]);
  const a = useAnimatedStyle(() => ({ width: `${own.value * 100}%` }));
  const b = useAnimatedStyle(() => ({ width: `${more.value * 100}%` }));
  return (
    <View accessible accessibilityLabel={`${level}. seviye, ${MAX_LEVEL} üzerinden. Ligin en iyisi ${best}. seviyede`}>
      <View style={{ flexDirection: 'row' }}>
        {Array.from({ length: PHASE_COUNT }, (_, i) => {
          const now = i === phase - 1;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', paddingTop: 6, paddingBottom: 3 }}>
              {now && <Paint color={t.ink} full />}
              <Image source={PART_STILL[`${part}_${i + 1}`]} resizeMode="contain" style={{ width: '88%', height: 38, opacity: i < phase ? 1 : 0.85, ...(i < phase ? {} : { tintColor: '#C9CAC5' }) }} />
              <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} c={now ? t.ink : C.ink2} maxFontSizeMultiplier={1.1} style={{ fontFamily: now ? F.say : F.lean, fontSize: 15, lineHeight: 18 }}>{now ? 'şimdi' : `${i * PHASE_LEVELS + 1}.${tight ? '' : ' seviye'}`}</T>
            </View>
          );
        })}
      </View>
      <View style={{ height: 16, backgroundColor: '#E4E4DE', marginTop: 4 }}>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: C.good, opacity: 0.45 }, b]} />
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: t.ink }, a]} />
        {Array.from({ length: PHASE_COUNT - 1 }, (_, i) => <View key={i} style={{ position: 'absolute', left: `${((i + 1) / PHASE_COUNT) * 100}%`, top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: '#FFFFFF' }} />)}
        <View style={{ position: 'absolute', left: `${(best / MAX_LEVEL) * 100}%`, top: -3, bottom: -3, width: 3, marginLeft: -3, backgroundColor: C.ink }} />
      </View>
      <View style={{ height: 19 }}><T c={C.ink2} numberOfLines={1} style={{ ...lean17, fontSize: 15, lineHeight: 19, position: 'absolute', ...(best > MAX_LEVEL / 2 ? { right: `${(1 - best / MAX_LEVEL) * 100}%`, paddingRight: 0 } : { left: `${(best / MAX_LEVEL) * 100}%` }) }}>{best <= level ? 'ligin en iyisi sensin' : `en iyi takım ${best}`}</T></View>
    </View>
  );
}

/** One way to do the job: how long, how much, what it costs. Four of them side by side. */
function Way({ a, part, on, pick, mean }: { a: Approach; part: PartKey; on: boolean; pick: () => void; mean: number }) {
  const v = useView();
  const t = useTheme();
  const x = APPROACH[a];
  const p = v.me.car[part];
  const [lo, hi] = [levelsOf(p, mean * x.lo), levelsOf(p, mean * x.hi)];
  const time = span(partHours(p.level, a, v.me.facilities.factory) * HOUR);
  const gain = a === 'bold' ? `${num(lo, 1)}–${num(hi, 1)}` : plus((lo + hi) / 2);
  const cost = money(partCost(p.level, a));
  const line = (text: string, style: object, c?: string) => <T center numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.05} c={c ?? (on ? t.on : C.ink)} style={style}>{text}</T>;
  return (
    <View style={{ flex: 1 }}>
      <Tap accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${x.label}, ${time}, ${gain} seviye, ${cost}. ${x.text}`} onPress={pick} style={{ height: 98, borderRadius: 6, borderWidth: 1.5, borderColor: on ? t.main : '#C9CAC5', backgroundColor: on ? t.main : C.card, paddingHorizontal: 4, paddingVertical: 7, justifyContent: 'space-between' }}>
        {line(x.label, { fontFamily: F.say, fontSize: 18, lineHeight: 21 })}
        {line(gain, { fontFamily: F.say, fontSize: 21, lineHeight: 24 }, on ? t.on : C.good)}
        {line(time, { fontFamily: F.big, fontSize: 16, lineHeight: 18 })}
        {line(cost, { fontFamily: F.lean, fontSize: 16, lineHeight: 18 }, on ? t.on : C.ink2)}
      </Tap>
    </View>
  );
}

/** What the choice means, in one line. */
const tell = (a: Approach): string => (a === 'bold' ? 'Çabuk biter ama sonucu belli olmaz.' : a === 'safe' ? 'En çok geliştiren yol. Gece bırakmak için iyi.' : a === 'grey' ? `Kuralı zorlar: %17 ihtimalle puan silinir, ${money(GREY_FINE)} ceza.` : 'Sonucu belli, süresi orta.');

function Develop({ part, way, setWay, lean, onLean, wish, mean, free }: { part: PartKey; way: Approach; setWay: (a: Approach) => void; lean: Lean; onLean: (l: Lean) => void; wish: Lean; mean: number; free: number }) {
  const v = useView();
  const act = useLeague((s) => s.act);
  const [why, setWhy] = useState(false);
  const { me } = v;
  const { level, trust } = me.car[part];
  const x = APPROACH[way];
  const running = me.jobs.find((j) => j.part === part && j.kind === 'part');
  const open = !running && level < MAX_LEVEL && v.phase === 'racing';
  const best = v.best.parts[part];
  const [a, b] = SIDE_LABEL[part];
  const add = running ? levelsOf(me.car[part], mean * ((APPROACH[running.approach!].lo + APPROACH[running.approach!].hi) / 2)) : open ? levelsOf(me.car[part], mean * ((x.lo + x.hi) / 2)) : 0;
  return (
    <View style={{ backgroundColor: C.card }}>
      <View style={{ paddingHorizontal: S.edge, paddingTop: 5, paddingBottom: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 1 }}>
          <T style={{ fontFamily: F.say, fontSize: 25, lineHeight: 30 }}>{level}. seviye</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <T c={trust < 60 ? C.bad : C.ink2} style={{ fontFamily: trust < 60 ? F.big : F.lean, fontSize: 17 }}>{trust < 60 ? 'arıza riski yüksek' : free > 0 ? `${free} mekanik boşta` : 'mekanikler çalışıyor'}</T>
            <Tap accessibilityLabel="Kazanç neye bağlı?" onPress={() => setWhy(true)} hitSlop={8} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}><CircleHelp size={22} color={C.ink2} /></Tap>
          </View>
        </View>
        <Growth part={part} add={add} best={best} />
      </View>
      {running ? (
        <View style={{ paddingHorizontal: S.edge, paddingBottom: 14, borderTopWidth: 1, borderTopColor: C.line }}><JobLine job={running} note="Bir mekanik çalışıyor" /></View>
      ) : open ? (
        <>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6, paddingHorizontal: S.edge, paddingTop: 3, paddingBottom: 10 }}>{APPROACHES.map((k) => <Way key={k} a={k} part={part} on={way === k} pick={() => setWay(k)} mean={mean} />)}</View>
          <View style={{ paddingHorizontal: S.edge, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: C.line, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T style={{ fontFamily: F.say, fontSize: 20, lineHeight: 24 }}>Neye güç versin?</T><T c={C.ink2} style={lean17}>sıradaki pistler: {wish ? SIDE_LABEL[part][wish > 0 ? 1 : 0].toLocaleLowerCase('tr') : 'fark etmez'}</T></View>
            <Seg items={[{ key: '-1', label: a }, { key: '0', label: 'İkisine de' }, { key: '1', label: b }]} value={String(lean)} onChange={(k) => onLean(Number(k) as Lean)} />
          </View>
        </>
      ) : null}
      {me.queue.length > 0 && (
        <View style={{ paddingHorizontal: S.edge, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>
          <T c={C.ink2} style={lean17}>Sırada</T>
          {me.queue.map((q, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
              <T style={{ fontFamily: F.big, fontSize: 19 }}>{PART_LABEL[q.part]}, {APPROACH[q.approach].label.toLocaleLowerCase('tr')}</T>
              <Tap accessibilityLabel={`${PART_LABEL[q.part]} sıradan çıkar`} onPress={() => void act({ do: 'unqueue', index: i })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={20} color={C.ink2} /></Tap>
            </View>
          ))}
        </View>
      )}
      <WhySheet part={part} open={why} onClose={() => setWhy(false)} trust={trust} mean={mean} />
    </View>
  );
}

/** Where the gain comes from, for whoever asks. */
function WhySheet({ part, open, onClose, trust, mean }: { part: PartKey; open: boolean; onClose: () => void; trust: number; mean: number }) {
  const v = useView();
  const { me } = v;
  const { designer } = me.staff;
  const place = v.round < 3 ? me.expected : v.table.indexOf(me.key) + 1;
  const behind = Math.max(0, v.best.parts[part] - me.car[part].level);
  const spread = ruleOn({ rule: v.rule, now: v.round - 1 }, 'catchUp') ? SPREAD.catchUp : ruleOn({ rule: v.rule, now: v.round - 1 }, 'equal') ? SPREAD.equal : 1;
  const share = 1 + (tunnelShare(place) - 1) * spread;
  const sign = signShare(designer?.id, part);
  const per = (n: number) => `${n >= 0 ? '+' : '−'}%${Math.round(Math.abs(n) * 100)}`;
  return (
    <Sheet open={open} onClose={onClose} title={PART_LABEL[part]} note={`Normal iş: ${plus(levelsOf(me.car[part], mean))} seviye`}>
      <View>
        <Line label={`${place}. sıradasın`} note="Alttaki takımlara daha çok rüzgâr tüneli saati verilir" value={per(share - 1)} tone={share >= 1 ? 'good' : 'bad'} />
        <Line label={behind ? `En iyi takım ${behind} seviye önde` : 'En iyi parça sende'} note={behind ? 'Rakibin çözümüne bakarak hızlanırsın' : undefined} value={per(copyShare(behind) - 1)} tone={behind ? 'good' : undefined} />
        <Line label={`Rüzgâr tüneli, ${me.facilities.tunnel}. seviye`} value={per(me.facilities.tunnel * 0.06)} />
        <Line label={designer ? `Tasarım şefi ${designer.name}` : 'Tasarım şefin yok'} value={per((designer?.skill ?? 0) * 0.0026)} />
        {sign !== 1 && <Line label={sign > 1 ? `${designer!.name.split(' ')[0]} bu parçada çok iyi` : `${designer!.name.split(' ')[0]} bu parçada zayıf`} value={per(sign - 1)} tone={sign > 1 ? 'good' : 'bad'} />}
        {me.spyBonus[part] ? <Line label="Casusun getirdiği bilgi" value={`+${me.spyBonus[part]}`} tone="good" /> : null}
        <Line label="Parçanın güvenilirliği" note="Yeni parça bozulabilir. Antrenmanda ve yarışta artar" value={`${trust}/100`} tone={trust < 60 ? 'bad' : undefined} />
        <Line label="Riskli iş" note={`Üç yarış boyunca yakalanabilirsin: puan silinir, ${money(GREY_FINE)} ceza`} value="%17" last />
      </View>
    </Sheet>
  );
}

/** A row that leads somewhere or does one thing: what it is, one line about it, the price. */
function Row({ title, text, note, onPress, disabled }: { title: string; text?: string; note?: string; onPress?: () => void; disabled?: boolean }) {
  return (
    <Tap disabled={disabled} accessibilityLabel={`${title}${text ? `. ${text}` : ''}`} onPress={onPress} style={{ minHeight: 62, paddingHorizontal: S.edge, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, opacity: disabled ? 0.55 : 1 }}>
      <View style={{ flex: 1, paddingVertical: 8 }}><T style={{ fontFamily: F.say, fontSize: 19.5, lineHeight: 23 }}>{title}</T>{text ? <T c={C.ink2} style={{ ...lean17, fontSize: 16.5 }}>{text}</T> : null}</View>
      {note ? <T tab style={{ fontFamily: F.big, fontSize: 18 }}>{note}</T> : null}
      {!disabled && <Go color={C.ink2} size={18} />}
    </Tap>
  );
}

function Whole({ part }: { part: PartKey }) {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const { me } = v;
  const track = trackOf(v.rounds[v.round - 1].track);
  const mine = axesOf(me.car);
  const testing = me.jobs.find((j) => j.kind === 'test');
  const next = me.jobs.find((j) => j.kind === 'future');
  const full = partSlots(me.facilities.factory) <= me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length;
  const cost = partCost(midLevel(me), 'safe');
  const gain = v.yields.future * ((APPROACH.safe.lo + APPROACH.safe.hi) / 2);
  const early = v.round < FUTURE_FROM;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ backgroundColor: C.card, paddingHorizontal: S.edge, paddingTop: 14, paddingBottom: 16, gap: 13 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><T style={{ fontFamily: F.say, fontSize: 22, lineHeight: 26 }}>Arabanın gücü</T><T c={C.ink2} style={lean17}>çizgi: en iyi takım</T></View>
        {AXES.map((a) => {
          const ask = (a === 'corner' || a === 'straight' || a === 'traction') && track.demand[a] > 0.4;
          return (
            <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <T style={{ width: 98, fontFamily: ask ? F.say : F.big, fontSize: 18, lineHeight: 21 }} c={ask ? t.ink : C.ink}>{AXIS_LABEL[a]}</T>
              <View style={{ flex: 1 }}><Bar value={mine[a]} best={v.best.axes[a]} height={14} color={t.ink} /></View>
              <T tab right style={{ width: 28, fontFamily: F.say, fontSize: 19 }}>{Math.round(mine[a])}</T>
            </View>
          );
        })}
        <T c={C.ink2} style={lean17}>{track.country} en çok {AXIS_LABEL[(['corner', 'straight', 'traction'] as const).slice().sort((x, y) => track.demand[y] - track.demand[x])[0]].toLocaleLowerCase('tr')} istiyor.</T>
      </View>
      {testing ? <Band tone="asphalt" title="Gizli test" right={PART_LABEL[testing.part!]}><LiveRun dark job={testing} track={track.key} title="Araban pistte" /></Band> : null}
      <View>
        {!testing && v.phase === 'racing' && <Row title={`Gizli test, ${me.tests} hak`} text={`Ayar tamamlanır, ${PART_LABEL[part].toLocaleLowerCase('tr')} ${plus(levelsOf(me.car[part], TEST_XP))} seviye`} note={money(TEST_COST)} disabled={busy || me.tests <= 0 || v.step !== 0 || me.money < TEST_COST} onPress={() => void act({ do: 'test', part }).then((ok) => ok && say('Araba piste çıktı.', 'good'))} />}
        {v.phase === 'racing' && <Row title="Gelecek sezonun arabası" text={next ? `Çalışılıyor, ${span(next.endsAt - v.now)} kaldı` : early ? `${FUTURE_FROM}. yarıştan sonra başlar` : `Şimdiden çalış, sezona ${plus(futureLevels(me.future + gain) - futureLevels(me.future))} seviye önde başla`} note={next ? undefined : early ? undefined : money(cost)} disabled={busy || early || full || !!next || me.money < cost} onPress={() => void act({ do: 'future', approach: 'safe' }).then((ok) => ok && say('Gelecek sezon için çalışma başladı.', 'good'))} />}
        <Row title="Boya" text="Arabanın renkleri ve deseni" onPress={() => router.push('/boya')} />
        <Row title="Reklam" text={`${Object.keys(me.sponsors).length}/${ZONES.length} yer dolu`} onPress={() => router.push('/sponsor')} />
      </View>
    </View>
  );
}

type Page = 'dev' | 'engine' | 'car';

export default function CarScreen() {
  const v = useView();
  const { sayfa } = useLocalSearchParams<{ sayfa?: string }>();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const part: PartKey = useStage((s) => s.focus) ?? 'floor';
  const [page, setPage] = useState<Page>(sayfa === 'motor' ? 'engine' : 'dev');
  const [asked, setAsked] = useState(sayfa);
  if (sayfa !== asked) { setAsked(sayfa); if (sayfa === 'motor') setPage('engine'); }
  const [picked, setWay] = useState<Approach>();
  const [leans, setLeans] = useState<Partial<Record<PartKey, Lean>>>({});
  const { me } = v;
  const { level } = me.car[part];
  // Until the player chooses: the long job, which keeps a bench busy for somebody who looks in once a day.
  // With not enough money for it, normal, so that the button is not dead from the start.
  const way: Approach = picked ?? (me.money >= partCost(level, 'safe') ? 'safe' : 'normal');
  // Until the player chooses, the job follows what the next circuits ask for.
  const ask = leanWish(part, v.rounds.slice(v.round - 1, v.round + 4).map((r) => trackOf(r.track)));
  const wish: Lean = ask > LEAN_CARE ? 1 : ask < -LEAN_CARE ? -1 : 0;
  const lean: Lean = leans[part] ?? wish;
  const slots = partSlots(me.facilities.factory);
  const free = slots - me.jobs.filter((j) => j.kind === 'part' || j.kind === 'future').length;
  const full = free <= 0;
  const canQueue = me.queue.length < queueSize(me.facilities.factory);
  const mean = v.yields[part] + (me.spyBonus[part] ?? 0);
  const cost = partCost(level, way);
  const time = span(partHours(level, way, me.facilities.factory) * HOUR);
  const open = page === 'dev' && !me.jobs.some((j) => j.part === part && j.kind === 'part') && level < MAX_LEVEL && v.phase === 'racing';
  const start = async (queue: boolean) => {
    if (await act(queue ? { do: 'queue', part, approach: way, lean } : { do: 'part', part, approach: way, lean })) {
      haptic.heavy();
      say(queue ? `${PART_LABEL[part]} sıraya eklendi.` : `${PART_LABEL[part]} üzerinde çalışılıyor.`, 'good');
    }
  };
  const worn = me.engines.some((h, i) => h < 35 && me.spares[i] > 0);
  return (
    <StagePage tab="arac" foot={open ? (
      <View style={{ paddingHorizontal: S.edge, paddingTop: 8, paddingBottom: 10, gap: 4 }}>
        <T c={me.money < cost || way === 'grey' ? C.bad : C.ink2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={lean17}>{me.money < cost ? `${money(cost - me.money)} eksik` : full && !canQueue ? 'Sırada yer yok.' : tell(way)}</T>
        {full ? <Btn label="Sıraya ekle" note={canQueue ? `${time}, ${money(cost)}` : ' '} disabled={!canQueue || busy} onPress={() => void start(true)} /> : <Btn label="Geliştir" note={`${time}, ${money(cost)}`} disabled={busy || me.money < cost} onPress={() => void start(false)} />}
      </View>
    ) : null}>
      <View style={{ paddingHorizontal: S.edge, paddingTop: 10, paddingBottom: 4, backgroundColor: C.card }}><Seg items={[{ key: 'dev', label: 'Geliştir' }, { key: 'engine', label: worn ? 'Motor •' : 'Motor' }, { key: 'car', label: 'Araba' }]} value={page} onChange={(k) => setPage(k as Page)} /></View>
      {page === 'dev' ? <Develop part={part} way={way} setWay={setWay} lean={lean} onLean={(l) => setLeans((q) => ({ ...q, [part]: l }))} wish={wish} mean={mean} free={free} /> : page === 'engine' ? <Engines /> : <Whole part={part} />}
    </StagePage>
  );
}
