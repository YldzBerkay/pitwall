/** One of the player's two cars on the pit wall: where it is, how long its tyre holds, how hard it drives, and the call to the pits. */
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COMPOUND_LABEL, lastName, num, placeAfterStop, plannedStop, tyreView } from '@pitwall/shared';
import type { Compound, LapFrame, LiveView, PaceMode, Track, WallCar } from '@pitwall/shared';
import { C, F, useTheme } from '@/theme';
import { Tyre } from '@/ui/bits';
import { Thing } from '@/ui/board';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';

const WHITE = '#FFFFFF';
const PACES: { key: PaceMode; label: string }[] = [{ key: 'save', label: 'Koru' }, { key: 'normal', label: 'Dengeli' }, { key: 'push', label: 'Saldır' }];
export const PANEL_H = 262;

export function WallPanel({ car, live, frame, track, called, onPace, onCall, width }: { car: WallCar; live: LiveView; frame: LapFrame | undefined; track: Track; /** the tyre it was called in for */ called: Compound | null; onPace: (p: PaceMode) => void; onCall: (c: Compound) => void; width: number }) {
  const t = useTheme();
  const [pick, setPick] = useState(false);
  const who = (n: number) => lastName(live.cars.find((c) => c.car === n)?.driver ?? '');
  const i = frame ? frame.rows.findIndex((r) => r[0] === car.car) : -1;
  const row = i >= 0 ? frame!.rows[i] : null;
  const out = !!row && row[1] < 0;
  const inPit = row?.[6] === 3;
  const ahead = row && i > 0 ? frame!.rows[i - 1] : null;
  const behind = row && frame!.rows[i + 1]?.[1] >= 0 ? frame!.rows[i + 1] : null;
  const tyre = frame && row ? tyreView(car, frame, track, live.laps) : null;
  const plan = row ? plannedStop(car.plan, row[5]) : null;
  const back = frame && row && !out ? placeAfterStop(frame, car.car, track) : null;
  const left = frame ? live.laps - frame.lap : live.laps;
  const small = width < 200;
  const gap = { fontFamily: F.big, fontSize: 16, lineHeight: 19, color: '#E3E9E6' };
  const wet = (frame?.wet ?? 0) >= 0.12;
  const choice: Compound[] = wet ? ['inter', 'wet', 'medium'] : ['soft', 'medium', 'hard'];
  const share = tyre ? (tyre.wrong ? 0.08 : tyre.share) : 1;
  const words = !tyre ? '' : tyre.wrong ? `${COMPOUND_LABEL[tyre.compound]}${small ? '' : ' lastik'} kayıyor` : tyre.left > 0 ? `${COMPOUND_LABEL[tyre.compound]}, ${tyre.left} tur${small ? '' : ' dayanır'}` : `${COMPOUND_LABEL[tyre.compound]}, bitti`;
  return (
    <View style={{ width, height: PANEL_H, borderRadius: 12, borderWidth: 3, borderColor: '#9AA2A8', backgroundColor: t.nav, padding: 8 }}>
      <View style={{ flexDirection: 'row', height: 74 }}>
        <Thing name="plaka" color={t.tab} width={small ? 50 : 54} height={70}><T c={t.onTab} maxFontSizeMultiplier={1} accessibilityLabel={i >= 0 && !out ? `${i + 1}. sırada` : undefined} style={{ position: 'absolute', left: 0, right: 0, top: i >= 9 ? 11 : 5, textAlign: 'center', fontFamily: F.wide, fontSize: i >= 9 ? 48 : 60, lineHeight: i >= 9 ? 56 : 66 }}>{i >= 0 && !out ? i + 1 : ''}</T></Thing>
        <View style={{ flex: 1, marginLeft: 9 }}>
          <T c={WHITE} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: F.say, fontSize: Math.min(23, (width - (small ? 84 : 92)) / (who(car.car).length * 0.55)), lineHeight: 27 }}>{who(car.car)}</T>
          {out ? <T style={gap}>{row![6] === 2 ? 'Arıza yaptı' : 'Kaza, sürücü iyi'}</T> : inPit ? <T style={gap}>Pitte</T> : (
            <>
              <T numberOfLines={1} style={gap}>{i === 0 ? 'Lider' : ahead && row ? `\u2212${num(Math.max(0, row[1] - ahead[1]), 1)} ${who(ahead[0])}` : 'Izgarada'}</T>
              <T numberOfLines={1} style={gap}>{behind && row ? `+${num(Math.max(0, behind[1] - row[1]), 1)} ${who(behind[0])}` : ''}</T>
            </>
          )}
        </View>
      </View>
      {out ? <T c="#E3E9E6" style={{ fontFamily: F.lean, fontSize: 18, lineHeight: 23, marginTop: 14 }}>Yarışı burada bitti.</T> : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, marginTop: 4 }}>
            {tyre ? <Tyre c={tyre.compound} size={32} /> : <View style={{ width: 32 }} />}
            <View style={{ flex: 1, gap: 4 }}>
              <T c={WHITE} numberOfLines={1} accessibilityLabel={tyre ? `${COMPOUND_LABEL[tyre.compound]} lastik, ${tyre.wrong ? 'bu zeminde kayıyor' : tyre.left > 0 ? `${tyre.left} tur daha dayanır` : 'bitti'}` : undefined} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: F.big, fontSize: 16.5, lineHeight: 19 }}>{words}</T>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden' }}><View style={{ height: 8, width: `${Math.max(4, share * 100)}%`, backgroundColor: share < 0.18 ? '#F0674F' : share < 0.38 ? '#F2B63C' : '#8FD873' }} /></View>
            </View>
          </View>
          {pick ? (
            <View style={{ height: 108, marginTop: 8, borderRadius: 6, backgroundColor: C.paper, padding: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', height: 26 }}><T style={{ flex: 1, paddingLeft: 7, fontFamily: F.say, fontSize: 17, lineHeight: 21 }}>Hangi lastik?</T><Tap accessibilityLabel="Vazgeç" hitSlop={12} onPress={() => setPick(false)} style={{ width: 34, height: 28, alignItems: 'center', justifyContent: 'center' }}><Svg width={17} height={17} viewBox="0 0 24 24"><Path d="M4 4l16 16M20 4L4 20" stroke={C.ink} strokeWidth={3.6} /></Svg></Tap></View>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {choice.map((c) => <View key={c} style={{ flex: 1 }}><Tap feel="light" accessibilityLabel={`${who(car.car)} pite, ${COMPOUND_LABEL[c]} lastik${back ? `, ${back}. sıraya döner` : ''}`} onPress={() => { setPick(false); onCall(c); }} style={{ height: 72, borderRadius: 4, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' }}><Tyre c={c} size={25} /><T style={{ fontFamily: F.big, fontSize: 15.5, lineHeight: 18, marginTop: 2 }}>{COMPOUND_LABEL[c]}</T><T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 14.5, lineHeight: 16 }}>{back ? `${back}. olur` : ''}</T></Tap></View>)}
              </View>
            </View>
          ) : (
            <>
              <View accessibilityRole="radiogroup" accessibilityLabel={`${who(car.car)} temposu`} style={{ flexDirection: 'row', height: 46, marginTop: 8, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.34)', padding: 2 }}>
                {PACES.map((p) => { const on = p.key === car.pace; return <View key={p.key} style={{ flex: 1 }}><Tap accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={p.label} onPress={() => onPace(p.key)} style={{ height: 42, borderRadius: 5, backgroundColor: on ? t.tab : 'transparent', alignItems: 'center', justifyContent: 'center' }}><T c={on ? t.onTab : WHITE} numberOfLines={1} style={{ fontFamily: F.big, fontSize: small ? 16.5 : 18, lineHeight: 22 }}>{p.label}</T></Tap></View>; })}
              </View>
              <Tap feel="light" disabled={inPit || left < 2} accessibilityLabel={called ? `${COMPOUND_LABEL[called]} lastiğe geliyor. Başka lastik seç` : `${who(car.car)}, pite çağır`} onPress={() => setPick(true)} style={{ height: 50, marginTop: 8, borderRadius: 5, backgroundColor: called ? t.tab : WHITE, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: inPit || left < 2 ? 0.45 : 1 }}>
                {called ? <Tyre c={called} size={26} /> : null}
                <View style={{ alignItems: 'center' }}><T c={called ? t.onTab : '#171D20'} style={{ fontFamily: F.say, fontSize: 20, lineHeight: 23 }}>{called ? 'Geliyor' : 'Pite çağır'}</T>{!called && !wet && plan && plan.lap > (frame?.lap ?? 0) ? <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 14.5, lineHeight: 16 }}>planda {plan.lap - (frame?.lap ?? 0)} tur sonra</T> : null}</View>
              </Tap>
            </>
          )}
        </>
      )}
    </View>
  );
}
