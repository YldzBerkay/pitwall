/** Finished work, opened one by one like parcels. */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { AXIS_LABEL, FACILITY_LABEL, FACILITY_TEXT, PART_LABEL, SKILL_LABEL, axesOf, ek, futureLevels, lookOf, money, num, phaseOf, stopTime, teamInfo } from '@pitwall/shared';
import type { AxisKey, JobResult, Look } from '@pitwall/shared';
import { haptic } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { Face } from '@/scene/portrait';
import { useStage } from '@/scene/stage';
import { useLeague, useView } from '@/store/league';
import { C, useTheme } from '@/theme';
import { Bar } from '@/ui/bits';
import { Sheet } from '@/ui/sheet';
import { Btn } from '@/ui/tap';
import { Reveal } from './reveal';
import { T } from '@/ui/text';

export function parcelTitle(r: JobResult): string {
  if (r.kind === 'part') return `${PART_LABEL[r.part!]} hazır`;
  if (r.kind === 'future') return 'Yeni çizimler hazır';
  if (r.kind === 'train') return `${ek(r.name!.split(' ')[0], 'in')} antrenmanı bitti`;
  if (r.kind === 'crew') return 'Pit ekibi hazır';
  if (r.kind === 'build') return `${FACILITY_LABEL[r.facility!]} büyüdü`;
  if (r.kind === 'spy') return 'Adamımız döndü';
  if (r.kind === 'test') return 'Gizli test bitti';
  if (r.kind === 'practice') return `${r.session! + 1}. antrenman bitti`;
  if (r.kind === 'engine') return `${r.car! + 1}. araçta yeni motor`;
  if (r.kind === 'paint') return 'Boya kurudu';
  if (r.kind === 'sale') return `${r.name} satıldı`;
  if (r.kind === 'retire') return `${r.name} kaskını astı`;
  return `${r.car! + 1}. araç onarıldı`;
}

