/** The first screen: a pit lane, five lights, and a team that wants a boss. Choosing comes first, the name later. */
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { num, teamInfo } from '@pitwall/shared';
import { get } from '@/api/client';
import { FIRST, TitleScene } from '@/scene/title';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, F, ThemeContext, themeOf } from '@/theme';
import { useLayout } from '@/ui/layout';
import { Paint } from '@/ui/marks';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';

export function Field({ label, ...rest }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <T v="small" c={C.ink2}>{label}</T>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.ink3} maxFontSizeMultiplier={1.25} {...rest} style={[{ fontFamily: F.medium, fontSize: 17, color: C.ink, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, minHeight: 52, paddingHorizontal: 15 }, rest.style]} />
    </View>
  );
}

/** The name of the game, parked in its grid slot. */
export function Logo({ size }: { size: number }) {
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: size * 0.26, paddingTop: size * 0.2, paddingBottom: size * 0.05 }}>
      <Paint color="#FFFFFF" w={Math.max(3, size * 0.07)} />
      <T c="#FFFFFF" accessibilityRole="header" style={{ fontFamily: F.wide, fontSize: size, lineHeight: size * 1.08}}>Pit Wall</T>
    </View>
  );
}

export default function Start() {
  const router = useRouter();
  const l = useLayout();
  const { signIn } = useSession();
  const [team, setTeam] = useState(FIRST);
  const [ask, setAsk] = useState<'code' | 'account' | null>(null);
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [crowd, setCrowd] = useState(0);
  const t = themeOf(team);
  // Said only when it is worth saying: a number of three would empty the room.
  useEffect(() => { void get<{ managers: number }>('/crowd').then((r) => { if (r.ok) setCrowd(r.data.managers); }); }, []);
  const enter = async () => {
    setBusy(true);
    setError('');
    useLeague.getState().clear();
    const r = await signIn(email, password);
    setBusy(false);
    if (!r.ok) return setError(r.text);
    setAsk(null);
    router.replace('/');
  };
  // The account of this phone comes back by itself; only a phone without one goes on as somebody new.
  const { secret, guest } = useSession();
  const play = async () => {
    if (!secret || !guest) return router.push('/lobi');
    setBusy(true);
    const r = await useSession.getState().startAsGuest(guest);
    setBusy(false);
    if (!r.ok) return say(r.text, 'bad');
    router.replace('/');
  };
  const link = (label: string, go: () => void) => <Tap accessibilityLabel={label} onPress={go} style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}><T c="#FFFFFF" style={{ fontFamily: F.big, fontSize: 18.5, lineHeight: 23 }}>{label}</T></Tap>;
  const words = (
    <View style={{ gap: l.wide ? 10 : 9 }}>
      <Logo size={l.wide ? Math.min(58, l.width * 0.066) : Math.min(62, l.width * 0.158)} />
      <T c="#FFFFFF" style={{ fontFamily: F.big, fontSize: l.wide ? 19 : 21.5, lineHeight: l.wide ? 23 : 26, maxWidth: l.wide ? 300 : 330 }}>Takımını al. Her akşam 21.00{'\u2019'}de arkadaşlarına karşı yarış.</T>
      {crowd >= 20 && <T c="#FFFFFF" style={{ fontFamily: F.bold, fontSize: 15 }}>Şu an {num(crowd)} patron ızgarada</T>}
    </View>
  );
  const buttons = (
    <View style={{ gap: 4 }}>
      <Animated.View key={team} entering={FadeInUp.duration(260)}><T c="#FFFFFF" style={{ fontFamily: F.wideBold, fontSize: 19.5, lineHeight: 23, marginBottom: 8 }}>{teamInfo(team).name} patron arıyor</T></Animated.View>
      <Btn label="Oyna" note={guest ? `${guest} olarak` : undefined} disabled={busy} onPress={() => void play()} kind={t.btn === t.main ? 'main' : 'light'} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: l.wide ? 2 : 8 }}>{link('Deneme yarışı', () => router.push('/deneme'))}{link('Kodum var', () => setAsk('code'))}{link('Hesabım var', () => setAsk('account'))}</View>
    </View>
  );
  return (
    <ThemeContext.Provider value={t}>
      <View style={{ flex: 1, backgroundColor: t.night }}>
        <StatusBar style="light" />
        <TitleScene hold={ask !== null} onTeam={setTeam} />
        {l.wide ? (
          <>
            <View style={{ position: 'absolute', left: Math.max(l.left, 24) + 8, top: Math.max(l.top, 22) + 4 }}>{words}</View>
            <View style={{ position: 'absolute', right: Math.max(l.right, 24), bottom: Math.max(l.bottom, 14), width: Math.min(320, l.width * 0.36) }}>{buttons}</View>
          </>
        ) : (
          <>
            <View style={{ position: 'absolute', left: 20, right: 20, top: l.top + 8 }}>{words}</View>
            <View style={{ position: 'absolute', left: 20, right: 20, bottom: Math.max(l.bottom - 8, 10) }}>{buttons}</View>
          </>
        )}
        <Sheet open={ask === 'code'} onClose={() => setAsk(null)} title="Lig kodu" note="Arkadaşının paylaştığı altı harf." foot={<Btn label="Ligi bul" disabled={code.trim().length !== 6} onPress={() => { setAsk(null); router.push({ pathname: '/takim-sec', params: { code: code.trim().toUpperCase() } }); }} />}>
          <Field label="Kod" value={code} onChangeText={(x) => setCode(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} autoFocus maxLength={6} style={{ fontFamily: F.wide, fontSize: 29.5, letterSpacing: 3, minHeight: 62 }} />
        </Sheet>
        <Sheet open={ask === 'account'} onClose={() => setAsk(null)} title="Tekrar hoş geldin" note="Bağladığın e-posta ve şifreyle takımların geri gelir." foot={<Btn label={busy ? 'Açılıyor' : 'Garaja dön'} disabled={busy || !email.includes('@') || password.length < 8} onPress={() => void enter()} />}>
          <View style={{ gap: 14 }}>
            <Field label="E-posta" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Field label="Şifre" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
            {error ? <T v="strong" c={C.bad} accessibilityLiveRegion="polite">{error}</T> : null}
          </View>
        </Sheet>
      </View>
    </ThemeContext.Provider>
  );
}
