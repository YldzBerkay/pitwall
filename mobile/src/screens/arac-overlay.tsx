/** Over the studio: the name of the part, the way to it, and the six parts in one row. */
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PARTS, PART_LABEL, money } from '@pitwall/shared';
import type { PartKey } from '@pitwall/shared';
import { useStage } from '@/scene/stage';
import { useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { alpha } from '@/theme/color';
import { Paint } from '@/ui/marks';
import { useColumn } from '@/ui/layout';
import { Tap } from '@/ui/tap';
import { T, fit } from '@/ui/text';

export const ROW = 74;
const SHORT: Record<PartKey, string> = {
  frontWing: 'Burnu yerde tutar, ön lastiği korur.', floor: 'Viraj hızının yarısı buradan gelir.', sidepod: 'Soğutma ve düzlük hızı.', rearWing: 'Düzlükte yatar, virajda kalkar.', suspension: 'Yavaş virajdan çıkış ve lastik ömrü.', powerUnit: 'Düzlük hızı ve yarışı bitirmek.',
};

export function CarOverlay({ height }: { height: number }) {
  const v = useView();
  const t = useTheme();
  const top = Math.max(useSafeAreaInsets().top, 6);
  const width = useColumn();
  const { focus, show, anchors, aero } = useStage();
  const part = focus ?? 'floor';
  const i = PARTS.indexOf(part);
  const w = width / PARTS.length;
  const spot = anchors?.parts?.[part];
  const x0 = w * (i + 0.5);
  const rowTop = height - ROW;
  return (
    <View style={{ flex: 1, pointerEvents: 'box-none' }}>
      <View style={{ position: 'absolute', left: S.edge, right: 100, top: top + 4, pointerEvents: 'none' }}>
        <T v="giant" c={t.on} accessibilityRole="header" numberOfLines={1} style={{ fontSize: fit(PART_LABEL[part], width - 116, 44) }}>{PART_LABEL[part]}</T>
        <T c={t.on} style={{ fontFamily: F.medium, fontSize: 15, lineHeight: 20, paddingTop: 2 }}>{SHORT[part]}</T>
      </View>
      <View style={{ position: 'absolute', right: S.edge, top: top + 4, alignItems: 'flex-end', gap: 2, pointerEvents: 'box-none' }}>
        <T tab c={t.on} style={{ fontFamily: F.tightBold, fontSize: 20, lineHeight: 44 }}>{money(v.me.money)}</T>
        {part === 'rearWing' || part === 'frontWing' ? <Tap accessibilityLabel={aero === 'corner' ? 'Kanadı yatır' : 'Kanadı kaldır'} onPress={() => show({ aero: aero === 'corner' ? 'straight' : 'corner' })} style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 4, backgroundColor: '#FFFFFF', justifyContent: 'center' }}><T v="small">{aero === 'corner' ? 'Kanadı yatır' : 'Kanadı kaldır'}</T></Tap> : null}
      </View>
      {spot && <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}><Path d={`M${x0} ${rowTop}V${rowTop - 20}L${spot.x * width} ${spot.y * height}`} fill="none" stroke="#FFFFFF" strokeWidth={2.5} /><Circle cx={spot.x * width} cy={spot.y * height} r={5} fill="#FFFFFF" /></Svg>}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: ROW, backgroundColor: t.deep, flexDirection: 'row' }} accessibilityRole="tablist">
        {PARTS.map((p) => {
          const on = p === part;
          const busy = v.me.jobs.some((j) => j.part === p);
          const ink = on ? '#FFFFFF' : alpha('#FFFFFF', 0.8);
          return (
            <View key={p} style={{ width: w }}>
              <Tap accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${PART_LABEL[p]}, ${v.me.car[p].level}. seviye${busy ? ', üstünde çalışılıyor' : ''}`} onPress={() => show({ focus: p })} style={{ height: ROW, alignItems: 'center', paddingTop: 10 }}>
                {on && <View style={{ position: 'absolute', left: 2, right: 2, top: 0, bottom: 12 }}><Paint color="#FFFFFF" full /></View>}
                {busy && <View style={{ position: 'absolute', top: 9, right: w * 0.18, width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' }} />}
                <T c={ink} style={{ fontFamily: F.wideBold, fontSize: 20, lineHeight: 26 }}>{v.me.car[p].level}</T>
                <T c={ink} numberOfLines={1} style={{ fontFamily: on ? F.tightBold : F.tight, fontSize: PART_LABEL[p].length > 10 ? 11.5 : 13, letterSpacing: PART_LABEL[p].length > 10 ? -0.3 : 0, lineHeight: 18, maxWidth: w - 6 }}>{PART_LABEL[p]}</T>
              </Tap>
            </View>
          );
        })}
      </View>
    </View>
  );
}
