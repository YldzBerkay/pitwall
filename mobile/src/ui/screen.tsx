/** The frame of a screen that opens over the tabs: a painted head in the team's colour, the work below. */
import { useRouter } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { RefreshControl, ScrollView, View } from 'react-native';
import type { ScrollViewProps, StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, S, useTheme } from '@/theme';
import { ColumnContext, columnsOf, useBleed, useLayout } from './layout';
import { Tap } from './tap';
import { T } from './text';
import { useContext } from 'react';
import type { ReactNode } from 'react';

/**
 * A whole page: the painted head and the work. Upright they scroll as one;
 * sideways the head is the wall on the left and only the work moves.
 * `tab`: the page belongs to the five places and has the rail beside it.
 */
export function Page({ head, children, tab, share, ground = C.sheet, pad, foot, onPull, pulling, stay, cap = true, ...rest }: ScrollViewProps & {
  head: ReactNode; children?: ReactNode; tab?: boolean; /** the head's share of the width, sideways */ share?: number; ground?: string; pad?: boolean;
  /** stands still under the work */ foot?: ReactNode; onPull?: () => void; pulling?: boolean; /** upright too, the head does not scroll away */ stay?: boolean; /** a colour: the wall and the strip under the clock wear it instead of the team's */ cap?: boolean | string;
}) {
  const t = useTheme();
  const l = useLayout();
  const paint = typeof cap === 'string' ? cap : t.main;
  const { head: a, body: b } = columnsOf(l, !!tab, share);
  const inner = { paddingHorizontal: pad ? S.edge : 0, paddingTop: pad ? 20 : 0, paddingBottom: (tab ? 0 : l.bottom) + 30 };
  const pull = onPull ? <RefreshControl refreshing={!!pulling} onRefresh={onPull} /> : undefined;
  if (l.wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: ground }}>
        <ColumnContext.Provider value={{ side: 'head', width: a - (tab ? 0 : l.left), gutter: tab ? 0 : l.left }}>
          <ScrollView style={{ width: a, flexGrow: 0, backgroundColor: paint }} contentContainerStyle={{ flexGrow: 1, paddingLeft: tab ? 0 : l.left }} showsVerticalScrollIndicator={false} bounces={false} keyboardShouldPersistTaps="handled">{head}</ScrollView>
        </ColumnContext.Provider>
        <ColumnContext.Provider value={{ side: 'body', width: b - l.right, gutter: l.right }}>
          <View style={{ flex: 1 }}>
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...rest} refreshControl={pull} contentContainerStyle={[inner, { paddingRight: (pad ? S.edge : 0) + l.right }, rest.contentContainerStyle]}>{children}</ScrollView>
            {foot ? <View style={{ paddingRight: l.right }}>{foot}</View> : null}
          </View>
        </ColumnContext.Provider>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: ground }}>
      {stay ? head : null}
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" bounces={!!onPull} {...rest} refreshControl={pull} contentContainerStyle={[{ paddingBottom: inner.paddingBottom }, rest.contentContainerStyle]}>
        {stay ? null : head}
        <View style={{ paddingHorizontal: inner.paddingHorizontal, paddingTop: inner.paddingTop }}>{children}</View>
      </ScrollView>
      {foot}
      {cap && !tab && !stay ? <TopCap color={paint} /> : null}
    </View>
  );
}

export function Head({ title, note, right, back = true, children, close, small, style }: { title: string; small?: boolean; note?: string; right?: ReactNode; back?: boolean; children?: ReactNode; close?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const Icon = close ? X : ChevronLeft;
  // On the wall of a page held sideways the title has a column of its own and may take two lines.
  const wall = useContext(ColumnContext).side === 'head';
  return (
    <View style={[{ backgroundColor: t.main, paddingTop: top + 8, paddingHorizontal: S.edge, paddingBottom: 20 }, wall && { flexGrow: 1 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 4 }}>
        {back && (
          <Tap accessibilityLabel={close ? 'Kapat' : 'Geri'} hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 40, height: 44, marginLeft: -12, alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={27} color={t.on} strokeWidth={2.4} />
          </Tap>
        )}
        <T v={small ? 'h2' : 'h1'} c={t.on} accessibilityRole="header" numberOfLines={wall ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1 }}>{title}</T>
        {right}
      </View>
      {note ? <T c={t.onSoft} style={{ marginTop: 2 }}>{note}</T> : null}
      {children}
    </View>
  );
}

/** Keeps the clock and the battery readable while a page scrolls: a strip of the team's wall, unseen until then. */
export function TopCap({ split, color }: { split?: boolean; color?: string }) {
  const t = useTheme();
  const { top } = useSafeAreaInsets();
  if (!top) return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top - 4, flexDirection: 'row', pointerEvents: 'none' }}>
      <View style={{ flex: 1, backgroundColor: color ?? t.main }} />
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
  const bg = tone === 'white' ? C.card : tone === 'sheet' ? C.sheet : tone === 'asphalt' ? t.asphalt : tone === 'second' ? t.second : t.main;
  const ink = tone === 'asphalt' ? '#FFFFFF' : tone === 'team' ? t.on : C.ink;
  const edges = useBleed(flush ? 0 : S.edge);
  return (
    <View style={[{ backgroundColor: bg, ...edges, paddingTop: first ? 18 : 22, paddingBottom: 22 }, style]}>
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

/** White ground for rows that reach both edges of the column. A band without its padding. */
export function Ground({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: C.card }, useBleed(0), style]}>{children}</View>;
}

/** Inside a band: a picture that reaches both edges of the screen, the safe strip included. */
export function Bleed({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { marginLeft, marginRight } = useBleed(0);
  return <View style={[{ marginLeft: marginLeft - S.edge, marginRight: marginRight - S.edge }, style]}>{children}</View>;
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
