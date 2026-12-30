/** Who stands in the garage? */
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { post } from '@/api/client';
import { STARTERS, starterOf } from '@/scene/avatar';
import { Bust, Person } from '@/scene/portrait';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, S } from '@/theme';
import { Slot } from '@/ui/marks';
import { Body, Head } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { say } from '@/ui/toast';
import { needHome } from '@/ui/need';

function Avatar() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const team = useLeague((s) => s.view?.me.key ?? null);
  const { home, refresh } = useSession();
  const [id, setId] = useState(starterOf(home?.avatar ?? null));
  const save = async () => {
    const r = await post('/me/avatar', { avatar: { id } });
    if (!r.ok) return say(r.text, 'bad');
    await refresh();
    router.back();
  };
  const w = (Math.min(width, 560) - S.edge * 2 - 14) / 2;
  const big = Math.min(width, 430);
  return (
    <View style={{ flex: 1 }}>
      <Head title="Karakterin" style={{ paddingBottom: 0, alignItems: 'stretch' }}><View style={{ marginHorizontal: -S.edge, height: big * 0.8, overflow: 'hidden', alignItems: 'center' }}><Person id={id} team={team} width={big} /></View></Head>
      <Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {STARTERS.map((x) => <Tap key={x} accessibilityRole="radio" accessibilityState={{ checked: x === id }} accessibilityLabel={`Karakter ${x.slice(1)}`} onPress={() => setId(x)} style={{ width: w }}><Slot on={x === id} style={{ height: w * 0.86, overflow: 'hidden', alignItems: 'center', paddingHorizontal: 0, paddingBottom: 0, paddingTop: w * 0.06, backgroundColor: x === id ? C.card : undefined }}><Bust id={x} team={team} width={w - 6} height={w * 0.8} /></Slot></Tap>)}
        </View>
        <Btn label="Bu ben olayım" style={{ marginTop: 26 }} onPress={() => void save()} />
      </Body>
    </View>
  );
}

export default needHome(Avatar);
