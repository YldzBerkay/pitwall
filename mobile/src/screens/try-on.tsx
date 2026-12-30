/** A page with the car on it: the car stays in sight while one chooses below it, or beside it when the phone is held sideways. */
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { C, F, S, useTheme } from '@/theme';
import { ColumnContext, useLayout } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';

export function TryOn({ title, car, children, foot }: { title: string; /** gets the shares its title takes */ car: (insets: { top: number; bottom: number }) => ReactNode; children: ReactNode; foot?: ReactNode }) {
  const l = useLayout();
  const t = useTheme();
  const router = useRouter();
  const side = l.wide ? Math.round(l.width * 0.52) : 0;
  const tall = l.wide ? l.height : Math.round(Math.min(430, l.height * 0.45));
  const top = Math.max(l.top, 8);
  return (
    <View style={{ flex: 1, flexDirection: l.wide ? 'row' : 'column', backgroundColor: C.sheet }}>
      <View style={{ width: l.wide ? side : '100%', height: tall }}>
        {car({ top: (top + 46) / tall, bottom: 0.03 })}
        <View style={{ position: 'absolute', left: l.left + 4, top: top + 2, flexDirection: 'row', alignItems: 'center', pointerEvents: 'box-none' }}>
          <Tap accessibilityLabel="Geri" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={27} color={t.on} strokeWidth={2.4} /></Tap>
          <T c={t.on} accessibilityRole="header" style={{ fontFamily: F.say, fontSize: 28, lineHeight: 34 }}>{title}</T>
        </View>
      </View>
      <ColumnContext.Provider value={{ side: 'body', width: l.wide ? l.width - side - l.right : l.width, gutter: l.wide ? l.right : 0 }}>
        <View style={{ flex: 1 }}>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 14, paddingBottom: 20, paddingRight: l.wide ? l.right : 0 }}>{children}</ScrollView>
          {foot ? <View style={{ paddingHorizontal: S.edge, paddingTop: 10, paddingBottom: Math.max(l.bottom, 12), paddingRight: S.edge + (l.wide ? l.right : 0), backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line }}>{foot}</View> : null}
        </View>
      </ColumnContext.Provider>
    </View>
  );
}
