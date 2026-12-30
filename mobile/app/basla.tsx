/** The first screen. A name is enough to begin; an address can come later. */
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { Lineup } from '@/scene/lineup';
import { C, F, S, useTheme } from '@/theme';
import { alpha } from '@/theme/color';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';

type Mode = 'guest' | 'register' | 'signin';

export function Field({ label, ...rest }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <T v="small" c={C.ink2}>{label}</T>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.ink3} maxFontSizeMultiplier={1.25} {...rest} style={[{ fontFamily: F.medium, fontSize: 17, color: C.ink, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, minHeight: 52, paddingHorizontal: 15 }, rest.style]} />
    </View>
  );
}

export default function Start() {
  const t = useTheme();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { startAsGuest, signIn, register } = useSession();
  const [mode, setMode] = useState<Mode>('guest');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const page = useRef<ScrollView>(null);
  // The field and the button stay in sight above the keyboard.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => page.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, []);
  const clean = name.trim();
  const ok = mode === 'signin' ? email.includes('@') && password.length >= 8 : mode === 'guest' ? clean.length >= 3 : clean.length >= 3 && email.includes('@') && password.length >= 8;
  const go = async () => {
    setBusy(true);
    setError('');
    useLeague.getState().clear();
    const r = mode === 'guest' ? await startAsGuest(clean) : mode === 'signin' ? await signIn(email, password) : await register(email, password, clean);
    setBusy(false);
    if (!r.ok) return setError(r.text);
    router.replace('/');
  };
  const swap = (m: Mode) => {
    setMode(m);
    setError('');
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.main }}>
      <ScrollView ref={page} bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flex: 1, paddingTop: top + 20, paddingHorizontal: S.edge + 4 }}>
          <T c={t.on} accessibilityRole="header" style={{ fontFamily: F.wide, fontSize: 58, lineHeight: 56, letterSpacing: -2.4 }}>Pit{'\n'}Wall</T>
          <T c={alpha('#FFFFFF', 0.86)} style={{ marginTop: 12, fontSize: 17, lineHeight: 24, maxWidth: 300 }}>Bir yarış takımı al. Her akşam aynı saatte, arkadaşlarına karşı yarış.</T>
          <Lineup scale={height < 700 ? 0.7 : 1} />
        </View>
        <View style={{ backgroundColor: C.sheet, paddingHorizontal: S.edge, paddingTop: 22, paddingBottom: bottom + 18, gap: 14 }}>
          {mode !== 'signin' && <Field label="Patronun adı" placeholder="Örneğin Berkay" value={name} onChangeText={setName} maxLength={16} autoCapitalize="words" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => ok && !busy && void go()} />}
          {mode !== 'guest' && <Field label="E-posta" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />}
          {mode !== 'guest' && <Field label="Şifre" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />}
          {error ? <T v="strong" c={C.bad} accessibilityLiveRegion="polite">{error}</T> : null}
          <Btn label={busy ? 'Açılıyor' : mode === 'signin' ? 'Giriş yap' : 'Takımımı seç'} disabled={!ok || busy} onPress={() => void go()} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 22 }}>
            {mode !== 'guest' && <Tap accessibilityLabel="Kayıt olmadan başla" onPress={() => swap('guest')} style={{ minHeight: 44, justifyContent: 'center' }}><T v="strong" c={t.ink}>Kayıtsız başla</T></Tap>}
            {mode !== 'register' && <Tap accessibilityLabel="E-posta ile hesap aç" onPress={() => swap('register')} style={{ minHeight: 44, justifyContent: 'center' }}><T v="strong" c={t.ink}>Hesap aç</T></Tap>}
            {mode !== 'signin' && <Tap accessibilityLabel="Hesabıma gir" onPress={() => swap('signin')} style={{ minHeight: 44, justifyContent: 'center' }}><T v="strong" c={t.ink}>Hesabım var</T></Tap>}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
