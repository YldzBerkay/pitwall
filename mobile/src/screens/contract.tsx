/**
 * The contract, held up in front of the garage it is for: what they want,
 * what there is, and one line to sign. Whoever is new writes a name here, the
 * only thing the game asks for.
 */
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, SlideInRight, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { lastName, millions, seasonGoal, teamInfo } from '@pitwall/shared';
import type { Offer } from '@pitwall/shared';
import type { Peek } from '@/api/types';
import { haptic } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { NAMES, cleanName, takeSeat } from '@/lib/join';
import type { Founding } from '@/lib/join';
import { useSession } from '@/store/session';
import { C, F } from '@/theme';
import { contrast } from '@/theme/color';
import { useLayout } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { EVEN, T } from '@/ui/text';
import { when } from '@/ui/time';

const INK = '#1D3E9E';
/** The board over the door: the team's dark colour, and words that read on it. */
export function signColours(team: string): { bg: string; ink: string } {
  const t = teamInfo(team);
  const bg = contrast(t.primary, '#FFFFFF') >= 3.4 ? t.primary : t.secondary;
  return { bg, ink: bg === t.primary && contrast(t.primary, t.secondary) > 4.2 ? t.secondary : '#FFFFFF' };
}
const big = (s: string): string => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
const from = (n: number): string => (n === 3 || n === 4 || n === 5 ? '\u2019te' : n === 6 || n === 9 || n === 10 ? '\u2019da' : '\u2019de');

