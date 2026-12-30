/** The way between the five places. The one you stand in is painted as a slot. */
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, useTheme } from '@/theme';
import { PlaceIcon } from './icons';
import type { Place } from './icons';
import { useLayout } from './layout';
import { Tap } from './tap';
import { T } from './text';

export const PLACES: { name: Place; label: string }[] = [{ name: 'garaj', label: 'Garaj' }, { name: 'arac', label: 'Araç' }, { name: 'yaris', label: 'Yarış' }, { name: 'kadro', label: 'Kadro' }, { name: 'lig', label: 'Lig' }];

export function PlaceBar({ here, onGo, live, fresh }: { here: string; onGo: (name: Place) => void; live: boolean; /** somebody worth a look has come to the market */ fresh?: boolean }) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const l = useLayout();
  // One dark strip in the team's colour; the place you stand in is a plate pushed into it.
  const place = (name: Place, label: string, tall: boolean) => {
    const on = here === name;
    const c = on ? t.onTab : '#FFFFFF';
    return (
      <View key={name} style={{ flex: 1, maxHeight: tall ? 84 : undefined }}>
        <Tap accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={live && name === 'yaris' ? `${label}, yarış sürüyor` : fresh && name === 'kadro' ? `${label}, pazarda yeni biri var` : label} onPress={() => onGo(name)} style={{ height: tall ? '100%' : 54, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 1 }}>
          {on && <View style={{ position: 'absolute', left: 4, right: 4, top: tall ? 3 : 0, bottom: tall ? 3 : 0, borderRadius: 6, backgroundColor: t.tab }} />}
          <View><PlaceIcon name={name} color={c} hole={on ? t.tab : t.nav} size={23} /></View>
          {fresh && name === 'kadro' && !on && <View style={{ position: 'absolute', top: 5, left: '58%', width: 11, height: 11, borderRadius: 6, backgroundColor: C.wait, borderWidth: 2, borderColor: t.nav }} />}
          {live && name === 'yaris' && <View style={{ position: 'absolute', top: 5, left: '58%', width: 11, height: 11, borderRadius: 6, backgroundColor: C.bad, borderWidth: 2, borderColor: on ? t.tab : t.nav }} />}
          <T c={c} style={{ fontFamily: F.big, fontSize: 16.5, lineHeight: 19 }}>{label}</T>
        </Tap>
      </View>
    );
  };
  if (l.wide) {
    // Sideways the way stands on the left, clear of the island, under the left thumb.
    return <View style={{ width: l.rail, paddingLeft: l.left, backgroundColor: t.nav, paddingTop: Math.max(l.top, 6), paddingBottom: Math.max(l.bottom - 8, 6), justifyContent: 'space-between' }}>{PLACES.map(({ name, label }) => place(name, label, true))}</View>;
  }
  return <View style={{ flexDirection: 'row', backgroundColor: t.nav, paddingHorizontal: 5, paddingBottom: Math.max(bottom, 10), height: 58 + Math.max(bottom, 10), borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.10)', paddingTop: 2 }}>{PLACES.map(({ name, label }) => place(name, label, false))}</View>;
}
