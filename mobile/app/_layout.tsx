import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { LogBox, Platform, StatusBar as Bar, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { finishOpenPurchases } from '@/lib/iap';
import { holdScreen } from '@/lib/turn';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, ThemeContext, themeOf } from '@/theme';
import { Toasts, say } from '@/ui/toast';

// The browser balances lines only when asked in its own words.
if (Platform.OS === 'web' && typeof document !== 'undefined') document.head.appendChild(document.createElement('style')).textContent = '[data-denge]{text-wrap:balance}';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Development only: warnings stay in the terminal and do not cover the tab bar. Errors still show.
LogBox.ignoreAllLogs();

export default function Root() {
  const [fonts, broken] = useFonts({
    'Archivo-WideBlack': require('../assets/fonts/Archivo-Wide-Black.ttf'), 'Archivo-WideBold': require('../assets/fonts/Archivo-Wide-Bold.ttf'), 'Archivo-TextRegular': require('../assets/fonts/Archivo-Text-Regular.ttf'),
    'Archivo-TextMedium': require('../assets/fonts/Archivo-Text-Medium.ttf'), 'Archivo-TextBold': require('../assets/fonts/Archivo-Text-Bold.ttf'), 'Archivo-TightMedium': require('../assets/fonts/Archivo-Tight-Medium.ttf'), 'Archivo-TightBold': require('../assets/fonts/Archivo-Tight-Bold.ttf'),
    'Shoulders-Medium': require('../assets/fonts/Shoulders-Medium.ttf'), 'Shoulders-Bold': require('../assets/fonts/Shoulders-Bold.ttf'), 'Shoulders-Black': require('../assets/fonts/Shoulders-Black.ttf'), 'NoBills-ExtraBold': require('../assets/fonts/NoBills-ExtraBold.ttf'),
  });
  const ready = useSession((s) => s.ready);
  const token = useSession((s) => s.token);
  const turn = useSession((s) => s.settings.turn);
  useEffect(() => { if (ready) void holdScreen(turn); }, [ready, turn]);
  const team = useLeague((s) => s.view?.me.key ?? null);
  const theme = themeOf(team);
  const { width, height } = useWindowDimensions();
  const side = width > height && height < 500;
  const path = usePathname();
  // The system hides the clock while an iPhone lies on its side and forgets to bring it back; it only listens once the turn is over.
  useEffect(() => {
    if (side || Platform.OS !== 'ios') return;
    const timer = setTimeout(() => { Bar.setHidden(true); Bar.setHidden(false, 'fade'); }, 700);
    return () => clearTimeout(timer);
  }, [side, path]);
  const up = ready && (fonts || !!broken);
  useEffect(() => { if (up) void SplashScreen.hideAsync().catch(() => undefined); }, [up]);
  // A purchase that was paid while the phone died is settled at the next start.
  useEffect(() => { if (token) void finishOpenPurchases().then((j) => { if (j !== null) useSession.getState().setJeton(j); }); }, [token]);
  // One of several teams is gone: say it. With none left, the team page says it.
  const gone = useSession((s) => s.dropped && (s.home?.leagues.length ?? 0) > 0);
  useEffect(() => {
    if (!gone) return;
    useSession.setState({ dropped: false });
    say('Bir takımına dört gün uğramadın, koltuğuna bot oturdu.', 'bad');
  }, [gone]);
  if (!up) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.sheet }}>
      <SafeAreaProvider>
        <ThemeContext.Provider value={theme}>
          <StatusBar style={theme.on === '#FFFFFF' ? 'light' : 'dark'} hidden={side} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.sheet }, animation: 'slide_from_right' }}>
            <Stack.Screen name="index" options={{ animation: 'none' }} />
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="basla" options={{ animation: 'fade' }} />
            <Stack.Screen name="deneme" options={{ animation: 'fade', gestureEnabled: false }} />
            {/* Never as a modal: iOS would take the rest of the app off the screen, and it would not hear the phone being turned. */}
            <Stack.Screen name="toren" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="canli" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="sonuc" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="magaza" options={{ animation: 'slide_from_bottom' }} />
          </Stack>
          <Toasts />
        </ThemeContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