export function Contract({ offer, peek, found, others: had, onClose, onDone }: { offer: Offer; /** the league that opens with this signature */ found?: Founding; peek: Peek | null; /** a team that stays */ others: string | null; onClose: () => void; onDone: () => void }) {
  const l = useLayout();
  const info = teamInfo(offer.team);
  const board = signColours(offer.team);
  const { token, home } = useSession();
  const [name, setName] = useState(() => home?.profile.nicknameBase ?? NAMES[Date.now() % NAMES.length]);
  // As it was when the paper came up: once it is signed the account and the garages have changed.
  const [fresh] = useState(!token);
  const [others] = useState(had);
  const [state, setState] = useState<'open' | 'busy' | 'signed'>('open');
  const [error, setError] = useState('');
  const pen = useSharedValue(0);
  const [w, setW] = useState(0);
  const write = useAnimatedStyle(() => ({ width: pen.value * w }));
  useEffect(() => { setError(''); }, [name]);
  const seat = peek?.teams.find((x) => x.key === offer.team);
  const goal = seat?.goal ?? seasonGoal(info.expected);
  const clean = cleanName(name);
  const terms: [string, string][] = [
    ['Kasa', millions(seat?.money ?? info.money)],
    ['Lig', offer.league ? `${offer.league.name}, 11 takım, ${offer.league.humans} oyuncu` : found ? `${found.name}, sen kuruyorsun` : 'Yeni açılıyor, ilk oyuncu sensin'],
    ...(seat ? [['Sürücüler', seat.drivers.map((d) => lastName(d.name)).join(' ve ')] as [string, string]] : []),
    ['İlk yarış', offer.league ? big(when(offer.league.raceAt)) : found ? `Her gün ${found.raceHour}.00` : 'Lig açılınca belli olur'],
  ];
  const sign = async () => {
    if (state !== 'open' || clean.length < 3) return;
    setState('busy');
    haptic.press();
    sfx.play('imza');
    pen.value = withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) });
    const wrong = await takeSeat({ team: offer.team, code: offer.league?.code, name: clean, found });
    if (wrong) {
      pen.value = withTiming(0, { duration: 200 });
      setState('open');
      return setError(wrong);
    }
    setState('signed');
    setTimeout(onDone, 700);
  };
  const side = l.wide ? Math.min(430, l.width * 0.54) : 0;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[StyleSheet.absoluteFill, l.wide ? { flexDirection: 'row', justifyContent: 'flex-end' } : { justifyContent: 'flex-end' }]}>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,11,12,0.2)' }]}><Pressable accessibilityLabel="Sözleşmeyi kapat" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
      <Animated.View entering={(l.wide ? SlideInRight : SlideInDown).duration(300).easing(Easing.out(Easing.cubic))} accessibilityViewIsModal style={{ backgroundColor: C.paper, ...(l.wide ? { width: side + l.right, height: '100%' as const } : { maxHeight: l.height * 0.72 }) }}>
        <View style={{ height: l.wide ? 52 : 60, backgroundColor: board.bg, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8 + l.right }}>
          <T c={board.ink} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, fontFamily: F.sign, fontSize: 32, lineHeight: 40, paddingTop: 4 }}>{info.name.toUpperCase()}</T>
          <Tap accessibilityLabel="Kapat" onPress={onClose} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><X size={25} color={board.ink} strokeWidth={3} /></Tap>
        </View>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingRight: 20 + l.right, paddingTop: l.wide ? 14 : 18, paddingBottom: Math.max(l.bottom, 14) + 8 }}>
          <T {...EVEN} style={{ fontFamily: F.say, fontSize: 27, lineHeight: 31 }}>{goal === 1 ? 'Senden şampiyonluk istiyorlar.' : `Senden sezonu ilk ${goal}${from(goal)} bitirmeni istiyorlar.`}</T>
          <View style={{ marginTop: 14, gap: 7 }}>
            {terms.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'baseline' }}><T c="#4E595E" style={{ width: 92, fontFamily: F.lean, fontSize: 17.5, lineHeight: 24 }}>{k}</T><T style={{ flex: 1, fontFamily: F.big, fontSize: 19.5, lineHeight: 24 }}>{v}</T></View>)}
          </View>
          {others ? <T c="#4E595E" style={{ marginTop: 12, fontFamily: F.lean, fontSize: 17, lineHeight: 22 }}>{others} da sende kalır, ikisini birden yönetirsin.</T> : null}
          {fresh && state === 'open' && (
            <View style={{ marginTop: 14 }}>
              <T c="#4E595E" style={{ fontFamily: F.lean, fontSize: 16.5, lineHeight: 21 }}>Padokta adın</T>
              <TextInput accessibilityLabel="Padokta adın" value={name} onChangeText={setName} maxLength={16} autoCapitalize="words" autoCorrect={false} selectTextOnFocus returnKeyType="done" maxFontSizeMultiplier={1.2} style={{ height: 46, borderBottomWidth: 2, borderBottomColor: '#9AA5A9', padding: 0, fontFamily: F.say, fontSize: 24, color: C.ink }} />
            </View>
          )}
          {error ? <T c={C.bad} accessibilityLiveRegion="polite" style={{ marginTop: 10, fontFamily: F.big, fontSize: 17, lineHeight: 22 }}>{error}</T> : null}
          <Tap feel="none" accessibilityLabel={`Sözleşmeyi ${clean} olarak imzala`} disabled={state !== 'open' || clean.length < 3} onPress={() => void sign()} style={{ marginTop: 8, height: 92, justifyContent: 'flex-end' }}>
            <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 56, justifyContent: 'flex-end', borderBottomWidth: 2, borderBottomColor: C.ink }}>
              {state === 'open' ? <T c={clean.length < 3 ? '#6C777C' : INK} style={{ fontFamily: F.say, fontSize: 23, lineHeight: 28, marginBottom: 5 }}>{clean.length < 3 ? 'Önce adını yaz' : 'İmzalamak için dokun'}</T> : null}
              <Animated.View style={[{ position: 'absolute', left: 0, bottom: 2, height: 52, overflow: 'hidden' }, write]}><T c={INK} numberOfLines={1} style={{ width: Math.max(w, 1), fontFamily: F.say, fontSize: 36, lineHeight: 50, letterSpacing: -1.6, transform: [{ skewX: '-16deg' }, { rotate: '-2.5deg' }], marginLeft: 12 }}>{clean}</T></Animated.View>
            </View>
            <T c="#4E595E" numberOfLines={1} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 20, marginTop: 4 }}>{state === 'signed' ? 'Hayırlı olsun. Garajın açılıyor.' : `${clean || '...'}, takım patronu`}</T>
          </Tap>
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}
