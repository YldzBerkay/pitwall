/** A driver, in full: who, how good at what, how tired, and what can be done. */
import { useState } from 'react';
import { View } from 'react-native';
import { DECLINE_FROM, SKILLS, SKILL_LABEL, STYLE, TRAIN_ENERGY, TRAIN_HOURS, driverValue, money, num, overall, qualiPace, quickPrice, racePace, saleChance, styleOf, trainCost, trainGain, winterCost, yearOf } from '@pitwall/shared';
import type { Driver, SkillKey } from '@pitwall/shared';
import { Face, Person } from '@/scene/portrait';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { blend } from '@/theme/color';
import { Bar, Line } from '@/ui/bits';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';

export const mood = (form: number): string => (form >= 70 ? 'Uçuyor' : form >= 57 ? 'Formda' : form >= 43 ? 'Normal' : form >= 30 ? 'Düşüşte' : 'Dipte');

/** Speed is two things: one lap, and a whole race. The rest are the skills as they are. */
export const powers = (d: Driver): { key: string; label: string; value: number }[] => [
  { key: 'quali', label: 'Sıralama hızı', value: Math.min(99, qualiPace(d)) },
  { key: 'race', label: 'Yarış hızı', value: Math.min(99, Math.round(racePace(d))) },
  ...SKILLS.filter((k) => k !== 'pace').map((k) => ({ key: k, label: SKILL_LABEL[k], value: d.skills[k] })),
];

/** What kind of driver this is, in a name and a sentence. */
export function Style({ d }: { d: Driver }) {
  const t = useTheme();
  const s = STYLE[styleOf(d)];
  return <View style={{ gap: 1 }}><T c={t.ink} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 25 }}>{s.label}</T><T c={C.ink2}>{s.text}</T></View>;
}

export function Skills({ d, team }: { d: Driver; team?: string }) {
  const t = useTheme();
  void team;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 10 }}>
      {powers(d).map((p) => (
        <View key={p.key} style={{ width: '46%', flexGrow: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small" c={C.ink2}>{p.label}</T><T v="cell">{p.value}</T></View>
          <Bar value={(p.value - 40) * 1.7} height={5} color={t.ink} />
        </View>
      ))}
    </View>
  );
}

