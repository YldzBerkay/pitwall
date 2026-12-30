/** The frame of a screen that opens over the tabs: a painted head in the team's colour, the work below. */
import { useRouter } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { RefreshControl, ScrollView, View } from 'react-native';
import type { ScrollViewProps, StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, S, useTheme } from '@/theme';
import { Tap } from './tap';
import { T } from './text';
import type { ReactNode } from 'react';

export function Head({ title, note, right, back = true, children, close, small, style }: { title: string; small?: boolean; note?: string; right?: ReactNode; back?: boolean; children?: ReactNode; close?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const Icon = close ? X : ChevronLeft;
  return (
    <View style={[{ backgroundColor: t.main, paddingTop: top + 8, paddingHorizontal: S.edge, paddingBottom: 20 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 4 }}>
        {back && (
          <Tap accessibilityLabel={close ? 'Kapat' : 'Geri'} hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 40, height: 44, marginLeft: -12, alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={27} color={t.on} strokeWidth={2.4} />
          </Tap>
        )}
        <T v={small ? 'h2' : 'h1'} c={t.on} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1 }}>{title}</T>
        {right}
      </View>
      {note ? <T c={t.onSoft} style={{ marginTop: 2 }}>{note}</T> : null}
      {children}
    </View>
  );
}

/** Keeps the clock and the battery readable while a page scrolls: a strip of the team's wall, unseen until then. */
export function TopCap({ split }: { split?: boolean }) {
  const t = useTheme();
  const { top } = useSafeAreaInsets();
  if (!top) return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top - 4, flexDirection: 'row', pointerEvents: 'none' }}>
      <View style={{ flex: 1, backgroundColor: t.main }} />
      {split && <View style={{ flex: 1, backgroundColor: t.floor }} />}
    </View>
  );
}

export function Body({ children, onPull, pulling, pad = true, contentContainerStyle, ...rest }: ScrollViewProps & { onPull?: () => void; pulling?: boolean; pad?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.sheet }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...rest}
      contentContainerStyle={[{ paddingHorizontal: pad ? S.edge : 0, paddingTop: 20, paddingBottom: bottom + 36 }, contentContainerStyle]}
      refreshControl={onPull ? <RefreshControl refreshing={!!pulling} onRefresh={onPull} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

/** A titled part of a sheet. The line above is the only divider a screen needs. */
export function Part({ title, right, children, first, style }: { title?: string; right?: ReactNode; children?: ReactNode; first?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: first ? 0 : 28 }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 11 }}>
          <T v="h2" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</T>
          {typeof right === 'string' ? <T v="small" c={C.ink2} tab>{right}</T> : right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A full-width band of a page. White, sheet, asphalt or the team's second colour: the change of ground divides a page, not boxes. */
export function Band({ tone = 'white', title, right, children, style, first, flush }: { /** rows inside reach the edges of the screen; the title does not */ flush?: boolean; tone?: 'white' | 'sheet' | 'asphalt' | 'second' | 'team'; title?: string; right?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; first?: boolean }) {
  const t = useTheme();
  const bg = tone === 'white' ? C.card : tone === 'sheet' ? C.sheet : tone === 'asphalt' ? C.asphalt : tone === 'second' ? t.second : t.main;
  const ink = tone === 'asphalt' ? '#FFFFFF' : tone === 'team' ? t.on : C.ink;
  return (
    <View style={[{ backgroundColor: bg, paddingHorizontal: flush ? 0 : S.edge, paddingTop: first ? 18 : 22, paddingBottom: 22 }, style]}>
      {title ? (
        <View style={{ paddingHorizontal: flush ? S.edge : 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <T v="h2" c={ink} accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</T>
          {typeof right === 'string' ? <T v="small" c={tone === 'asphalt' ? C.asphaltInk2 : C.ink2} tab style={{ fontSize: 14 }}>{right}</T> : right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Nothing here, and what to do about it. */
export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={{ paddingVertical: 34, gap: 8 }}>
      <T v="h2">{title}</T>
      <T c={C.ink2} style={{ maxWidth: 330 }}>{text}</T>
      {children ? <View style={{ marginTop: 10, alignItems: 'flex-start' }}>{children}</View> : null}
    </View>
  );
}
