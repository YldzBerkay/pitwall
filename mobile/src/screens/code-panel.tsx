/**
 * A friend's code, hung up letter by letter like figures on a pit board. The
 * sixth letter looks the league up by itself; a whole pasted message will do
 * too. What comes next is not a page but the lane itself: that league's empty
 * garages.
 */
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';
import Animated, { Easing, FadeIn, FadeOut, SlideInDown, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { get } from '@/api/client';
import type { Peek } from '@/api/types';
import { haptic } from '@/lib/haptics';
import { sfx } from '@/lib/sfx';
import { useSession } from '@/store/session';
import { C, F, ThemeContext, themeOf } from '@/theme';
import { Plate } from '@/ui/board';
import { useLayout } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';

const LENGTH = 6;
/** The code out of whatever was typed or pasted: the last word of six capitals and figures, or simply what fits. */
export const codeIn = (text: string): string => {
  const whole = text.toUpperCase().replace(/İ/g, 'I');
  const words = whole.match(/\b[A-Z0-9]{6}\b/g);
  return whole.trim().length > LENGTH && words ? words[words.length - 1] : whole.replace(/[^A-Z0-9]/g, '').slice(0, LENGTH);
};

export function CodePanel({ onClose, onFound }: { onClose: () => void; onFound: (p: Peek) => void }) {
  const l = useLayout();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = useRef<TextInput>(null);
  const mine = useSession((s) => s.home?.leagues);
  const shake = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const tell = useRef(onFound);
  useEffect(() => { tell.current = onFound; });
  const type = (text: string) => {
    const next = codeIn(text);
    if (next.length > code.length) { haptic.rigid(); sfx.play('levha'); }
    setError('');
    setCode(next);
  };
  useEffect(() => {
    if (code.length !== LENGTH) return;
    let on = true;
    const wrong = (text: string) => {
      setBusy(false);
      setError(text);
      haptic.light();
      shake.value = withSequence(withTiming(-9, { duration: 50 }), withTiming(8, { duration: 70 }), withTiming(-5, { duration: 70 }), withTiming(0, { duration: 70 }));
    };
    if (mine?.some((c) => c.code === code)) return wrong('Bu ligde zaten bir takımın var.');
    setBusy(true);
    void get<Peek>(`/league/peek?code=${code}`).then((r) => {
      if (!on) return;
      if (!r.ok) return wrong(r.status === 404 ? 'Bu kodla bir lig yok. Harflere bir daha bak.' : r.text);
      if (!r.data.teams.some((t) => t.free)) return wrong(`${r.data.name} dolu, boş garaj kalmamış.`);
      tell.current(r.data);
    });
    return () => { on = false; };
  }, [code, mine, shake]);
  const w = Math.min(l.wide ? 46 : 52, (Math.min(l.width, 460) - 40 - 5 * 7) / LENGTH);
  return (
    <ThemeContext.Provider value={themeOf('kestrel')}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,11,12,0.45)' }]}><Pressable accessibilityLabel="Kapat" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
        <Animated.View entering={SlideInDown.duration(280).easing(Easing.out(Easing.cubic))} accessibilityViewIsModal style={{ backgroundColor: '#1F282C', borderTopWidth: 4, borderTopColor: '#8E969C', paddingLeft: 20 + l.left, paddingRight: 20 + l.right, paddingTop: l.wide ? 8 : 16, paddingBottom: Math.max(l.bottom, 14) + (l.wide ? 0 : 8) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T c="#FFFFFF" accessibilityRole="header" style={{ fontFamily: F.say, fontSize: l.wide ? 22 : 27, lineHeight: l.wide ? 26 : 32 }}>Arkadaşının ligi</T>
            <Tap accessibilityLabel="Kapat" onPress={onClose} style={{ width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' }}><X size={25} color="#FFFFFF" strokeWidth={2.8} /></Tap>
          </View>
          <Pressable accessible={false} onPress={() => field.current?.focus()}>
            <Animated.View style={[{ flexDirection: 'row', gap: 7, marginTop: l.wide ? 4 : 12 }, move]}>
              {Array.from({ length: LENGTH }, (_, i) => (
                <View key={i} style={{ width: w, height: w * 1.385 }}>
                  {code[i] ? <Plate ch={code[i]} w={w} push /> : <View style={{ flex: 1, borderRadius: 5, borderWidth: 2, borderColor: i === code.length ? '#FFFFFF' : '#55636A', backgroundColor: '#161D20' }} />}
                </View>
              ))}
            </Animated.View>
            {/* The field itself lies unseen over the plates, so that a long press still offers to paste. */}
            <TextInput ref={field} accessibilityLabel="Lig kodu, altı harf" value={code} onChangeText={type} autoFocus autoCapitalize="characters" autoCorrect={false} autoComplete="off" spellCheck={false} caretHidden returnKeyType="done" style={[StyleSheet.absoluteFill, { opacity: 0.02, color: 'transparent', fontSize: 20 }]} />
          </Pressable>
          <T c={error ? '#FFB4A6' : C.laneInk2} accessibilityLiveRegion="polite" style={{ marginTop: 12, minHeight: 24, fontFamily: error ? F.big : F.lean, fontSize: 18, lineHeight: 23 }}>{error || (busy ? 'Lig aranıyor' : 'Altı harfli kodu yaz ya da gelen mesajı yapıştır.')}</T>
        </Animated.View>
      </KeyboardAvoidingView>
    </ThemeContext.Provider>
  );
}
