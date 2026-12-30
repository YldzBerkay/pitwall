/** What floats over the garage: whose it is, what it owns, and what is waiting to be opened. */
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { money, teamInfo } from '@pitwall/shared';
import type { PartKey } from '@pitwall/shared';
import { Figures } from '@/scene/figures';
import { useStage } from '@/scene/stage';
import { useView } from '@/store/league';
import { useSession } from '@/store/session';
import { F, S, useTheme } from '@/theme';
import { Coin } from '@/ui/bits';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { Parcels, parcelTitle } from './parcels';

export function GarageOverlay({ height }: { height: number }) {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { home } = useSession();
  const spots = useStage((s) => s.anchors?.parts);
  const [open, setOpen] = useState(false);
  const fresh = v.me.results.filter((r) => !r.seen);
  const part: PartKey | undefined = fresh.find((r) => r.kind === 'part')?.part;
  const spot = part ? spots?.[part] : undefined;
  const label = fresh.length > 1 ? `${fresh.length} iş bitti` : fresh[0] ? parcelTitle(fresh[0]) : '';
  const figure = { fontFamily: F.tightBold, fontSize: 20, lineHeight: 24, color: t.on };
  return (
    <View style={{ flex: 1, pointerEvents: 'box-none' }}>
      <Figures height={height} />
      <View style={{ position: 'absolute', top: top + 4, left: S.edge, right: 4, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', pointerEvents: 'box-none' }}>
        <Tap accessibilityLabel={`${teamInfo(v.me.key).name}, ${v.config.name}. Takımlarını aç`} onPress={() => router.push('/ligler')} style={{ minHeight: 48, justifyContent: 'center', maxWidth: width * 0.56 }}>
          <T c={t.on} numberOfLines={1} style={{ fontFamily: F.wideBold, fontSize: 17, lineHeight: 21 }}>{teamInfo(v.me.key).name}</T>
          <T v="small" c={t.on} numberOfLines={1}>{v.config.name}, hedef {v.me.goal === 1 ? 'şampiyonluk' : `ilk ${v.me.goal}`}</T>
        </Tap>
        <View style={{ flexDirection: 'row' }}>
          <Tap accessibilityLabel={`Bütçe ${money(v.me.money)}. Kasayı aç`} onPress={() => router.push('/kasa')} style={{ height: 48, paddingHorizontal: 9, justifyContent: 'center' }}><T tab style={figure}>{money(v.me.money)}</T></Tap>
          <Tap accessibilityLabel={`${home?.profile.jeton ?? 0} jeton. Mağazayı aç`} onPress={() => router.push('/magaza')} style={{ height: 48, paddingLeft: 7, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 5 }}><Coin size={18} /><T tab style={figure}>{home?.profile.jeton ?? 0}</T></Tap>
        </View>
      </View>
      {fresh.length > 0 && (
        <>
          {spot && <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}><Path d={`M${Math.min(spot.x * width - 14, width * 0.3)} ${height - 58}L${spot.x * width} ${spot.y * height}`} stroke="#FFFFFF" strokeWidth={2} /><Circle cx={spot.x * width} cy={spot.y * height} r={5} fill="#FFFFFF" /></Svg>}
          <View style={{ position: 'absolute', left: S.edge, bottom: 16 }}>
            <Tap feel="light" accessibilityLabel={`${label}, aç`} onPress={() => setOpen(true)} style={{ height: 46, paddingLeft: 14, paddingRight: 6, borderRadius: 4, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <T v="h3" style={{ fontSize: 15 }}>{label}</T>
              <View style={{ backgroundColor: t.main, borderRadius: 3, paddingHorizontal: 13, height: 34, justifyContent: 'center' }}><T v="strong" c={t.on}>Aç</T></View>
            </Tap>
          </View>
        </>
      )}
      <Parcels open={open} onClose={() => setOpen(false)} />
    </View>
  );
}
