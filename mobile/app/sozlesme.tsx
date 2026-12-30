/** The only thing the game asks for before it begins: a name under a contract. */
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft } from 'lucide-react-native';
import { lastName, money, seasonGoal, teamInfo, trackOf } from '@pitwall/shared';
import { get, post } from '@/api/client';
import type { Peek } from '@/api/types';
import { CAR_STILL } from '@/scene/assets';
import { useLeague } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, F, S, ThemeContext, themeOf } from '@/theme';
import { useLayout } from '@/ui/layout';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { Field } from './basla';

const NAMES = ['Geç Fren', 'Son Viraj', 'Taze Lastik', 'Sessiz Telsiz', 'Mor Sektör', 'Temiz Hava', 'Erken Pit', 'Kuru Hat', 'Beşinci Işık', 'Uzun Düzlük', 'Çift Duruş', 'Kerb Ustası', 'İlk Cep', 'Damalı', 'Yağmur Usta', 'Gece Vardiyası'];

export default function Contract() {
  const router = useRouter();
  const l = useLayout();
  const { team = 'erguvan', code } = useLocalSearchParams<{ team?: string; code?: string }>();
  const { token, startAsGuest } = useSession();
  const [name, setName] = useState(() => NAMES[Date.now() % NAMES.length]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const info = teamInfo(team);
  const t = themeOf(team);
  const [peek, setPeek] = useState<Peek | null>(null);
  useEffect(() => { if (code) void get<Peek>(`/league/peek?code=${code}`).then((r) => r.ok && setPeek(r.data)); }, [code]);
  const seat = peek?.teams.find((x) => x.key === team);
  const goal = seat?.goal ?? seasonGoal(info.expected);
  const terms: [string, string][] = [
    ['Lig', peek ? `${peek.name}, ${peek.teams.filter((x) => !x.free).length} kişi` : 'Yeni açılıyor, ilk koltuk senin'],
    ['Hedef', goal === 1 ? 'şampiyonluk' : `sezonu ilk ${goal} içinde bitirmek`],
    ['Kasa', money(seat?.money ?? info.money)],
    ...(peek ? [['İlk yarışın', `${trackOf(peek.track).country}, ${span(peek.raceAt - serverNow())} sonra`] as [string, string]] : []),
    ...(seat ? [['Sürücülerin', seat.drivers.map((d) => `${lastName(d.name)} ${d.overall}`).join(' ve ')] as [string, string]] : []),
  ];
  const clean = name.trim().replace(/\s+/g, ' ');
  const sign = async () => {
    setBusy(true);
    setError('');
    if (!useSession.getState().token) {
      useLeague.getState().clear();
      const r = await startAsGuest(clean);
      if (!r.ok) {
        setBusy(false);
        return setError(r.text);
      }
    }
    const zone = -new Date().getTimezoneOffset();
    const r = code ? await post<{ id: string }>('/league/join', { code, team }) : await post<{ id: string }>('/league/quick', { team, utcOffset: zone });
    if (!r.ok) {
      setBusy(false);
      return setError(r.text);
    }
    useSession.getState().open(r.data.id);
    await useSession.getState().refresh();
    useSession.getState().open(r.data.id);
    await useLeague.getState().load(r.data.id);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/garaj');
  };
  if (token && !busy) return <Redirect href="/" />;
  const paper = (
    <View style={{ backgroundColor: C.card, borderRadius: 4, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 22, transform: [{ rotate: '-0.7deg' }] }}>
      <T v="h1">Sözleşme</T>
      <T style={{ marginTop: 8, fontSize: 15.5, lineHeight: 21.5 }}>{info.name}, {info.city}. Aşağıda imzası olan kişi bugünden itibaren takımın patronudur.</T>
      <View style={{ marginTop: 8 }}>
        {terms.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 5, borderTopWidth: 1, borderTopColor: C.line }}><T v="small" c={C.ink2} style={{ width: 88, fontSize: 14 }}>{k}</T><T v="strong" style={{ flex: 1 }}>{v}</T></View>)}
      </View>
      <View style={{ height: 58, justifyContent: 'flex-end', borderBottomWidth: 2, borderBottomColor: C.ink }}>
        <T c={t.ink} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.wide, fontSize: 32, lineHeight: 40, letterSpacing: -1.2, transform: [{ skewX: '-14deg' }, { rotate: '-3deg' }], marginLeft: 10, marginBottom: 4 }}>{clean || ' '}</T>
      </View>
      <T v="small" c={C.ink2} style={{ marginTop: 6 }}>İmza</T>
    </View>
  );
  const form = (
    <View style={{ gap: 14 }}>
      <View style={{ backgroundColor: C.sheet, borderRadius: 12, padding: 14, gap: 12 }}>
        <Field label="Padokta adın" value={name} onChangeText={setName} maxLength={16} autoCapitalize="words" autoCorrect={false} selectTextOnFocus returnKeyType="done" onSubmitEditing={() => clean.length >= 3 && !busy && void sign()} />
        {error ? <T v="strong" c={C.bad} accessibilityLiveRegion="polite">{error}</T> : null}
        <Btn label={busy ? 'Garaj açılıyor' : 'İmzala ve garaja gir'} disabled={busy || clean.length < 3} onPress={() => void sign()} />
      </View>
      <T c={t.on} v="small" style={{ fontSize: 14 }}>E-posta gerekmez. Takımını başka telefona taşımak istersen sonra ayarlardan bağlarsın.</T>
    </View>
  );
  return (
    <ThemeContext.Provider value={t}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.main }}>
        <StatusBar style={t.on === '#FFFFFF' ? 'light' : 'dark'} />
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: l.top + 6, paddingBottom: l.bottom + 16, paddingLeft: Math.max(S.edge, l.left), paddingRight: Math.max(S.edge, l.right) }}>
          <Tap accessibilityLabel="Geri" onPress={() => router.back()} style={{ width: 44, height: 40, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={27} color={t.on} strokeWidth={2.4} /></Tap>
          {l.wide ? <View style={{ flex: 1, flexDirection: 'row', gap: 26, alignItems: 'flex-start' }}><View style={{ flex: 1.15 }}>{paper}</View><View style={{ flex: 1 }}>{form}</View></View> : (
            <>
              {CAR_STILL[team] && <Image source={CAR_STILL[team]} resizeMode="contain" style={{ width: l.width + 20, height: Math.min(l.width * 0.42, l.height * 0.15), marginLeft: -30, marginTop: -8, marginBottom: 2 }} />}
              {paper}
              <View style={{ marginTop: 'auto', paddingTop: 22 }}>{form}</View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemeContext.Provider>
  );
}
