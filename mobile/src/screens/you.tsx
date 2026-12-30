/** The player's own plate at the edge of the screen: jeton and settings. It is the same in every garage and in the lobby. */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { num } from '@pitwall/shared';
import { useSession } from '@/store/session';
import { C, F } from '@/theme';
import { Coin } from '@/ui/bits';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';

export const figure = { fontFamily: F.say, fontSize: 21, lineHeight: 26 } as const;
export function You({ lobby }: { /** no team stands behind it here */ lobby?: boolean }) {
  const router = useRouter();
  const jeton = useSession((s) => s.home?.profile.jeton ?? 0);
  return (
    <View style={{ flexDirection: 'row', height: 48, alignItems: 'center', paddingLeft: 5, paddingRight: 3, borderTopLeftRadius: 6, borderBottomLeftRadius: 6, backgroundColor: lobby ? '#2A3236' : C.lane }}>
      <Tap accessibilityLabel={`${num(jeton)} jeton. Mağazayı aç`} onPress={() => router.push('/magaza')} style={{ height: 46, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 5 }}><Coin size={18} /><T c="#FFFFFF" maxFontSizeMultiplier={1.1} style={figure}>{num(jeton)}</T></Tap>
      <Tap accessibilityLabel="Ayarlar" onPress={() => router.push(lobby ? '/ayarlar?yer=lobi' : '/ayarlar')} style={{ width: 42, height: 46, alignItems: 'center', justifyContent: 'center' }}><SlidersHorizontal size={21} color="#FFFFFF" strokeWidth={2.4} /></Tap>
    </View>
  );
}
