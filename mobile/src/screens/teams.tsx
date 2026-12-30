/**
 * The player's own teams, seen from above: one parking bay for each garage.
 * A car stands in the bays that are taken, an empty one asks for a team in
 * another league, a closed one says what it costs. The lobby's night is the
 * ground, because here one stands outside every team.
 */
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { num, teamInfo } from '@pitwall/shared';
import type { Card } from '@/api/types';
import { nextIn, waitsIn } from '@/lib/cards';
import { CAR_TOP } from '@/scene/assets';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { topKey, useTops } from '@/store/tops';
import { C, F, themeOf } from '@/theme';
import { Coin } from '@/ui/bits';
import { useColumn } from '@/ui/layout';
import { Sheet } from '@/ui/sheet';
import { Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { useNow } from '@/ui/time';

const WHITE = '#FFFFFF';
/** How many of the player's other teams have something waiting. */
export const useWaitingElsewhere = (here: string): number => useSession((s) => (s.home?.leagues ?? []).filter((c) => c.id !== here && waitsIn(c)).length);

/** A bay as it is painted on the ground: open where the car drives out. */
function Bay({ w, kind, floor, children }: { w: number; kind: 'car' | 'empty' | 'closed'; floor?: string; children?: React.ReactNode }) {
  const h = Math.round(w * 0.5);
  const line = kind === 'car' ? '#E9EDEE' : '#7F8B90';
  return (
    <View style={{ width: w, height: h, justifyContent: 'center', alignItems: 'center' }}>
      <Svg width={w} height={h} style={{ position: 'absolute' }}>
        <Path d={`M${w} 2H2V${h - 2}H${w}`} fill={floor ?? '#20272A'} stroke={line} strokeWidth={3} />
        {kind === 'empty' && <Path d={`M${w / 2 - 12} ${h / 2}h24M${w / 2} ${h / 2 - 12}v24`} stroke={WHITE} strokeWidth={4.5} />}
        {kind === 'closed' && <Path d={`M${w * 0.3} ${h * 0.24}L${w * 0.7} ${h * 0.76}M${w * 0.7} ${h * 0.24}L${w * 0.3} ${h * 0.76}`} stroke={line} strokeWidth={4.5} />}
      </Svg>
      {children}
    </View>
  );
}

function Row({ bay, title, text, note, waits, end, label, onPress }: { bay: React.ReactNode; title: string; text: string; note?: React.ReactNode; waits?: boolean; end?: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <Tap accessibilityLabel={label} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9 }}>
      {bay}
      <View style={{ flex: 1 }}>
        <T c={WHITE} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15} style={{ fontFamily: F.say, fontSize: 23, lineHeight: 26 }}>{title}</T>
        <T c={C.laneInk2} numberOfLines={2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 20 }}>{text}</T>
        {typeof note === 'string' ? <T c={waits ? C.wait : C.laneInk3} numberOfLines={1} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 21 }}>{note}</T> : note}
      </View>
      {end}
    </Tap>
  );
}

export function TeamsSheet({ open, onClose, onEntered }: { open: boolean; onClose: () => void; /** after walking into another garage */ onEntered?: () => void }) {
  const router = useRouter();
  const home = useSession((s) => s.home);
  const here = useLeague((s) => s.view?.id);
  const now = useNow(30_000);
  const [going, setGoing] = useState<string | null>(null);
  useEffect(() => { if (open) void useSession.getState().refresh(); }, [open]);
  const go = async (c: Card) => {
    if (going) return;
    if (c.id === here) return onClose();
    setGoing(c.id);
    const ok = await useLeague.getState().enter(c.id);
    setGoing(null);
    if (!ok) return;
    onClose();
    onEntered?.();
  };
  const away = (to: string) => { onClose(); router.push(to as never); };
  return (
    <Sheet
      night open={open} onClose={onClose} title="Takımların" note="Her takım ayrı bir ligde yarışır."
      foot={<Tap feel="light" accessibilityLabel="Lobiye çık" onPress={() => away('/lobi')} style={{ height: 52, borderRadius: 6, borderWidth: 2, borderColor: WHITE, alignItems: 'center', justifyContent: 'center' }}><T c={WHITE} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 26 }}>Lobiye çık</T></Tap>}
    >
      {home && <Bays home={home} here={here} now={now} going={going} go={go} away={away} />}
    </Sheet>
  );
}

function Bays({ home, here, now, going, go, away }: { home: NonNullable<ReturnType<typeof useSession.getState>['home']>; here?: string; now: number; going: string | null; go: (c: Card) => Promise<void>; away: (to: string) => void }) {
  const w = Math.round(Math.min(150, useColumn() * 0.37));
  const free = Math.max(0, home.slots - home.leagues.length);
  const tops = useTops((s) => s.all);
  return (
    <>
      {home.leagues.map((c) => {
        const t = teamInfo(c.team);
        const at = c.id === here;
        const waits = waitsIn(c);
        const note = going === c.id ? 'Kapı açılıyor' : at ? 'Şu an buradasın' : waits ?? nextIn(c, now);
        return (
          <Row
            key={c.id} title={t.name} text={`${c.name} ligi, ${c.position}. sıra`} note={note} waits={!at && !!waits} label={`${t.name}, ${c.name} ligi, ${c.position}. sıra. ${note}`} onPress={() => void go(c)}
            bay={<Bay w={w} kind="car" floor={at ? themeOf(c.team, c.look).navDeep : undefined}><Image source={c.look && tops[topKey(c.team, c.look)] ? { uri: tops[topKey(c.team, c.look)] } : CAR_TOP[c.team]} style={{ width: w * 0.9, height: w * 0.9 * (178 / 440) }} /></Bay>}
            end={at ? null : <Go color={WHITE} size={20} />}
          />
        );
      })}
      {Array.from({ length: free }, (_, i) => (
        <Row key={`bos${i}`} title="Boş garaj" text="Başka bir ligde bir takım daha al" label="Boş garaj. Başka bir ligde bir takım daha al" onPress={() => away('/lobi?bolum=yeni')} bay={<Bay w={w} kind="empty" />} end={<Go color={WHITE} size={20} />} />
      ))}
      {home.slots < home.maxSlots && (
        <Row
          title={`${home.slots + 1}. garaj kapalı`} text="Mağazadan açılır" label={`${home.slots + 1}. garaj kapalı, ${home.prices.slot} jeton`} onPress={() => away('/magaza')} bay={<Bay w={w} kind="closed" />}
          note={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Coin size={15} /><T c={C.laneInk2} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 21 }}>{num(home.prices.slot)}</T></View>} end={<Go color={WHITE} size={20} />}
        />
      )}
    </>
  );
}
