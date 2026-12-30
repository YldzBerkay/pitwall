/**
 * A finished part, unwrapped: the board says what was expected, the shutter
 * goes up, the part lies on its trestles, and the figures are pushed in one
 * by one. Good news and bad news come the same way.
 */
import { useEffect, useState } from 'react';
import { Image, Modal, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { StatusBar } from 'expo-status-bar';
import Animated, { Easing, FadeIn, SlideInDown, SlideInRight, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { PART_LABEL, PHASES, SIDE_LABEL, need, phaseOf } from '@pitwall/shared';
import type { JobResult } from '@pitwall/shared';
import { haptic } from '@/lib/haptics';
import { ENGINEER_NAME } from '@/lib/next';
import { sfx } from '@/lib/sfx';
import { partStill } from '@/scene/part-still';
import { Person } from '@/scene/portrait';
import { useView } from '@/store/league';
import { useSession } from '@/store/session';
import { F, useTheme } from '@/theme';
import { Done, Thing } from '@/ui/board';
import { useLayout } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { EVEN, T } from '@/ui/text';

const CREAM = '#F4F2E6';
const SLATS = 11;

/** How large a loaded picture is; the browser tells it on the element, the phone in the event. */
function sizeOf(e: unknown): [number, number] {
  const x = e as { source?: { width: number; height: number } | null; target?: { naturalWidth?: number; naturalHeight?: number } };
  return x.source ? [x.source.width, x.source.height] : [x.target?.naturalWidth ?? 0, x.target?.naturalHeight ?? 0];
}

/** What Selin makes of it, in one or two sentences. */
export function verdict(r: JobResult): string {
  const more = r.gain! - r.expected!;
  const ratio = r.gain! / Math.max(1, r.expected!);
  const lean = r.lean ? ` Karakteri ${SIDE_LABEL[r.part!][r.lean > 0 ? 1 : 0].toLocaleLowerCase('tr')} yönüne kaydı.` : '';
  if (r.trust && r.trust[1] < 60) return `${more >= 0 ? 'İyi iş' : 'İdare eder'}, ama yolda denenmedi: sağlamlığı ${r.trust[1]}. Antrenmanda dene.`;
  if (r.approach === 'grey') return 'Kuralın kenarındayız. Üç yarış boyunca denetçiler bakabilir.';
  if (ratio >= 1.08) return `${more} puan fazla çıktı. Kimseye söyleme.${lean}`;
  if (ratio < 0.9) return `${-more} puan eksik. Olur böyle, sıradakine bakalım.`;
  return `Tam hesapladığımız gibi.${lean}`;
}

export function Reveal({ r, step, of, last, onNext, onAll }: { r: JobResult; step: number; of: number; last: boolean; onNext: () => void; onAll?: () => void }) {
  const v = useView();
  const t = useTheme();
  const l = useLayout();
  const calm = useSession((s) => s.settings.calm);
  const [open, setOpen] = useState(false);
  const up = useSharedValue(0);
  const fill = useSharedValue(0);
  const part = r.part!;
  const grown = r.to! > r.from!;
  const xp = v.me.car[part].xp;
  const now = v.me.car[part].level === r.to ? xp / need(r.to!) : 0.5;
  const before = grown ? Math.max(0.04, 1 - Math.max(0, r.gain! - xp) / need(r.from!)) : Math.max(0.02, now - r.gain! / need(r.to!));
  useEffect(() => { fill.value = before; }, [before, fill]);
  const lift = () => {
    if (open) return;
    setOpen(true);
    sfx.play('wrench');
    haptic.light();
    up.value = withTiming(1, { duration: calm ? 0 : 640, easing: Easing.bezier(0.5, 0, 0.2, 1) });
    fill.value = withDelay(calm ? 0 : 1500, withTiming(grown ? Math.max(0.03, now) : now, { duration: calm ? 0 : 700 }));
    setTimeout(() => { sfx.play('partFitted'); haptic.success(); }, calm ? 0 : 1250);
  };
  const wide = l.wide;
  const W = wide ? Math.min(l.width * 0.5, 430) : l.width;
  // board on the left and the door on the right when held sideways; one over the other when upright
  const bw = Math.min(wide ? W - 30 : W - 36, 400);
  const k = bw / 334;
  const top = Math.max(l.top, 10);
  const foot = wide ? 84 : 116;
  const boardTop = wide ? 58 : top + 58;
  const doorTop = wide ? 26 : boardTop + 171 * k * 1.06 + 22;
  const doorH = Math.max(170, l.height - doorTop - foot - Math.max(l.bottom, 8) - (wide ? 6 : 14));
  const dw = Math.min(wide ? l.width - W - l.right - 40 : W - 64, 420);
  const slat = doorH / SLATS;
  const door = useAnimatedStyle(() => ({ transform: [{ translateY: -up.value * (doorH - 10) }] }));
  const bar = useAnimatedStyle(() => ({ width: `${Math.max(2, Math.min(1, fill.value) * 100)}%` }));
  const still = partStill(v.me, part);
  const digits = [...String(r.gain)];
  const pw = 56 * k;
  const fresh = phaseOf(r.to!) > phaseOf(r.from!);
  // The part rests on its trestles whatever its shape: its picture is as tall as it turns out to be.
  const [shape, setShape] = useState(0.6);
  const room = { w: dw - 34, h: doorH * 0.56 };
  const pic = room.w * shape > room.h ? { w: room.h / shape, h: room.h } : { w: room.w, h: room.w * shape };
  const label = !open ? 'Kepengi aç' : last ? 'Arabaya tak' : 'Sıradakini aç';
  return (
    <Modal visible animationType={calm ? 'none' : 'fade'} statusBarTranslucent supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']} onRequestClose={() => (open ? onNext() : lift())}>
      <View style={{ flex: 1, backgroundColor: t.main, overflow: 'hidden' }}>
        <StatusBar style={t.on === '#FFFFFF' ? 'light' : 'dark'} hidden={wide} />
        <View style={{ position: 'absolute', left: l.left + 18, right: l.right + 10, top: wide ? 8 : top + 4, flexDirection: 'row', alignItems: 'center', height: 46, zIndex: 3 }}>
          <View style={{ flex: 1 }}><T c={t.on} accessibilityRole="header" style={{ fontFamily: F.sign, fontSize: 25, lineHeight: 28 }}>İŞ BİTTİ</T>{of > 1 ? <T c={t.on} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 18 }}>{step} / {of}</T> : null}</View>
          {onAll ? <Tap accessibilityLabel="Hepsini birden aç" onPress={onAll} style={{ height: 46, paddingHorizontal: 10, justifyContent: 'center' }}><T c={t.on} style={{ fontFamily: F.big, fontSize: 18, lineHeight: 22 }}>Hepsini aç</T></Tap> : null}
        </View>

        <View accessible accessibilityLabel={`${PART_LABEL[part]}, beklenen ${r.expected} gelişim puanı${open ? `, gelen ${r.gain}. ${grown ? `${r.to}. seviyeye çıktı` : `${r.to}. seviye`}` : ''}`} style={{ position: 'absolute', left: (wide ? l.left + (W - bw) / 2 : (W - bw) / 2) - 3 * k, top: boardTop, width: 340 * k, height: 172 * k, overflow: 'visible' }}>
          <View style={{ height: 172 * k, overflow: 'hidden' }}><Thing name="tabela" color={t.board} width={340 * k} height={275.6 * k} style={{ position: 'absolute', left: 0, bottom: 0 }} /></View>
          <View style={{ position: 'absolute', left: 24 * k, right: 22 * k, top: 11 * k, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T maxFontSizeMultiplier={1} c={CREAM} numberOfLines={1} style={{ fontFamily: F.sign, fontSize: 21 * k, lineHeight: 23 * k }}>{PART_LABEL[part].toLocaleUpperCase('tr')}</T>
            <T maxFontSizeMultiplier={1} c={CREAM} style={{ fontFamily: F.big, fontSize: 17 * k, lineHeight: 22 * k, textDecorationLine: open ? 'line-through' : 'none' }}>beklenen {r.expected}</T>
          </View>
          <View style={{ position: 'absolute', left: 21 * k, right: 12 * k, top: 36 * k, height: 78 * k, flexDirection: 'row', alignItems: 'center', gap: 3 * k, overflow: 'hidden' }}>
            {open && digits.map((d, i) => (
              <Animated.View key={i} entering={calm ? undefined : SlideInRight.duration(300).delay(720 + i * 170)}>
                <Thing name="plaka" color={t.tab} width={pw} height={pw * 1.385}><T c={t.onTab} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: 0, right: 0, top: pw * 0.06, textAlign: 'center', fontFamily: F.wide, fontSize: pw * 1.29, lineHeight: pw * 1.4 }}>{d}</T></Thing>
              </Animated.View>
            ))}
            <T maxFontSizeMultiplier={1} c={CREAM} style={{ fontFamily: F.big, fontSize: 18 * k, lineHeight: 20 * k, marginLeft: 6 * k, alignSelf: 'flex-end', marginBottom: 6 * k }}>{open ? 'gelişim\npuanı' : ''}</T>
          </View>
          <View style={{ position: 'absolute', left: 22 * k, right: 22 * k, top: 127 * k }}>
            <View style={{ height: 11 * k, borderRadius: 6 * k, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden' }}><Animated.View style={[{ height: 11 * k, backgroundColor: t.tab, borderRadius: 6 * k }, bar]} /></View>
            <T maxFontSizeMultiplier={1} c={CREAM} style={{ fontFamily: F.big, fontSize: 16 * k, lineHeight: 19 * k, marginTop: 3 * k }}>{open ? `${r.to}. seviye${v.me.car[part].level === r.to ? `, sıradakine ${Math.max(0, Math.ceil(need(r.to!) - xp))}` : ''}` : `${r.from}. seviye`}</T>
          </View>
          {open && grown ? <Animated.View entering={calm ? undefined : ZoomIn.duration(260).delay(1900)} style={{ position: 'absolute', right: -4 * k, top: 122 * k }}><Done text={`+${r.to! - r.from!} SEVİYE`} width={126 * k} style={{ transform: [{ rotate: '-4deg' }] }} /></Animated.View> : null}
        </View>

        <View style={{ position: 'absolute', left: wide ? W + l.left + 10 : (l.width - dw) / 2, top: doorTop, width: dw, height: doorH }}>
          <View style={{ flex: 1, backgroundColor: '#D9DED3', overflow: 'hidden', borderLeftWidth: 7, borderRightWidth: 7, borderColor: t.floor }}>
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '27%', backgroundColor: '#8E978C' }} />
            <Svg width={dw - 14} height={doorH} style={{ position: 'absolute', left: 0, top: 0 }}>{[0.31, 0.68].map((x) => { const X = (dw - 14) * x; const y = doorH * 0.65; const b = doorH * 0.93; return <Path key={x} d={`M${X - 9} ${y}L${X - 24} ${b}M${X + 9} ${y}L${X + 24} ${b}M${X - 34} ${y}H${X + 34}`} stroke="#C8462E" strokeWidth={8} strokeLinecap="round" fill="none" />; })}</Svg>
            {still && <Image source={still} resizeMode="contain" accessibilityLabel={PART_LABEL[part]} onLoad={(e) => { const [a, b] = sizeOf(e.nativeEvent); if (a && b) setShape(b / a); }} style={{ position: 'absolute', left: (dw - 14 - pic.w) / 2, width: pic.w, height: pic.h, top: doorH * 0.665 - pic.h }} />}
            <Animated.View style={[{ position: 'absolute', left: -1, right: -1, top: 0, height: doorH }, door]}>
              {Array.from({ length: SLATS }, (_, i) => <View key={i} style={{ height: slat, backgroundColor: '#A7AEB2', borderTopWidth: 2, borderTopColor: '#C9CFD3', borderBottomWidth: 2.5, borderBottomColor: '#6F777C' }} />)}
              <T center c="#737B80" numberOfLines={1} adjustsFontSizeToFit style={{ position: 'absolute', left: 14, right: 14, top: doorH * 0.42, fontFamily: F.sign, fontSize: 44, lineHeight: 52 }}>{PART_LABEL[part].toLocaleUpperCase('tr')}</T>
            </Animated.View>
          </View>
          <View style={{ position: 'absolute', left: -9, right: -9, top: -9, height: 19, borderRadius: 9, backgroundColor: '#A9B1B7' }}><View style={{ height: 6, marginHorizontal: 6, marginTop: 3, borderRadius: 3, backgroundColor: '#CDD3D7' }} /></View>
          {!open && <Tap accessibilityLabel="Kepengi aç" onPress={lift} style={{ position: 'absolute', left: 0, top: 0, width: dw, height: doorH }} />}
        </View>
        {open && !wide && <Animated.View entering={calm ? undefined : SlideInDown.duration(420).delay(500)} style={{ position: 'absolute', left: -34, bottom: foot + Math.max(l.bottom, 8) - 26, pointerEvents: 'none' }}><Person alive id="e1" team={v.me.key} width={150} /></Animated.View>}

        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.nav, borderTopWidth: 5, borderTopColor: '#A9B1B7', paddingLeft: l.left + 18, paddingRight: l.right + 14, height: foot + Math.max(l.bottom, 8), paddingTop: wide ? 11 : 18, flexDirection: 'row', gap: 14 }}>
          <Animated.View key={open ? 'a' : 'b'} entering={FadeIn.duration(260).delay(open && !calm ? 1500 : 0)} style={{ flex: 1 }}><T c="#FFFFFF" {...EVEN} style={{ fontFamily: F.big, fontSize: 18.5, lineHeight: 22 }}>{open ? `${ENGINEER_NAME}: ${fresh ? `Yeni evre: ${PHASES[phaseOf(r.to!) - 1]}. ` : ''}${verdict(r)}` : `${ENGINEER_NAME}: İçeriden iyi sesler geliyor. Sen aç.`}</T></Animated.View>
          <Tap feel="light" accessibilityLabel={label} onPress={open ? onNext : lift} style={{ height: 60, width: 148, borderRadius: 6, backgroundColor: t.tab, alignItems: 'center', justifyContent: 'center' }}><T c={t.onTab} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.say, fontSize: 23, lineHeight: 28 }}>{label}</T></Tap>
        </View>
      </View>
    </Modal>
  );
}
