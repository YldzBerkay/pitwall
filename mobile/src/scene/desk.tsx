/** Defne and Kerem at the broadcast desk. */
import { Image, View } from 'react-native';
import { S } from '@/theme';
import { CAST } from './assets';
import { Person } from './portrait';

export function Desk({ mood, width }: { mood: 'neutral' | 'excited' | 'serious'; width: number }) {
  const pic = CAST[`desk_${mood}`];
  if (pic) return <View style={{ marginHorizontal: -S.edge, alignItems: 'center', height: width * 0.515, overflow: 'hidden' }}><Image source={pic.base} resizeMode="contain" accessibilityLabel="Defne ve Kerem yayın masasında" style={{ width, height: width * 0.56 }} /></View>;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', height: 170, overflow: 'hidden' }}><Person id="p1" team={null} width={160} /><Person id="p2" team={null} width={160} /></View>
  );
}
