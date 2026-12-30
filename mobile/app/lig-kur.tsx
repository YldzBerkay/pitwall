/** Founding a league, outside every team: a name, an hour, a length. The team is chosen afterwards, on the lane. */
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, Minus, Plus } from 'lucide-react-native';
import { ROUNDS } from '@pitwall/shared';
import type { LeagueLength } from '@pitwall/shared';
import { useSession } from '@/store/session';
import { C, F, ThemeContext, themeOf } from '@/theme';
import { Coin } from '@/ui/bits';
import { Plate } from '@/ui/board';
import { useLayout } from '@/ui/layout';
import { needHome } from '@/ui/need';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';

const WHITE = '#FFFFFF';
const LENGTHS: { key: LeagueLength; label: string }[] = [{ key: 'sprint', label: 'Hızlı' }, { key: 'normal', label: 'Normal' }, { key: 'full', label: 'Tam takvim' }];
const two = (n: number) => String(((n % 24) + 24) % 24).padStart(2, '0');

/** A choice among a few, on the night ground: the taken one is a white plate. */
function Choice<K extends string>({ items, value, onChange }: { items: { key: K; label: string; sub: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      {items.map((x) => {
        const on = x.key === value;
        return (
          <View key={x.key} style={{ flex: 1 }}>
            <Tap accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${x.label}, ${x.sub}`} onPress={() => onChange(x.key)} style={{ height: 62, borderRadius: 5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: on ? WHITE : 'transparent', borderWidth: 1.5, borderColor: on ? WHITE : '#55636A' }}>
              <T c={on ? '#171D20' : WHITE} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontFamily: F.say, fontSize: 20, lineHeight: 24 }}>{x.label}</T>
              <T c={on ? '#4E595E' : C.laneInk3} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 19 }}>{x.sub}</T>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

function NewLeague() {
  const l = useLayout();
  const router = useRouter();
  const { home } = useSession();
  const [name, setName] = useState('');
  const [hour, setHour] = useState(21);
  const [length, setLength] = useState<LeagueLength>('normal');
  const [fair, setFair] = useState<'y' | 'n'>('n');
  if (!home) return null;
  const ads = home.ads.ticket >= home.ads.ticketOf;
  const rich = home.profile.jeton >= home.prices.league;
  const named = name.trim().length >= 3;
  const title = (text: string) => <T c={WHITE} accessibilityRole="header" style={{ fontFamily: F.say, fontSize: 22, lineHeight: 26 }}>{text}</T>;
  const step = (by: number, off: boolean) => <Tap accessibilityLabel={by < 0 ? 'Bir saat erken' : 'Bir saat geç'} disabled={off} onPress={() => setHour(hour + by)} style={{ width: 54, height: 54, borderRadius: 5, borderWidth: 1.5, borderColor: '#55636A', alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}>{by < 0 ? <Minus size={25} color={WHITE} strokeWidth={3} /> : <Plus size={25} color={WHITE} strokeWidth={3} />}</Tap>;
  const go = () => (ads || rich ? router.push({ pathname: '/lobi', params: { yeni: JSON.stringify({ name: name.trim(), raceHour: hour, length, fair: fair === 'y', pay: ads ? 'ads' : 'jeton' }) } }) : router.push('/magaza'));
  const off = (ads || rich) && !named;
  return (
    <ThemeContext.Provider value={themeOf('kestrel')}>
      <View style={{ flex: 1, backgroundColor: C.lane, paddingLeft: l.left, paddingRight: l.right }}>
        <StatusBar style="light" hidden={l.wide} />
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: Math.max(l.top, 8), paddingLeft: 10 }}>
          <Tap accessibilityLabel="Geri" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/lobi'))} style={{ width: 42, height: 48, alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={27} color={WHITE} strokeWidth={2.6} /></Tap>
          <T c={WHITE} accessibilityRole="header" style={{ fontFamily: F.say, fontSize: 28, lineHeight: 34 }}>Kendi ligin</T>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 26, gap: 26, ...(l.wide ? { maxWidth: 620 } : {}) }}>
          <View>
            {title('Adı')}
            <TextInput accessibilityLabel="Ligin adı" placeholder="Ofis Ligi" placeholderTextColor="#7A868C" value={name} onChangeText={setName} maxLength={24} returnKeyType="done" maxFontSizeMultiplier={1.15} style={{ height: 54, marginTop: 4, borderBottomWidth: 2, borderBottomColor: WHITE, color: WHITE, fontFamily: F.say, fontSize: 28, padding: 0 }} />
          </View>
          <View>
            {title('Yarış saati')}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 10 }}>
              {step(-1, hour <= 14)}
              <View accessible accessibilityLabel={`Saat ${hour}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Plate key={`a${Math.floor(hour / 10)}`} ch={String(Math.floor(hour / 10))} w={48} /><Plate key={`b${hour % 10}`} ch={String(hour % 10)} w={48} push /><T c={WHITE} style={{ fontFamily: F.say, fontSize: 34, lineHeight: 40, marginLeft: 4 }}>.00</T></View>
              {step(1, hour >= 23)}
            </View>
            <T c={C.laneInk2} style={{ marginTop: 9, fontFamily: F.lean, fontSize: 17.5, lineHeight: 22 }}>Her gün bir yarış. Antrenmanlar {two(hour - 13)}.00, {two(hour - 8)}.00 ve {two(hour - 3)}.00.</T>
          </View>
          <View>{title('Sezon')}<Choice items={LENGTHS.map((x) => ({ ...x, sub: `${ROUNDS[x.key]} gün` }))} value={length} onChange={setLength} /></View>
          <View>{title('Jetonla bekleme kısaltma')}<Choice items={[{ key: 'n', label: 'Açık', sub: 'yarış başına en çok 2' }, { key: 'y', label: 'Kapalı', sub: 'herkes bekler' }]} value={fair} onChange={setFair} /></View>
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(l.bottom, 14), borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.16)' }}>
          <Tap feel="light" disabled={off} accessibilityLabel={ads || rich ? 'Takımını seç' : 'Jeton kazan'} accessibilityState={{ disabled: off }} onPress={go} style={{ height: 58, borderRadius: 5, paddingHorizontal: 20, backgroundColor: off ? '#38444A' : WHITE, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <T c={off ? '#A9B4B9' : '#171D20'} style={{ fontFamily: F.say, fontSize: 23, lineHeight: 28 }}>{off ? 'Önce adını yaz' : ads || rich ? 'Takımını seç' : 'Jeton kazan'}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{ads ? <T c="#4E595E" style={{ fontFamily: F.big, fontSize: 18 }}>reklamla bedava</T> : <><Coin size={19} /><T c={off ? '#A9B4B9' : '#171D20'} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 26 }}>{home.prices.league}</T></>}</View>
          </Tap>
        </View>
      </View>
    </ThemeContext.Provider>
  );
}

export default needHome(NewLeague);