/** One race seat. */
export function SeatCard({ d, onOpen }: { d: Driver; onOpen: () => void }) {
  const v = useView();
  const t = useTheme();
  const job = v.me.jobs.find((j) => j.driverId === d.id);
  return (
    <Tap accessibilityLabel={`${d.name}, gücü ${overall(d)}. Aç`} onPress={onOpen} style={{ backgroundColor: C.card, borderRadius: S.r, overflow: 'hidden', flexDirection: 'row', minHeight: 148 }}>
      <View style={{ width: 124, backgroundColor: blend(t.main, '#FFFFFF', 0.58), overflow: 'hidden' }}><Person id={d.face} team={v.me.key} width={150} style={{ position: 'absolute', left: -13, top: 8 }} /></View>
      <View style={{ flex: 1, padding: 14, justifyContent: 'space-between' }}>
        <View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <T v="h2" numberOfLines={2} style={{ flex: 1 }}>{d.name}</T>
            <T style={{ fontFamily: F.wide, fontSize: 30, lineHeight: 32, color: t.ink }}>{overall(d)}</T>
          </View>
          <T v="small" c={C.ink2}>{d.age} yaş, {d.last ? 'son sezonu' : `${d.stats.points} puan`}</T>
        </View>
        {d.injured ? <T v="strong" c={C.bad}>Sakat, {d.injured} yarış yok</T> : (
          <View style={{ gap: 5 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small">{job ? `${SKILL_LABEL[job.skill!]} çalışıyor` : mood(d.form)}</T><T v="small" c={d.energy < 60 ? C.bad : C.ink2} tab>Enerji {Math.round(d.energy)}</T></View>
            <Bar value={d.energy} color={d.energy < 60 ? C.bad : C.good} height={6} />
          </View>
        )}
      </View>
    </Tap>
  );
}

/** What the winter will do to somebody of this age: the year decides. */
function winterOf(d: Driver): [string, string, 'good' | 'bad' | undefined] | null {
  if (d.last) return ['Bırakıyor', 'Sezon sonunda ayrılacak, yerine birini al.', 'bad'];
  if (d.age + 1 < DECLINE_FROM) return null;
  const cost = winterCost(d);
  const year = yearOf(d);
  return [cost < 0.5 ? 'Gücünü korur' : `Gücü −${num(cost, 1)}`, d.stats.races < 3 ? 'Sonuçlara göre değişir.' : year > 0.25 ? 'İyi sezon geçiriyor.' : year < -0.25 ? 'Kötü sezon geçiriyor.' : 'Sonuçlara göre değişir.', cost < 0.5 ? 'good' : cost > 2 ? 'bad' : undefined];
}

export function DriverSheet({ d, onClose }: { d: Driver | null; onClose: () => void }) {
  const v = useView();
  const t = useTheme();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const [mode, setMode] = useState<'look' | 'train' | 'sell'>('look');
  const [skill, setSkill] = useState<SkillKey>('pace');
  const [ratio, setRatio] = useState(1.1);
  if (!d) return null;
  const mine = v.me.drivers.some((x) => x.id === d.id);
  const seat = v.me.seats.indexOf(d.id);
  const value = driverValue(d);
  const winter = winterOf(d);
  const listed = v.market.find((m) => m.person.id === d.id);
  const job = v.me.jobs.find((j) => j.driverId === d.id);
  const training = v.me.jobs.filter((j) => j.kind === 'train').length;
  const close = () => {
    setMode('look');
    onClose();
  };
  const go = async (cmd: Parameters<typeof act>[0], done: string) => {
    if (await act(cmd)) {
      say(done, 'good');
      close();
    }
  };
  const gain = trainGain(d, skill, v.me.facilities.simulator, v.me.staff.coach?.skill ?? 0);
  const price = Math.round(value * ratio * 100) / 100;
  const why = d.injured ? 'Sakatlığı geçince çalışır.' : job ? 'Zaten çalışıyor.' : training >= 2 ? 'Aynı anda iki sürücü çalışabilir.' : d.energy < 30 ? 'Çok yorgun, önce dinlensin.' : '';
  return (
    <Sheet
      open onClose={close} title={mode === 'train' ? 'Ne çalışsın?' : mode === 'sell' ? 'Satışa çıkar' : d.name} note={mode === 'look' ? `${d.age} yaş, ${d.no} numara${d.last ? ', son sezonu' : ''}` : d.name}
      foot={!mine || v.phase !== 'racing' ? undefined : mode === 'train' ? <Btn label={`${SKILL_LABEL[skill]} çalıştır`} note={`${TRAIN_HOURS} sa, ${money(trainCost(d))}`} disabled={busy || v.me.money < trainCost(d)} onPress={() => void go({ do: 'train', driverId: d.id, skill }, `${d.name.split(' ')[0]} çalışmaya başladı.`)} />
        : mode === 'sell' ? <><Btn label="Pazara koy" note={money(price)} disabled={busy} onPress={() => void go({ do: 'list', person: d.id, price }, `${d.name} pazarda.`)} /><Btn label="Hemen sat" note={money(quickPrice(d))} kind="quiet" size="s" disabled={busy} onPress={() => void go({ do: 'quickSale', person: d.id }, `${d.name} gitti, ${money(quickPrice(d))} kasada.`)} /></>
          : (
            <>
              <Btn label="Çalıştır" note={why || undefined} disabled={!!why || busy} onPress={() => setMode('train')} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {seat < 0 && <Btn label="Koltuğa al" kind="quiet" wide={false} style={{ flex: 1 }} disabled={busy || v.step !== 0} onPress={() => { const weak = v.me.drivers.filter((x) => v.me.seats.includes(x.id)).sort((a, b) => overall(a) - overall(b))[0]; void go({ do: 'seat', seat: v.me.seats[0] === weak.id ? 0 : 1, driverId: d.id }, `${d.name} artık yarışıyor.`); }} />}
                {listed ? <Btn label="Pazardan çek" kind="quiet" wide={false} style={{ flex: 1 }} disabled={busy} onPress={() => void go({ do: 'unlist', listing: listed.id }, 'Pazardan çekildi.')} />
                  : <Btn label="Sat" kind="quiet" wide={false} style={{ flex: 1 }} disabled={busy || v.me.drivers.length <= 2} onPress={() => setMode('sell')} />}
              </View>
              {v.me.drivers.length <= 2 && <T v="small" c={C.ink2}>Satmak için önce üçüncü bir sürücü al: en az iki sürücün olmalı.</T>}
            </>
          )}
    >
      {mode === 'look' && (
        <View style={{ gap: 18 }}>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <Face id={d.face} team={mine ? v.me.key : null} size={104} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><T v="hero" c={t.ink}>{overall(d)}</T><T c={C.ink2}>{d.potential > overall(d) ? `${d.potential} olabilir` : 'zirvesinde'}</T></View>
              <T c={C.ink2}>{mood(d.form)}. Değeri {money(value)}.</T>
              <T c={C.ink2}>Yarış başına {money(d.wage)} maaş.</T>
            </View>
          </View>
          <Style d={d} />
          <Skills d={d} />
          <View><Line label="Bu sezon" value={`${d.stats.points} puan`} note={`${d.stats.poles} pole, ${d.stats.wins} galibiyet, ${d.stats.podiums} podyum, ${d.stats.races} yarış`} last={!winter} />{winter ? <Line label="Kışın" value={winter[0]} note={winter[1]} tone={winter[2]} last /> : null}</View>
        </View>
      )}
      {mode === 'train' && (
        <View style={{ gap: 4 }}>
          {SKILLS.map((k, i) => {
            const g = trainGain(d, k, v.me.facilities.simulator, v.me.staff.coach?.skill ?? 0);
            return (
              <Tap key={k} accessibilityRole="radio" accessibilityState={{ checked: skill === k }} accessibilityLabel={`${SKILL_LABEL[k]}, şimdi ${d.skills[k]}, beklenen artış ${num(g, 2)}`} onPress={() => setSkill(k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 12, borderRadius: 10, backgroundColor: skill === k ? C.card : 'transparent', borderWidth: 2, borderColor: skill === k ? t.ink : 'transparent', marginTop: i ? 0 : 2 }}>
                <T v="h3" style={{ flex: 1 }}>{SKILL_LABEL[k]}</T><T v="row">{d.skills[k]}</T><T v="cell" c={C.good} style={{ width: 52, textAlign: 'right' }}>+{num(g, 2)}</T>
              </Tap>
            );
          })}
          <T v="small" c={C.ink2} style={{ marginTop: 8 }}>{TRAIN_ENERGY} enerji harcar. {gain < 0.15 ? 'Bu özelliği sınıra yakın.' : d.age <= 23 ? 'Genç, hızlı gelişir.' : d.age >= 32 ? 'Bu yaşta gelişim yavaş.' : ''} Birikenler tam puana ulaşınca yazılır.</T>
        </View>
      )}
      {mode === 'sell' && (
        <View style={{ gap: 14 }}>
          <T c={C.ink2}>Değeri {money(value)}. Pahalı koyarsan geç satılır.</T>
          {[0.85, 1, 1.1, 1.2, 1.35, 1.5].map((r) => (
            <Tap key={r} accessibilityRole="radio" accessibilityState={{ checked: ratio === r }} accessibilityLabel={`${money(value * r)}, bugün satılma şansı yüzde ${Math.round(saleChance(r, 1) * 100)}`} onPress={() => setRatio(r)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 12, borderRadius: 10, borderWidth: 2, borderColor: ratio === r ? t.ink : C.line, backgroundColor: ratio === r ? C.card : 'transparent' }}>
              <T v="row">{money(value * r)}</T><T v="small" c={C.ink2} tab>bir günde satılma şansı %{Math.round(saleChance(r, 1) * 100)}</T>
            </Tap>
          ))}
        </View>
      )}
    </Sheet>
  );
}
