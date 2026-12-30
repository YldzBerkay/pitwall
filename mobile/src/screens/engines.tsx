/** Engines at a glance: how many of the season's allowance are used, how fresh the fitted one is, and what the next one costs. */
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ENGINE_COST, K_CAR, engineCount, engineDrop, engineFrom, engineLoss, engineRaces, lastName, money, num, seatDrivers, trackOf } from '@pitwall/shared';
import { Face } from '@/scene/portrait';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { say } from '@/ui/toast';

/** An engine as everybody knows it from the dashboard. */
const Engine = ({ c }: { c: string }) => <Svg width={36} height={28} viewBox="0 0 36 28"><Path d="M12 3h10M17 3v4M9 7h15l4 4v3h3v-3h3v13h-3v-3h-3v3l-3 3H13l-4-4H5v-5H2v5" fill="none" stroke={c} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" /></Svg>;

/** Below this the power goes down. */
const FULL = 70;

/** One little engine for every one of the season: gone, in the car, still new. */
function Allowance({ used, of }: { used: number; of: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessible accessibilityLabel={`${of} motor hakkından ${used} tanesi kullanıldı`}>
      {Array.from({ length: Math.max(of, used) }, (_, i) => {
        const state = i < used - 1 ? 'old' : i === used - 1 ? 'in' : 'new';
        return (
          <View key={i} style={{ width: 52, height: 42, borderRadius: 5, borderWidth: state === 'in' ? 2.5 : 1.5, borderColor: state === 'in' ? t.ink : i >= of ? C.bad : C.line, backgroundColor: state === 'in' ? t.tint : C.card, alignItems: 'center', justifyContent: 'center', opacity: state === 'old' ? 0.35 : 1 }}>
            <Engine c={state === 'in' ? t.ink : i >= of ? C.bad : C.ink} />
          </View>
        );
      })}
    </View>
  );
}

export function Engines() {
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const { me } = v;
  const of = engineCount(v.rounds.length);
  const track = trackOf(v.rounds[v.round - 1].track);
  const ahead = v.rounds.slice(v.round - 1).map((r) => trackOf(r.track).demand.straight);
  return (
    <View>
      {seatDrivers(me).map((d, i) => {
        const car = i as 0 | 1;
        const h = me.engines[car];
        const extra = me.extra?.[car] ?? 0;
        const used = of - me.spares[car] + extra;
        const slow = engineLoss(h) * track.demand.straight * K_CAR * track.lapSec;
        const fitting = me.jobs.find((j) => j.kind === 'engine' && j.car === car);
        const lasts = engineRaces(h, v.rounds.length, ahead);
        const from = engineFrom(me.spares[car], v.rounds.length, ahead);
        const cost = me.spares[car] > 0 ? 'cezasız' : `${engineDrop(extra)} sıra ceza`;
        const colour = h >= FULL ? C.good : h >= 35 ? '#B97A00' : C.bad;
        return (
          <View key={d.id} style={{ backgroundColor: C.card, paddingHorizontal: S.edge, paddingTop: 16, paddingBottom: 18, marginBottom: 8, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <Face id={d.face} team={me.key} size={44} />
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 130 }}><T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: F.say, fontSize: 22, lineHeight: 26 }}>{lastName(d.name)}</T><T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 20 }}>{Math.min(used, of)}/{of} motor hakkı{extra ? `, ${extra} fazla` : ''}</T></View>
              <Allowance used={used} of={of} />
            </View>
            <View style={{ gap: 6 }} accessible accessibilityLabel={`Motorun durumu yüzde ${Math.round(h)}`}>
              <View style={{ height: 18, borderRadius: 3, backgroundColor: '#E4E4DE', overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(2, h)}%`, height: 18, backgroundColor: colour }} />
                <View style={{ position: 'absolute', left: `${FULL}%`, top: 0, bottom: 0, width: 2, backgroundColor: C.ink }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T c={colour} style={{ fontFamily: F.big, fontSize: 18, lineHeight: 21 }}>{h >= FULL ? 'Tam güç' : `Güç düştü, turda ${num(slow, 2)} sn kayıp`}</T>
                <T tab style={{ fontFamily: F.say, fontSize: 18, lineHeight: 21 }}>%{Math.round(h)}</T>
              </View>
            </View>
            <View style={{ gap: 1 }}>
              <T c={lasts ? C.ink : C.bad} style={{ fontFamily: F.big, fontSize: 18, lineHeight: 22 }}>{lasts >= ahead.length ? 'Bu motor sezon sonuna yeter' : lasts ? `Bu motor ${lasts} yarış daha gider, ${ahead.length} yarış kaldı` : 'Bu motor bir sonraki yarışta bozulabilir'}</T>
              {lasts < ahead.length && from !== null && <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}>{from === 0 ? 'Yenisini şimdi takarsan sezon sonuna yeter' : from >= ahead.length ? 'Yenisini son yarışlara sakla' : `Yenisini ${from} yarış sonra takarsan sezon sonuna yeter`}</T>}
            </View>
            {me.drop[car] ? <T c={C.bad} style={{ fontFamily: F.big, fontSize: 18 }}>Bu yarışa {me.drop[car]} sıra geriden başlıyor</T> : (
              <Btn size="s" kind={h < 35 && me.spares[car] > 0 ? 'main' : 'quiet'} label={fitting ? 'Takılıyor' : h >= 95 ? 'Motor yeni' : 'Yeni motor tak'} note={fitting ? span(fitting.endsAt - v.now) : `${money(ENGINE_COST)}, ${cost}`} disabled={busy || !!fitting || v.step !== 0 || v.phase !== 'racing' || h >= 95 || me.money < ENGINE_COST}
                onPress={() => void act({ do: 'engine', car }).then((ok) => ok && say('Yeni motor takılıyor.', 'good'))} />
            )}
          </View>
        );
      })}
      <View style={{ paddingHorizontal: S.edge, paddingTop: 8, gap: 4 }}>
        <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}>Sürücü başına sezonda {of} motor. Fazlası 10 sıra ceza, sonrakiler 5.</T>
        <T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}>Siyah çizginin altında güç düşer, arıza artar.</T>
      </View>
    </View>
  );
}
