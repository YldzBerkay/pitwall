/** Finished work, opened one by one like parcels. */
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';
import { APPROACH, AXIS_LABEL, FACILITY_LABEL, FACILITY_TEXT, PART_LABEL, PART_TEXT, PHASES, SIDE_LABEL, SKILL_LABEL, axesOf, ek, futureLevels, num, phaseOf, stopTime, teamInfo } from '@pitwall/shared';
import type { AxisKey, JobResult } from '@pitwall/shared';
import { haptic } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { Face } from '@/scene/portrait';
import { PART_STILL } from '@/scene/assets';
import { useStage } from '@/scene/stage';
import { useLeague, useView } from '@/store/league';
import { C, useTheme } from '@/theme';
import { Bar } from '@/ui/bits';
import { Sheet } from '@/ui/sheet';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';

export function parcelTitle(r: JobResult): string {
  if (r.kind === 'part') return `${PART_LABEL[r.part!]} hazır`;
  if (r.kind === 'future') return 'Yeni çizimler hazır';
  if (r.kind === 'train') return `${ek(r.name!.split(' ')[0], 'in')} antrenmanı bitti`;
  if (r.kind === 'crew') return 'Pit ekibi hazır';
  if (r.kind === 'build') return `${FACILITY_LABEL[r.facility!]} büyüdü`;
  if (r.kind === 'spy') return 'Adamımız döndü';
  return `${r.car! + 1}. araç onarıldı`;
}

function Inside({ r }: { r: JobResult }) {
  const v = useView();
  const t = useTheme();
  if (r.kind === 'part') {
    const ratio = r.gain! / Math.max(1, r.expected!);
    const up = r.to! - r.from!;
    const phase = phaseOf(r.to!);
    const fresh = phase > phaseOf(r.from!);
    return (
      <View style={{ gap: 14 }}>
        <Animated.View entering={ZoomIn.duration(320)} style={{ height: 150, alignItems: 'center', justifyContent: 'center' }}>
          {PART_STILL[`${r.part}_${phase}`] && <Image source={PART_STILL[`${r.part}_${phase}`]} style={{ width: 270, height: 150 }} resizeMode="contain" />}
        </Animated.View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <T v="hero" c={t.ink}>+{r.gain}</T>
          <T v="strong" c={ratio >= 1.08 ? C.good : ratio < 0.9 ? C.bad : C.ink2} style={{ flex: 1 }}>{ratio >= 1.3 ? 'Büyük sıçrama!' : ratio >= 1.08 ? 'Beklenenden iyi' : ratio < 0.6 ? 'Hayal kırıklığı' : ratio < 0.9 ? 'Beklenenin altında' : 'Tam hesapladığımız gibi'}</T>
        </View>
        <T c={C.ink2}>{APPROACH[r.approach!].label} çalıştık, {r.expected} puan bekliyorduk.{up > 0 ? ` ${PART_LABEL[r.part!]} ${r.to}. seviyeye çıktı.` : ''}{r.lean ? ` Karakteri ${SIDE_LABEL[r.part!][r.lean > 0 ? 1 : 0].toLocaleLowerCase('tr')} yönüne kaydı.` : ''}</T>
        {r.trust && r.trust[1] < 60 ? <T v="strong" c={C.bad}>Güveni {r.trust[1]}: henüz yolda denenmedi. Bir parça denemesi seansı ya da bir yarış toparlar.</T> : null}
        {r.approach === 'grey' ? <T v="strong" c={C.bad}>Üç yarış boyunca denetçiler bakabilir. Garajına perde çekmek casusları uzak tutar.</T> : null}
        {fresh ? <T v="h3" c={t.ink}>Yeni evre: {PHASES[phase - 1]}. Araca takınca farkı göreceksin.</T> : <T v="small" c={C.ink2}>{PART_TEXT[r.part!]}</T>}
      </View>
    );
  }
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
    if (!open || !r) return;
    haptic.light();
    sfx.play(r.kind === 'part' ? 'partFitted' : 'wrench');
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
  return (
    <Sheet open={open} onClose={done} title={parcelTitle(r)} note={list.length > 1 ? `${i + 1} / ${list.length}` : undefined} foot={<><Btn label={last ? (r.kind === 'part' ? 'Araca tak' : 'Tamam') : 'Sıradakini aç'} onPress={() => (last ? done() : setI(i + 1))} />{list.length - i > 2 && <Btn label="Hepsini aç" kind="quiet" size="s" onPress={() => setAll(true)} />}</>}>
      <Animated.View key={r.id} entering={FadeInUp.duration(220)}><Inside r={r} /></Animated.View>
    </Sheet>
  );
}
