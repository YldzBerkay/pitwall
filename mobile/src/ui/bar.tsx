/** The way between the five places. The one you stand in is painted as a slot. */
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, useTheme } from '@/theme';
import { PlaceIcon } from './icons';
import type { Place } from './icons';
import { RAIL, useLayout } from './layout';
import { Paint } from './marks';
import { Tap } from './tap';
import { T } from './text';

export const PLACES: { name: Place; label: string }[] = [{ name: 'garaj', label: 'Garaj' }, { name: 'arac', label: 'Araç' }, { name: 'yaris', label: 'Yarış' }, { name: 'kadro', label: 'Kadro' }, { name: 'lig', label: 'Lig' }];

export function PlaceBar({ here, onGo, live }: { here: string; onGo: (name: Place) => void; live: boolean }) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const l = useLayout();
  if (l.wide) {
    // Sideways the way stands on the left, clear of the island, under the left thumb.
    return (
      <View style={{ width: l.rail, paddingLeft: l.left, backgroundColor: C.card, borderRightWidth: 1, borderRightColor: C.line, paddingTop: Math.max(l.top, 6), paddingBottom: Math.max(l.bottom - 8, 6), justifyContent: 'space-between' }}>
        {PLACES.map(({ name, label }) => {
          const on = here === name;
          const c = on ? t.ink : C.ink2;
          return (
            <View key={name} style={{ flex: 1, maxHeight: 84 }}>
              <Tap accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={live && name === 'yaris' ? `${label}, yarış sürüyor` : label} onPress={() => onGo(name)} style={{ width: RAIL - 1, height: '100%', minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                {on && <View style={{ position: 'absolute', top: 6, bottom: 4, right: 5, left: 5 }}><Paint color={t.ink} full /></View>}
                <PlaceIcon name={name} color={c} />
                {live && name === 'yaris' && <View style={{ position: 'absolute', top: 12, right: 14, width: 10, height: 10, borderRadius: 5, backgroundColor: C.bad, borderWidth: 2, borderColor: C.card }} />}
                <T c={c} style={{ fontFamily: on ? F.bold : F.medium, fontSize: 12.5, lineHeight: 16 }}>{label}</T>
              </Tap>
            </View>
          );
        })}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, paddingBottom: Math.max(bottom, 10), height: 50 + Math.max(bottom, 10) }}>
      {PLACES.map(({ name, label }) => {
        const on = here === name;
        const c = on ? t.ink : C.ink2;
        return (
          <View key={name} style={{ flex: 1 }}>
            <Tap accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={live && name === 'yaris' ? `${label}, yarış sürüyor` : label} onPress={() => onGo(name)} style={{ height: 50, alignItems: 'center', justifyContent: 'flex-end', gap: 3 }}>
              {on && <View style={{ position: 'absolute', top: -1, width: 52, height: 14 }}><Paint color={t.ink} full /></View>}
              <PlaceIcon name={name} color={c} />
              {live && name === 'yaris' && <View style={{ position: 'absolute', top: 7, right: '26%', width: 10, height: 10, borderRadius: 5, backgroundColor: C.bad, borderWidth: 2, borderColor: C.card }} />}
              <T c={c} style={{ fontFamily: on ? F.bold : F.medium, fontSize: 12.5, lineHeight: 16 }}>{label}</T>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}
