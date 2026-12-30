/**
 * Screens can be opened from outside: a reminder, a link, a page that was
 * reloaded. These gates fetch what a screen stands on before it is drawn.
 */
import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { useTheme } from '@/theme';
import { Btn } from './tap';
import { T } from './text';

function Wait({ text, again }: { text: string | null; again: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.main, justifyContent: 'center', padding: 28, gap: 16 }}>
      <T v="h1" c={t.on}>{text ? 'Garaja ulaşamadık' : 'Garaj kapısı açılıyor'}</T>
      {text ? <><T c={t.on}>{text}</T><Btn label="Yeniden dene" kind="light" onPress={again} /></> : null}
    </View>
  );
}

/** For screens that show the account. */
export function needHome<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
  return function Gate(props: P) {
    const { token, home } = useSession();
    const [trouble, setTrouble] = useState<string | null>(null);
    const [n, setN] = useState(0);
    useEffect(() => { if (token && !home) void useSession.getState().refresh().then((r) => { if (!r.ok) setTrouble(r.text); }); }, [token, home, n]);
    if (!token) return <Redirect href="/basla" />;
    return home ? <Screen {...props} /> : <Wait text={trouble} again={() => { setTrouble(null); setN(n + 1); }} />;
  };
}

/** For screens inside a league. */
export function needLeague<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
  return needHome(function Gate(props: P) {
    const current = useSession((s) => s.current);
    const { view, lost, load } = useLeague();
    useEffect(() => { if (current && !view) void load(current); }, [current, view, load]);
    if (!current) return <Redirect href="/" />;
    return view ? <Screen {...props} /> : <Wait text={lost} again={() => void load(current)} />;
  });
}
