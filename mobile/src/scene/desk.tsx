/** Defne and Kerem at the broadcast desk. */
import { Image, View } from 'react-native';
import { CAST } from './assets';
import { Person } from './portrait';

export function Desk({ mood, width }: { mood: 'neutral' | 'excited' | 'serious'; width: number }) {
  const pic = CAST[`desk_${mood}`] ?? CAST.desk_1;
  if (pic) return <Image source={pic.base} resizeMode="contain" accessibilityLabel="Defne ve Kerem yayın masasında" style={{ width: width - 40, height: (width - 40) * 0.56, marginTop: 4 }} />;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', height: 170, overflow: 'hidden' }}><Person id="p1" team={null} width={160} /><Person id="p2" team={null} width={160} /></View>
  );
}
