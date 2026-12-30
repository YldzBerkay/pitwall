import { useEffect } from 'react';
import { Redirect, Tabs, useRouter, useSegments } from 'expo-router';
import { AppState, View } from 'react-native';
import { PLACES, PlaceBar } from '@/ui/bar';
import { useLeague } from '@/store/league';
import { useOpen } from '@/store/open';
import { serverNow, useSession } from '@/store/session';
import { useDesk } from '@/screens/desk-store';
import { worthALook } from '@/screens/market-strip';
import { StageLayer } from '@/screens/stage-layer';
import { TeamsSheet } from '@/screens/teams';
import { C } from '@/theme';
import { useLayout } from '@/ui/layout';
import { TopCap } from '@/ui/screen';

function Bar({ state, navigation }: { state: { index: number; routes: { key: string; name: string }[] }; navigation: { emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean }; navigate: (name: string) => void } }) {
  const live = useLeague((s) => s.view?.step === 2);
  const fresh = useLeague((s) => !!s.view && worthALook(s.view, serverNow()));
  const here = state.routes[state.index]?.name ?? 'garaj';
  return (
    <PlaceBar
      here={here} live={live} fresh={fresh}
      onGo={(name) => {
        const route = state.routes.find((r) => r.name === name);
        if (!route) return;
        const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (here !== name && !e.defaultPrevented) navigation.navigate(name);
      }}
    />
  );
}

/** Looks again when something was due, when the app comes back, and once a minute. */
function useFresh(): void {
  const id = useSession((s) => s.current);
  const view = useLeague((s) => s.view);
  useEffect(() => { if (id) void useLeague.getState().load(id, true); }, [id]);
  // So that the lobby has its offers ready when one walks out of the garage.
  useEffect(() => { void useOpen.getState().load(); }, []);
  useEffect(() => {
    if (!id || !view) return;
    const now = Date.now() + useSession.getState().drift;
    const r = view.rounds[view.round - 1];
    const due = [...view.me.jobs.map((j) => j.endsAt), r.qualiAt, r.raceAt, r.endAt, ...r.practice, view.nextSeasonAt ?? 0, view.marketAt ?? 0].filter((x) => x > now);
    const wait = Math.min(60_000, ...due.map((x) => x - now + 900));
    const timer = setTimeout(() => void useLeague.getState().load(id, true), Math.max(1500, wait));
    return () => clearTimeout(timer);
  }, [id, view]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void useSession.getState().refresh();
      const now = useSession.getState().current;
      if (now) void useLeague.getState().load(now, true);
    });
    return () => sub.remove();
  }, []);
}

export default function Layout() {
  const view = useLeague((s) => s.view);
  const token = useSession((s) => s.token);
  const tab = (useSegments() as string[])[1];
  const { wide } = useLayout();
  const router = useRouter();
  const teams = useDesk((s) => s.teams);
  useFresh();
  if (!token || !view) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1 }}>
      <Tabs screenOptions={{ headerShown: false, tabBarPosition: wide ? 'left' : 'bottom', sceneStyle: { backgroundColor: C.sheet } }} tabBar={(p) => <Bar {...(p as unknown as Parameters<typeof Bar>[0])} />}>
        {PLACES.map((x) => <Tabs.Screen key={x.name} name={x.name} />)}
      </Tabs>
      <StageLayer tab={tab} />
      {!wide && <TopCap split={tab === 'kadro'} />}
      <TeamsSheet open={teams} onClose={() => useDesk.setState({ teams: false })} onEntered={() => router.navigate('/garaj')} />
    </View>
  );
}
