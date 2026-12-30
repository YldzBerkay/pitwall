import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { ROUNDS } from '@pitwall/shared';
import type { LeagueLength } from '@pitwall/shared';
import { useSession } from '@/store/session';
import { C, useTheme } from '@/theme';
import { Seg } from '@/ui/bits';
import { Board } from '@/ui/marks';
import { Body, Head, Part } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { Field } from './basla';
import { needHome } from '@/ui/need';

function NewLeague() {
  const t = useTheme();
  const router = useRouter();
  const { home } = useSession();
  const [name, setName] = useState('');
  const [hour, setHour] = useState(21);
  const [length, setLength] = useState<LeagueLength>('normal');
  const [fair, setFair] = useState<'y' | 'n'>('n');
  if (!home) return null;
  const ads = home.ads.ticket >= home.ads.ticketOf;
  const rich = home.profile.jeton >= home.prices.league;
  const ok = name.trim().length >= 3 && (ads || rich);
  return (
    <View style={{ flex: 1 }}>
      <Head title="Kendi ligin" note="On bir takım. Boş kalanları botlar sürer, arkadaşların kodla gelir." />
      <Body>
        <Field label="Ligin adı" placeholder="Örneğin Ofis Ligi" value={name} onChangeText={setName} maxLength={24} />
        <Part title="Yarış saati">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Tap accessibilityLabel="Bir saat erken" disabled={hour <= 14} onPress={() => setHour(hour - 1)} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}><Minus size={26} color={hour <= 14 ? C.ink3 : t.ink} /></Tap>
            <Board text={`${hour}:00`} size={36} />
            <Tap accessibilityLabel="Bir saat geç" disabled={hour >= 23} onPress={() => setHour(hour + 1)} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}><Plus size={26} color={hour >= 23 ? C.ink3 : t.ink} /></Tap>
          </View>
          <T c={C.ink2} style={{ marginTop: 10 }}>Her gün bu saatte yarış. Sıralama bir saat önce, antrenmanlar {hour - 13 < 0 ? hour + 11 : hour - 13}.00, {hour - 8}.00 ve {hour - 3}.00.</T>
        </Part>
        <Part title="Sezon">
          <Seg items={[{ key: 'sprint', label: 'Hızlı' }, { key: 'normal', label: 'Normal' }, { key: 'full', label: 'Tam takvim' }]} value={length} onChange={setLength} />
          <T c={C.ink2} style={{ marginTop: 10 }}>{ROUNDS[length]} yarış, {ROUNDS[length]} gün.</T>
        </Part>
        <Part title="Jetonla hızlandırma">
          <Seg items={[{ key: 'n', label: 'Açık' }, { key: 'y', label: 'Kapalı' }]} value={fair} onChange={setFair} />
          <T c={C.ink2} style={{ marginTop: 10 }}>{fair === 'y' ? 'Kimse beklemeyi jetonla kısaltamaz.' : 'Herkes yarış başına en çok iki kez kısaltabilir.'}</T>
        </Part>
        <View style={{ marginTop: 28, gap: 8 }}>
          <Btn label="Takımını seç" note={ads ? `${home.ads.ticketOf} reklam hazır` : `${home.prices.league} jeton`} disabled={!ok} onPress={() => router.push({ pathname: '/takim-sec', params: { yeni: JSON.stringify({ name: name.trim(), raceHour: hour, length, fair: fair === 'y', pay: ads ? 'ads' : 'jeton' }) } })} />
          <T v="small" c={C.ink2} center>{ads || rich ? 'Ödeme lig açılınca alınır.' : `Bunun için ${home.prices.league} jeton ya da ${home.ads.ticketOf - home.ads.ticket} reklam daha gerekiyor.`}</T>
          {!ads && !rich && <Btn label="Mağazaya git" kind="quiet" onPress={() => router.push('/magaza')} />}
        </View>
      </Body>
    </View>
  );
}

export default needHome(NewLeague);