const LEARNT = { setup: 'Ayar bilgisi', long: 'Lastik bilgisi', parts: 'Parça sağlamlığı' } as const;
/** What the laps taught, as a bar that grows from where it stood. */
function Learnt({ r }: { r: JobResult }) {
  return (
    <View style={{ gap: 9 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><T v="h2">{LEARNT[r.program!]}</T><T v="hero">%{r.to}</T></View>
      <Bar value={r.to!} best={r.from} height={14} />
      <T c={C.ink2}>{r.to! > r.from! ? `Önce %${r.from} idi.` : 'Zaten tamdı.'}</T>
    </View>
  );
}
/** The three colours of a car, as they lie on it. */
export const PaintChips = ({ look, height = 46 }: { look: Look; height?: number }) => <View style={{ flexDirection: 'row', height, borderRadius: 6, overflow: 'hidden' }}><View style={{ flex: 5, backgroundColor: look.primary }} /><View style={{ flex: 3, backgroundColor: look.secondary }} /><View style={{ flex: 1, backgroundColor: look.accent }} /></View>;

function Inside({ r }: { r: JobResult }) {
  const v = useView();
  const t = useTheme();
  if (r.kind === 'future') return <View style={{ gap: 10 }}><T v="hero" c={t.ink}>+{r.gain}</T><T c={C.ink2}>Gelecek sezona toplam {r.to} puan biriktin: yeni araç {num(futureLevels(r.to!), 1)} seviye yukarıdan başlar.</T></View>;
  if (r.kind === 'train') {
    const d = v.me.drivers.find((x) => x.id === r.driverId);
    return (
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        {d && <Face id={d.face} team={v.me.key} size={92} />}
        <View style={{ flex: 1, gap: 6 }}>
          <T v="h2">{SKILL_LABEL[r.skill!]} {r.to! > r.from! ? `${r.from} yerine ${r.to}` : r.to}</T>
          <T c={C.ink2}>{r.to! > r.from! ? 'Çalışmanın karşılığı geldi.' : `${num(r.gain!, 2)} puan birikti. Tam puan olunca sayı artar.`}</T>
        </View>
      </View>
    );
  }
  if (r.kind === 'crew') return <View style={{ gap: 6 }}><T v="hero" c={t.ink}>{num(stopTime(r.to!), 2)} sn</T><T c={C.ink2}>Ortalama durak süresi. Çalışmadan önce {num(stopTime(r.from!), 2)} saniyeydi.</T></View>;
  if (r.kind === 'build') return <View style={{ gap: 6 }}><T v="h2">{r.to}. seviye</T><T c={C.ink2}>{FACILITY_TEXT[r.facility!]}</T></View>;
  if (r.kind === 'repair') return <T c={C.ink2}>Durumu {r.from} idi, şimdi 100. Yarına hazır.</T>;
  if (r.kind === 'test') return <View style={{ gap: 6 }}><T v="hero" c={t.ink}>{PART_LABEL[r.part!]} +{r.gain}</T><T c={C.ink2}>{r.to! > r.from! ? `${r.to}. seviyeye çıktı. ` : ''}Ayar tam bulundu, bütün parçalar sağlamlaştı.</T></View>;
  if (r.kind === 'practice') return <Learnt r={r} />;
  if (r.kind === 'engine') return <View style={{ gap: 6 }}><T v="hero" c={t.ink}>%{r.from} → %100</T><T c={C.ink2}>Yeni motor çalıştı, güç tam.</T></View>;
  if (r.kind === 'paint') return <View style={{ gap: 14 }}><PaintChips look={lookOf(v.me.key, v.me.look)} /><T c={C.ink2}>Araban garajda, yeni renkleriyle seni bekliyor.</T></View>;
  if (r.kind === 'sale') return <View style={{ gap: 6 }}><T v="hero" c={C.good}>+{money(r.paid!)}</T><T c={C.ink2}>{r.target ? `Yeni takımı ${teamInfo(r.target).name}.` : 'Başka bir seriden bir takım aldı.'} Koltuğu boşaldı.</T></View>;
  if (r.kind === 'retire') return <View style={{ gap: 6 }}><T c={C.ink2}>Son yarışını geçen sezon sürdü.</T>{r.next ? <T v="h2" c={t.ink}>Koltuğu şimdi {ek(r.next, 'in')}</T> : null}</View>;
  const s = r.spy!;
  const team = teamInfo(s.target).name;
  if (!s.ok) return <T>{team} garajında fark edildi, eli boş döndü. Padokta dedikodu çıkarsa şaşırma.</T>;
  return (
    <View style={{ gap: 14 }}>
      {s.grey ? <T v="strong" c={C.bad}>Bir şey daha gördü: {PART_LABEL[s.grey].toLocaleLowerCase('tr')} parçası kuralın kenarında. İtiraz edersen tutar.</T> : null}
      <T>{team} garajına girdi. Üç yarış boyunca bütün sayıları sende açık. Bir sonraki {PART_LABEL[s.part!].toLocaleLowerCase('tr')} işine <T v="strong" c={C.good}>+{s.bonus} puan</T> katacak çizimlerle döndü.</T>
      {(['corner', 'straight', 'traction', 'tyre', 'reliability'] as AxisKey[]).map((a) => (
        <View key={a} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small">{AXIS_LABEL[a]}</T><T v="cell">{Math.round(s.axes![a])}</T></View>
          <Bar value={s.axes![a]} best={axesOf(v.me.car)[a]} color={teamInfo(s.target).primary} />
        </View>
      ))}
      <T v="small" c={C.ink2}>Siyah çizgi senin araban.</T>
    </View>
  );
}

/** One line for each, for whoever does not want to unwrap them all. */
function brief(r: JobResult): string {
  if (r.kind === 'part') return `+${r.gain}${r.to! > r.from! ? `, ${r.to}. seviye` : ''}${r.gain! >= r.expected! * 1.08 ? ', beklenenden iyi' : r.gain! < r.expected! * 0.9 ? ', beklenenin altında' : ''}`;
  if (r.kind === 'future') return `+${r.gain}`;
  if (r.kind === 'train') return `${SKILL_LABEL[r.skill!]} ${r.to! > r.from! ? `${r.from} yerine ${r.to}` : `${r.to}, ${num(r.gain!, 2)} birikti`}`;
  if (r.kind === 'crew') return `durak ${num(stopTime(r.to!), 2)} sn`;
  if (r.kind === 'build') return `${r.to}. seviye`;
  if (r.kind === 'repair') return `${r.from} yerine 100`;
  if (r.kind === 'test') return `${PART_LABEL[r.part!]} +${r.gain}, ayar tam`;
  if (r.kind === 'practice') return `${LEARNT[r.program!]} %${r.to}`;
  if (r.kind === 'engine') return `%${r.from} yerine %100`;
  if (r.kind === 'paint') return 'araban yeni renklerinde';
  if (r.kind === 'sale') return `+${money(r.paid!)}`;
  if (r.kind === 'retire') return r.next ? `yerine ${r.next}` : 'kadrodan ayrıldı';
  return r.spy!.ok ? 'bütün sayılar açık' : 'eli boş döndü';
}

export function Parcels({ open, onClose }: { open: boolean; onClose: () => void }) {
  const v = useView();
  // The list is frozen when the sheet opens; what is seen leaves the league only at the end.
  const [list, setList] = useState<JobResult[]>([]);
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (!open) return;
    setAll(false);
    setList(v.me.results.filter((r) => !r.seen).sort((a, b) => a.at - b.at));
    setI(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only at the moment of opening
  }, [open]);
  const r = list[i];
  useEffect(() => {
    if (!open || !r || r.kind === 'part') return;
    haptic.success();
    sfx.play(r.kind === 'sale' ? 'para' : r.kind === 'paint' ? 'boya' : r.kind === 'engine' ? 'motor' : 'bitti');
  }, [open, r]);
  const done = () => {
    const ids = list.map((x) => x.id);
    if (ids.length) void useLeague.getState().act({ do: 'seen', ids });
    const part = list.filter((x) => x.kind === 'part').pop();
    onClose();
    if (part) useStage.getState().fitPart(part.part!, phaseOf(part.to!));
  };
  if (!r) return null;
  const last = i === list.length - 1;
  if (all) return (
    <Sheet open={open} onClose={done} title={`${list.length - i} iş bitti`} foot={<Btn label={list.some((x) => x.kind === 'part') ? 'Araca tak' : 'Tamam'} onPress={done} />}>
      {list.slice(i).map((x, n) => <Animated.View key={x.id} entering={FadeInUp.delay(70 * n).duration(200)} style={{ paddingVertical: 11, borderTopWidth: n ? 1 : 0, borderTopColor: C.line }}><T v="h3">{parcelTitle(x)}</T><T c={C.ink2}>{brief(x)}</T></Animated.View>)}
    </Sheet>
  );
  if (r.kind === 'part' && open) return <Reveal key={r.id} r={r} step={i + 1} of={list.length} last={last} onNext={() => (last ? done() : setI(i + 1))} onAll={list.length - i > 1 ? () => setAll(true) : undefined} />;
  return (
    <Sheet open={open} onClose={done} title={parcelTitle(r)} note={list.length > 1 ? `${i + 1} / ${list.length}` : undefined} foot={<><Btn label={last ? (r.kind === 'part' ? 'Araca tak' : 'Tamam') : 'Sıradakini aç'} onPress={() => (last ? done() : setI(i + 1))} />{list.length - i > 2 && <Btn label="Hepsini aç" kind="quiet" size="s" onPress={() => setAll(true)} />}</>}>
      <Animated.View key={r.id} entering={FadeInUp.duration(220)}><Inside r={r} /></Animated.View>
    </Sheet>
  );
}
