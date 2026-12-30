/** A sheet for one decision. Upright it comes up from the bottom; sideways from the right, as tall as the screen, so the scene on the left stays in sight. Tapping beside it or going back closes it. */
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, SlideInDown, SlideInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { C, S } from '@/theme';
import { ColumnContext, useLayout } from './layout';
import { Tap } from './tap';
import { T } from './text';
import type { ReactNode } from 'react';

export function Sheet({ open, onClose, title, note, children, foot }: { open: boolean; onClose: () => void; title?: string; note?: string; children?: ReactNode; foot?: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const l = useLayout();
  const w = l.wide ? Math.min(460, l.width * 0.56) : Math.min(620, l.width);
  const box = l.wide
    ? { width: w + l.right, height: '100%' as const, paddingRight: l.right, backgroundColor: C.sheet, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 }
    : { maxHeight: height * 0.88, backgroundColor: C.sheet, borderTopLeftRadius: 20, borderTopRightRadius: 20, width: '100%' as const, maxWidth: 620, alignSelf: 'center' as const };
  return (
    <Modal supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']} visible={open} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={l.wide ? { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' } : { flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View entering={FadeIn.duration(140)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,12,14,0.55)' }]}>
          <Pressable accessibilityLabel="Kapat" style={{ flex: 1 }} onPress={onClose} />
        </Animated.View>
        <Animated.View entering={l.wide ? SlideInRight.duration(230) : SlideInDown.duration(230)} accessibilityViewIsModal style={box}>
          <ColumnContext.Provider value={{ side: 'body', width: w }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: S.edge, paddingTop: 18, gap: 12 }}>
            <View style={{ flex: 1 }}>
              {title ? <T v="h1" accessibilityRole="header">{title}</T> : null}
              {note ? <T c={C.ink2} style={{ marginTop: 3 }}>{note}</T> : null}
            </View>
            <Tap accessibilityLabel="Kapat" hitSlop={10} onPress={onClose} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8, marginTop: -4 }}><X size={24} color={C.ink} strokeWidth={2.4} /></Tap>
          </View>
          <ScrollView style={l.wide ? { flex: 1 } : undefined} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: S.edge, paddingTop: 14, paddingBottom: foot ? 12 : bottom + 24 }}>{children}</ScrollView>
          {foot ? <View style={{ paddingHorizontal: S.edge, paddingTop: 10, paddingBottom: bottom + 14, gap: 10, borderTopWidth: 1, borderTopColor: C.line }}>{foot}</View> : null}
          </ColumnContext.Provider>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
