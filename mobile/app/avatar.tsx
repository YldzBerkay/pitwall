/** Who stands in the garage? */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { post } from '@/api/client';
import { STARTERS, starterOf } from '@/scene/avatar';
import { LivePerson } from '@/scene/cast';
import { Bust } from '@/scene/portrait';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, S } from '@/theme';
import { Slot } from '@/ui/marks';
import { usePage } from '@/ui/layout';
import { Head, Page } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { say } from '@/ui/toast';
import { needHome } from '@/ui/need';

function Avatar() {
  const router = useRouter();
  const team = useLeague((s) => s.view?.me.key ?? null);
  const { home, refresh } = useSession();
  const [id, setId] = useState(starterOf(home?.avatar ?? null));
  const save = async () => {
    const r = await post('/me/avatar', { avatar: { id } });
    if (!r.ok) return say(r.text, 'bad');
    await refresh();
    router.back();
  };
  const page = usePage(false, 0.42);
  const n = page.wide ? 3 : 2;
  const w = (Math.min(page.body, 560) - S.edge * 2 - 14 * (n - 1)) / n - 0.5;
  const big = page.wide ? Math.min(page.head, (page.height - 60) * 0.86) : Math.min(page.head, 430);
  return (
      <Page pad share={0.42} head={<Head title="Karakterin" style={{ paddingBottom: 0, alignItems: 'stretch', justifyContent: 'space-between' }}><View style={{ marginHorizontal: -S.edge, height: page.wide ? page.height - 62 : big * 0.8, overflow: 'hidden', alignItems: 'center' }}><LivePerson id={id} team={team} frame={page.wide ? 'full' : 'half'} width={page.head} height={page.wide ? page.height - 62 : big * 0.8} /></View></Head>}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {STARTERS.map((x) => <Tap key={x} accessibilityRole="radio" accessibilityState={{ checked: x === id }} accessibilityLabel={`Karakter ${x.slice(1)}`} onPress={() => setId(x)} style={{ width: w }}><Slot on={x === id} style={{ height: w * 0.86, overflow: 'hidden', alignItems: 'center', paddingHorizontal: 0, paddingBottom: 0, paddingTop: w * 0.06, backgroundColor: x === id ? C.card : undefined }}><Bust id={x} team={team} width={w - 6} height={w * 0.8} /></Slot></Tap>)}
        </View>
        <Btn label="Bu ben olayım" style={{ marginTop: 26 }} onPress={() => void save()} />
      </Page>
  );
}

export default needHome(Avatar);
