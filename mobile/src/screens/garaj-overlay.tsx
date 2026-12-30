/** What stands before the garage: whose it is, what it owns, the board with the time and Selin's line, and the one button. */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronsUpDown } from 'lucide-react-native';
import { WHO, money, teamInfo } from '@pitwall/shared';
import { ENGINEER_NAME, nextMoment, nextStep } from '@/lib/next';
import { useLeague, useView } from '@/store/league';
import { useSession } from '@/store/session';
import { C, F, S, useTheme } from '@/theme';
import { BOARD_BODY, HangingBoard, pieces } from '@/ui/board';
import { useColumn } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { useNow } from '@/ui/time';
import { useDesk } from './desk-store';
import { toBench } from './hooks';
import { useWaitingElsewhere } from './teams';
import { You, figure } from './you';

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
    else if (step.act === 'crew') void act({ do: 'crew' });
    else if (step.act === 'repair') void act({ do: 'repair', car: step.car ?? 0 });
    else if (step.open) useDesk.setState({ sheet: step.open });
    else if (step.part) toBench(router, v);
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
  const elsewhere = useWaitingElsewhere(v.id);
  const jeton = useSession((s) => s.home?.profile.jeton ?? 0);
  // What the money and the player's plate leave for the name; a long league gives way with three dots.
  const plate = Math.max(110, width - S.edge - 14 - (money(v.me.money).length * 10.6 + 18) - (String(jeton).length * 11 + 88));
  const step = nextStep(v, now);
  const moment = nextMoment(v, now);
  const room = garageRoom(width, height, top);
  const goal = v.me.goal === 1 ? 'hedef şampiyonluk' : `sezon hedefi ilk ${v.me.goal}`;
  const time = moment ? pieces(moment.at - now) : [];
  return (
    <View style={{ flex: 1, pointerEvents: 'box-none' }}>
      {/* The team's colour is inside the game: whose garage this is, and its money. The night plate is the player: the same in every league. */}
      <View style={{ position: 'absolute', top: top + 2, left: S.edge, right: 0, flexDirection: 'row', alignItems: 'center', gap: 4, pointerEvents: 'box-none' }}>
        <View style={{ flex: 1, alignItems: 'flex-start', pointerEvents: 'box-none' }}>
          <Tap accessibilityLabel={`${teamInfo(v.me.key).name}, ${v.config.name} ligi. Takım değiştir${elsewhere ? `, ${elsewhere} takımında bekleyen iş var` : ''}`} onPress={() => useDesk.setState({ teams: true })} style={{ height: 48, maxWidth: plate, borderRadius: 6, backgroundColor: t.nav, paddingLeft: 11, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ flexShrink: 1 }}>
              <T c="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.05} style={{ fontFamily: F.say, fontSize: 20, lineHeight: 22 }}>{plate < 168 ? teamInfo(v.me.key).short : teamInfo(v.me.key).name}</T>
              <T c="#FFFFFF" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.05} style={{ fontFamily: F.lean, fontSize: 15.5, lineHeight: 18 }}>{plate < 168 ? '' : `${v.config.name}, `}{v.table.indexOf(v.me.key) + 1}. sıra</T>
            </View>
            <ChevronsUpDown size={19} color="#FFFFFF" strokeWidth={2.4} />
            {elsewhere > 0 && <View style={{ position: 'absolute', right: -5, top: -5, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: C.wait, alignItems: 'center', justifyContent: 'center' }}><T c={C.lane} maxFontSizeMultiplier={1} style={{ fontFamily: F.say, fontSize: 15, lineHeight: 18 }}>{elsewhere}</T></View>}
          </Tap>
        </View>
        <Tap accessibilityLabel={`Kasa, ${money(v.me.money)}. Aç`} onPress={() => router.push('/kasa')} style={{ height: 46, paddingHorizontal: 8, justifyContent: 'center' }}><T maxFontSizeMultiplier={1.1} style={{ ...figure, color: t.on }}>{money(v.me.money)}</T></Tap>
        <You />
      </View>
      {moment && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: room.from, alignItems: 'center', overflow: 'visible', pointerEvents: 'box-none' }}>
          <HangingBoard title={moment.label} note={goal} left={moment.at - now} by={`${ENGINEER_NAME}, ${WHO.e1}`} line={step.brief} width={room.board} wire={room.wire} label={`${moment.label} ${time.map(([d, w]) => `${Number(d)} ${w}`).join(' ')}. ${goal}. ${ENGINEER_NAME}: ${step.say}`} />
        </View>
      )}
      {height >= LOW && <View style={{ position: 'absolute', left: S.edge, right: S.edge, bottom: 14 }}><MainButton /></View>}
    </View>
  );
}
