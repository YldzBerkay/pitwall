/** The gate: who are you, and where do you belong? */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useSession } from '@/store/session';
import { useLeague } from '@/store/league';
import { useTheme } from '@/theme';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';

export default function Gate() {
  const t = useTheme();
  const { token, home, current } = useSession();
  const view = useLeague((s) => s.view);
  const lost = useLeague((s) => s.lost);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!token) return;
    void useSession.getState().refresh().then((r) => {
      if (!r.ok) return setTrouble(r.text);
      const id = useSession.getState().current;
      if (id) void useLeague.getState().load(id);
    });
  }, [token, again]);
  if (!token) return <Redirect href="/basla" />;
  if (home && home.leagues.length === 0) return <Redirect href="/takim-sec" />;
  if (home && current && view?.id === current) return <Redirect href="/garaj" />;
  const text = trouble ?? lost;
  return (
    <View style={{ flex: 1, backgroundColor: t.main, justifyContent: 'center', padding: 32, gap: 18 }}>
      {text ? (
        <>
          <T v="h1" c={t.on}>Garaja ulaşamadık</T>
          <T c={t.onSoft}>{text}</T>
          <Btn label="Yeniden dene" kind="light" onPress={() => { setTrouble(null); useLeague.getState().clear(); setAgain((n) => n + 1); }} />
        </>
      ) : <T v="h1" c={t.on}>Garaj kapısı açılıyor</T>}
    </View>
  );
}
