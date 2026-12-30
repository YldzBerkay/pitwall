/** The engineer's plan on one page: approve it from the garage, or go and change it. */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { lastName, seatDrivers, trackOf } from '@pitwall/shared';
import { useLeague, useView } from '@/store/league';
import { C } from '@/theme';
import { TyreStrip } from '@/ui/bits';
import { Sheet } from '@/ui/sheet';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';

const PACE = { save: 'lastiği koru', normal: 'dengeli', push: 'saldır' } as const;
const RISK = { safe: 'temkinli', normal: 'normal', max: 'sonuna kadar' } as const;

export function PlanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const v = useView();
  const router = useRouter();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const { quali, drivers } = v.me.plan;
  const round = v.rounds[v.round - 1];
  const rain = Math.round(round.rainChance * 100);
  const approve = async () => {
    onClose();
    if (await act({ do: 'plan', quali, drivers })) say('Plan duvara asıldı.', 'good');
  };
  return (
    <Sheet open={open} onClose={onClose} title="Yarış planı" note={`${trackOf(round.track).name}, yağmur ihtimali %${rain}.`} foot={<><Btn label="Planı onayla" disabled={busy} onPress={() => void approve()} /><Btn label="Değiştir" kind="quiet" size="s" onPress={() => { onClose(); router.push({ pathname: '/yaris', params: { plan: '1' } }); }} /></>}>
      <View style={{ gap: 18 }}>
        {seatDrivers(v.me).map((d, i) => (
          <View key={d.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}><T v="h3">{lastName(d.name)}</T><T v="small" c={C.ink2} style={{ fontSize: 14 }}>{drivers[i].stints.length - 1} duruş, {PACE[drivers[i].pace]}</T></View>
            <TyreStrip stints={drivers[i].stints} height={30} />
          </View>
        ))}
        <T c={C.ink2}>Sıralama turu {RISK[quali]}. Yarış sırasında pite çağırıp tempoyu yine değiştirebilirsin.</T>
      </View>
    </Sheet>
  );
}
