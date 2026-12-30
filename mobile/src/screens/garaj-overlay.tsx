/** What stands before the garage: whose it is, what it owns, the board with the time and Selin's line, and the one button. */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SlidersHorizontal } from 'lucide-react-native';
import { money, teamInfo } from '@pitwall/shared';
import { ENGINEER_NAME, nextMoment, nextStep } from '@/lib/next';
import { useLeague, useView } from '@/store/league';
import { useSession } from '@/store/session';
import { F, S, useTheme } from '@/theme';
import { Coin } from '@/ui/bits';
import { BOARD_BODY, HangingBoard, pieces } from '@/ui/board';
import { useColumn } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { useNow } from '@/ui/time';
import { useDesk } from './desk-store';
import { toBench } from './hooks';

const BTN = 60;
const LOW = 430;
/** Where the board and the button stand, and what they leave of the scene, as shares of its height. */
export function garageRoom(width: number, height: number, top: number) {
  const low = height < LOW;
  const board = Math.min(334, width - 44, low ? 244 : 400);
  const from = top + (low ? 47 : 52);
  const wire = low ? 8 : 22;
  return { board, from, wire, top: (from + (wire + BOARD_BODY) * (board / 334)) / height, bottom: low ? 0.03 : (BTN + 24) / height };
}

/** The one thing to do now, in Selin's words. Sideways it stands over the hooks, so that the car keeps its room. */
export function MainButton() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const now = useNow(1000);
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const step = nextStep(v, now);
  const go = () => {
    if (step.act === 'stay') void act({ do: 'stay', stay: true });
    else if (step.act === 'repair') void act({ do: 'repair', car: step.car ?? 0 });
    else if (step.open) useDesk.setState({ sheet: step.open });
    else if (step.part) toBench(router, v.me);
    else if (step.to) router.push(step.to as never);
  };
  return <Tap feel="light" accessibilityLabel={step.label} disabled={busy} onPress={go} style={{ height: BTN, borderRadius: 6, backgroundColor: t.tab, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}><T c={t.onTab} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.say, fontSize: 28, lineHeight: 34 }}>{step.label}</T></Tap>;
}

export function GarageOverlay({ height }: { height: number }) {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const top = Math.max(useSafeAreaInsets().top, 6);
  const width = useColumn();
  const now = useNow(1000);
  const home = useSession((s) => s.home);
  const step = nextStep(v, now);
  const moment = nextMoment(v, now);
  const room = garageRoom(width, height, top);
  const goal = v.me.goal === 1 ? 'hedef şampiyonluk' : `sezon hedefi ilk ${v.me.goal}`;
  const time = moment ? pieces(moment.at - now) : [];
  const figure = { fontFamily: F.say, fontSize: 21.5, lineHeight: 26, color: t.on };
  return (
    <View style={{ flex: 1, pointerEvents: 'box-none' }}>
      <View style={{ position: 'absolute', top: top + 2, left: S.edge + 2, right: 4, flexDirection: 'row', alignItems: 'center', pointerEvents: 'box-none' }}>
        <View style={{ flex: 1 }}>
          <Tap accessibilityLabel={`${teamInfo(v.me.key).name}, ${v.config.name}. Takımlarını aç`} onPress={() => router.push('/lobi')} style={{ minHeight: 46, justifyContent: 'center' }}>
            <T c={t.on} numberOfLines={1} style={{ fontFamily: F.say, fontSize: 22, lineHeight: 24 }}>{teamInfo(v.me.key).name}</T>
            <T c={t.on} numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 19 }}>{v.config.name} ligi, {v.table.indexOf(v.me.key) + 1}. sıra</T>
          </Tap>
        </View>
        <Tap accessibilityLabel={`Kasa, ${money(v.me.money)}. Aç`} onPress={() => router.push('/kasa')} style={{ height: 46, paddingHorizontal: 8, justifyContent: 'center' }}><T style={figure}>{money(v.me.money)}</T></Tap>
        <Tap accessibilityLabel={`${home?.profile.jeton ?? 0} jeton. Mağazayı aç`} onPress={() => router.push('/magaza')} style={{ height: 46, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 5 }}><Coin size={18} /><T style={figure}>{home?.profile.jeton ?? 0}</T></Tap>
        <Tap accessibilityLabel="Ayarlar" onPress={() => router.push('/ayarlar')} style={{ width: 44, height: 46, alignItems: 'center', justifyContent: 'center' }}><SlidersHorizontal size={22} color={t.on} strokeWidth={2.4} /></Tap>
      </View>
      {moment && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: room.from, alignItems: 'center', overflow: 'visible', pointerEvents: 'box-none' }}>
          <HangingBoard title={moment.label} note={goal} left={moment.at - now} line={`${ENGINEER_NAME}: ${step.brief}`} width={room.board} wire={room.wire} label={`${moment.label} ${time.map(([d, w]) => `${Number(d)} ${w}`).join(' ')}. ${goal}. ${ENGINEER_NAME}: ${step.say}`} />
        </View>
      )}
      {height >= LOW && <View style={{ position: 'absolute', left: S.edge, right: S.edge, bottom: 14 }}><MainButton /></View>}
    </View>
  );
}
