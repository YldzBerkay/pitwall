/** All the teams of this account, and the doors to more. */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { teamInfo, trackOf } from '@pitwall/shared';
import type { Card } from '@/api/types';
import { useLeague } from '@/store/league';
import { serverNow, useSession } from '@/store/session';
import { C, themeOf, useTheme } from '@/theme';
import { Slot } from '@/ui/marks';
import { Head, Page, Part } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { Field } from './basla';
import { needHome } from '@/ui/need';

function TeamCard({ c, on, onOpen }: { c: Card; on: boolean; onOpen: () => void }) {
  const t = themeOf(c.team);
  const now = serverNow();
  const next = c.phase === 'break' ? 'Kış arası' : c.step === 2 ? 'Yarış sürüyor' : `${c.step === 0 ? 'Sıralamaya' : 'Yarışa'} ${span((c.step === 0 ? c.qualiAt : c.raceAt) - now)}`;
  return (
    <Tap accessibilityLabel={`${teamInfo(c.team).name}, ${c.name}, ${c.position}. sırada`} onPress={onOpen} style={{ backgroundColor: t.main, padding: 16, borderRadius: 14, gap: 12, borderWidth: on ? 3 : 0, borderColor: C.ink }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1 }}><T v="h1" c={t.on} numberOfLines={1}>{teamInfo(c.team).short}</T><T c={t.onSoft} numberOfLines={1}>{c.name}, {c.round}/{c.rounds}</T></View>
        <T c={t.on} style={{ fontFamily: 'Archivo-WideBlack', fontSize: 40, lineHeight: 42 }}>{c.position}</T>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="strong" c={t.on}>{next}, {trackOf(c.track).country}</T>{c.parcels > 0 ? <T v="strong" c={t.on}>{c.parcels} iş bitti</T> : null}</View>
    </Tap>
  );
}

function Leagues() {
  const t = useTheme();
  const router = useRouter();
  const { home, current, refresh, open } = useSession();
  const [code, setCode] = useState('');
  const [ask, setAsk] = useState(false);
  useEffect(() => { void refresh(); }, [refresh]);
  if (!home) return null;
  const go = async (id: string) => {
    open(id);
    await useLeague.getState().load(id);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/garaj');
  };
  const free = home.slots - home.leagues.length;
  return (
    <View style={{ flex: 1 }}>
      <Page pad share={0.32} head={<Head title="Takımların" note={free > 0 ? `${free} yuvan boş.` : 'Bütün yuvaların dolu.'} />}>
        <View style={{ gap: 12 }}>
          {home.leagues.map((c) => <TeamCard key={c.id} c={c} on={c.id === current} onOpen={() => void go(c.id)} />)}
          {Array.from({ length: Math.max(0, free) }, (_, i) => (
            <Tap key={i} accessibilityLabel="Boş yuva, yeni takım al" onPress={() => router.push('/takim-sec')}><Slot><View style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Plus size={24} color={t.ink} strokeWidth={2.6} /><T v="h3" c={t.ink}>Yeni takım al</T></View></Slot></Tap>
          ))}
        </View>
        <Part title="Arkadaşlarınla">
          <View style={{ gap: 10 }}>
            <Btn label="Kodla katıl" kind="quiet" disabled={free <= 0} onPress={() => setAsk(true)} />
            <Btn label="Kendi ligini kur" kind="quiet" onPress={() => router.push(free > 0 ? '/lig-kur' : '/magaza')} />
          </View>
          {free <= 0 && <T v="small" c={C.ink2} style={{ marginTop: 8 }}>Önce bir takımı bırak ya da mağazadan yeni yuva aç.</T>}
        </Part>
      </Page>
      <Sheet open={ask} onClose={() => setAsk(false)} title="Lig kodu" note="Arkadaşının paylaştığı altı harf." foot={<Btn label="Ligi bul" disabled={code.trim().length !== 6} onPress={() => { setAsk(false); router.push({ pathname: '/takim-sec', params: { code: code.trim().toUpperCase() } }); }} />}>
        <Field label="Kod" value={code} onChangeText={(x) => setCode(x.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={6} style={{ fontFamily: 'Archivo-WideBlack', fontSize: 26, letterSpacing: 3, minHeight: 62 }} />
      </Sheet>
    </View>
  );
}

export default needHome(Leagues);
