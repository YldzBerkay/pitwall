/** Two cars, a few engines for a whole season: when does the fresh one go in? */
import { View } from 'react-native';
import { ENGINE_COST, ENGINE_DROP, engineLoss, lastName, money, num, seatDrivers, trackOf } from '@pitwall/shared';
import { useLeague, useView } from '@/store/league';
import { C, F, useTheme } from '@/theme';
import { Kerb } from '@/ui/marks';
import { Band } from '@/ui/screen';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { say } from '@/ui/toast';

export function Engines({ tone = 'white' }: { tone?: 'white' | 'sheet' }) {
  const v = useView();
  const t = useTheme();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const { me } = v;
  const names = seatDrivers(me).map((d) => lastName(d.name));
  const here = trackOf(v.rounds[v.round - 1].track);
  // The circuits ahead that ask for power: there a fresh engine pays most.
  const wish = v.rounds.slice(v.round - 1).map((r) => ({ r, x: trackOf(r.track).demand.straight })).filter((q) => q.x >= 0.42).slice(0, 3);
  return (
    <Band tone={tone} title="Motorlar" right={wish.length ? `Güç isteyen: ${wish.map((q) => trackOf(q.r.track).country).join(', ')}` : undefined}>
      <View style={{ gap: 18 }}>
        {([0, 1] as const).map((i) => {
          const h = me.engines[i];
          const lost = engineLoss(h);
          const spare = me.spares[i];
          const fitting = me.jobs.find((j) => j.kind === 'engine' && j.car === i);
          return (
            <View key={i} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <T v="h3">{names[i]}</T>
                <T v="row" c={h < 35 ? C.bad : C.ink}>%{Math.round(h)}</T>
              </View>
              <Kerb value={h / 100} height={12} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`Rafta ${spare} yeni motor`}>
                    <T v="small" c={C.ink2} style={{ fontSize: 14 }}>Rafta</T>
                    {spare > 0 ? Array.from({ length: spare }, (_, n) => <View key={n} style={{ width: 17, height: 13, borderRadius: 2, backgroundColor: t.ink }} />) : <T v="small" c={C.bad} style={{ fontFamily: F.bold, fontSize: 14 }}>motor kalmadı</T>}
                  </View>
                  <T v="small" c={lost > 0.4 ? C.bad : C.ink2} style={{ fontSize: 14 }}>{me.drop[i] ? `Yarına ${me.drop[i]} sıra geriden başlar` : lost > 0.4 ? `Düzlükte ${num(lost, 1)} puan eksik, arıza riski artıyor` : h > 70 ? 'Tam güç veriyor' : 'Yorulmaya başladı'}</T>
                </View>
                <Btn size="s" wide={false} kind="quiet" label={fitting ? 'Takılıyor' : 'Yenisini tak'} note={fitting ? span(fitting.endsAt - v.now) : money(ENGINE_COST)} disabled={busy || !!fitting || v.step !== 0 || v.phase !== 'racing' || h >= 95 || me.money < ENGINE_COST} onPress={() => void act({ do: 'engine', car: i }).then((ok) => ok && say(spare > 0 ? 'Usta motoru takıyor, yarım saat sürer.' : `Hak doldu: ${names[i]} ${ENGINE_DROP} sıra geriden başlayacak.`, spare > 0 ? 'good' : 'bad'))} />
              </View>
            </View>
          );
        })}
      </View>
      <T v="small" c={C.ink2} style={{ marginTop: 14, fontSize: 14 }}>Motor her yarış eskir, uzun düzlükte daha çok. Rafta motor kalmadan takılan her yeni motor {ENGINE_DROP} sıra cezadır{here.passing > 0.6 ? `; ${here.name} geçişin kolay olduğu bir pist, ceza burada ucuz` : ''}.</T>
    </Band>
  );
}
