/** The race plan of one car: three ideas from the engineer, or a plan of one's own. */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { X } from 'lucide-react-native';
import { COMPOUND_LABEL, axesOf, num, threeIdeas } from '@pitwall/shared';
import type { Car, Compound, Driver, DriverPlan, Stint, Track } from '@pitwall/shared';
import { C, S, useTheme } from '@/theme';
import { Seg, Tyre, TyreStrip } from '@/ui/bits';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';

/** The same idea, even when practice has moved a stop by a lap or two since. */
const same = (a: Stint[], b: Stint[]) => a.length === b.length && a.every((s, i) => s.compound === b[i].compound && Math.abs(s.laps - b[i].laps) <= 3);
const DRY: Compound[] = ['soft', 'medium', 'hard'];

function Idea({ on, title, note, stints, onPress, disabled, text }: { on: boolean; title: string; note: string; stints?: Stint[]; onPress: () => void; disabled?: boolean; text?: string }) {
  const t = useTheme();
  return (
    <Tap disabled={disabled} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${title}, ${note}. ${text ?? ''}`} onPress={onPress} style={{ paddingHorizontal: S.edge, paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.line, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        <Svg width={22} height={22}><Circle cx={11} cy={11} r={on ? 8 : 9.5} fill="none" stroke={on ? t.ink : '#8A8C91'} strokeWidth={on ? 6 : 2} /></Svg>
        <T v="h3" style={{ flex: 1 }} numberOfLines={1}>{title}</T><T v="small" c={C.ink2} tab style={{ fontSize: 14 }}>{note}</T>
      </View>
      {stints && <TyreStrip stints={stints} height={30} />}
      {on && text ? <T v="small" c={C.ink2} style={{ fontSize: 14 }}>{text}</T> : null}
    </Tap>
  );
}

export function Strategy({ driver, car, track, tyreKnow, plan, onChange, locked }: { driver: Driver; car: Car; track: Track; tyreKnow: number; plan: DriverPlan; onChange: (p: DriverPlan) => void; locked?: boolean }) {
  const ideas = useMemo(() => threeIdeas(track, axesOf(car), driver, tyreKnow), [track, car, driver, tyreKnow]);
  const [own, setOwn] = useState(false);
  const chosen = ideas.findIndex((x) => same(x.stints, plan.stints));
  return (
    <View>
      {ideas.map((x, i) => <Idea key={i} on={i === chosen} title={x.label} note={`${x.stints.length - 1} duruş${x.loss >= 0.5 ? `, +${num(x.loss, 0)} sn` : ''}`} stints={x.stints} text={x.why} disabled={locked} onPress={() => onChange({ ...plan, stints: x.stints })} />)}
      <Idea on={chosen < 0} title={chosen < 0 ? 'Senin planın' : 'Kendin kur'} note={chosen < 0 ? 'değiştir' : ''} stints={chosen < 0 ? plan.stints : undefined} disabled={locked} onPress={() => setOwn(true)} />
      <View style={{ paddingHorizontal: S.edge, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line, gap: 9 }}>
        <T v="h3">Tempo</T>
        <Seg items={[{ key: 'save', label: 'Koru' }, { key: 'normal', label: 'Dengeli' }, { key: 'push', label: 'Saldır' }]} value={plan.pace} onChange={(pace) => !locked && onChange({ ...plan, pace })} />
        <T v="small" c={C.ink2} style={{ fontSize: 14 }}>{plan.pace === 'push' ? 'Turda çeyrek saniye kazanır. Lastik çabuk biter, hata ve kaza artar.' : plan.pace === 'save' ? 'Yavaş ama lastik uzun yaşar, arıza ihtimali düşer.' : 'Lastik ile hız arasında denge.'}</T>
      </View>
      <Own open={own} onClose={() => setOwn(false)} plan={plan} track={track} onSave={(p) => { onChange(p); setOwn(false); }} />
    </View>
  );
}

const Sign = ({ plus, onPress, label }: { plus?: boolean; onPress: () => void; label: string }) => (
  <Tap accessibilityLabel={label} onPress={onPress} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><Svg width={20} height={20} viewBox="0 0 24 24"><Path d={plus ? 'M12 4v16M4 12h16' : 'M4 12h16'} stroke={C.ink} strokeWidth={3} /></Svg></Tap>
);

function Own({ open, onClose, plan, track, onSave }: { open: boolean; onClose: () => void; plan: DriverPlan; track: Track; onSave: (p: DriverPlan) => void }) {
  const [list, setList] = useState<Stint[]>(plan.stints);
  const [scPit, setSc] = useState(plan.scPit);
  const [rain, setRain] = useState(plan.rain);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) {
      setList(plan.stints);
      setSc(plan.scPit);
      setRain(plan.rain);
    }
  }
  /** Laps move between neighbours, so the race always stays whole. */
  const shift = (i: number, by: number) => {
    const j = i === list.length - 1 ? i - 1 : i + 1;
    if (j < 0) return;
    const next = list.map((s) => ({ ...s }));
    if (next[i].laps + by < 3 || next[j].laps - by < 3) return;
    next[i].laps += by;
    next[j].laps -= by;
    setList(next);
  };
  const add = () => {
    const i = list.reduce((m, s, k) => (s.laps > list[m].laps ? k : m), 0);
    const half = Math.floor(list[i].laps / 2);
    setList([...list.slice(0, i), { ...list[i], laps: list[i].laps - half }, { compound: 'medium', laps: half }, ...list.slice(i + 1)]);
  };
  const drop = (i: number) => {
    const j = i === 0 ? 1 : i - 1;
    setList(list.map((s, k) => (k === j ? { ...s, laps: s.laps + list[i].laps } : s)).filter((_, k) => k !== i));
  };
  const kinds = new Set(list.map((s) => s.compound)).size;
  return (
    <Sheet open={open} onClose={onClose} title="Kendi planın" note={`${track.laps} tur. Kuru yarışta iki ayrı hamur zorunlu.`} foot={<Btn label="Bu planı kullan" disabled={kinds < 2} onPress={() => onSave({ ...plan, stints: list, scPit, rain })} />}>
      <TyreStrip stints={list} height={34} />
      <View style={{ marginTop: 14 }}>
        {list.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 58, borderTopWidth: 1, borderTopColor: C.line }}>
            {DRY.map((c) => <Tap key={c} accessibilityRole="radio" accessibilityState={{ checked: s.compound === c }} accessibilityLabel={`${i + 1}. bölüm ${COMPOUND_LABEL[c]}`} onPress={() => setList(list.map((x, k) => (k === i ? { ...x, compound: c } : x)))} style={{ width: 46, height: 50, alignItems: 'center', justifyContent: 'center' }}><Tyre c={c} size={36} dim={s.compound !== c} /></Tap>)}
            <View style={{ flex: 1 }} />
            <Sign label="Bir tur azalt" onPress={() => shift(i, -1)} /><T v="num" center style={{ width: 42 }}>{s.laps}</T><Sign plus label="Bir tur artır" onPress={() => shift(i, 1)} />
            {list.length > 2 ? <Tap accessibilityLabel={`${i + 1}. bölümü çıkar`} onPress={() => drop(i)} style={{ width: 36, height: 46, alignItems: 'center', justifyContent: 'center' }}><X size={19} color={C.ink2} /></Tap> : null}
          </View>
        ))}
      </View>
      {list.length < 4 && <Btn label="Bir duruş ekle" kind="quiet" size="s" onPress={add} style={{ marginTop: 8 }} />}
      {kinds < 2 && <T v="strong" c={C.bad} style={{ marginTop: 10 }}>İki ayrı hamur seçmelisin.</T>}
      <T v="h3" style={{ marginTop: 22, marginBottom: 9 }}>Güvenlik aracı çıkarsa</T>
      <Seg items={[{ key: 'y', label: 'Fırsatı kullan' }, { key: 'n', label: 'Plana sadık kal' }]} value={scPit ? 'y' : 'n'} onChange={(k) => setSc(k === 'y')} />
      <T v="h3" style={{ marginTop: 18, marginBottom: 9 }}>Yağmur başlarsa</T>
      <Seg items={[{ key: 'early', label: 'Hemen gir' }, { key: 'normal', label: 'Selin seçsin' }, { key: 'late', label: 'Bekle' }]} value={rain} onChange={setRain} />
    </Sheet>
  );
}
