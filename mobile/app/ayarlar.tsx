import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { teamInfo } from '@pitwall/shared';
import { post } from '@/api/client';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, useTheme } from '@/theme';
import { Head, Page, Part } from '@/ui/screen';
import { Seg } from '@/ui/bits';
import { Sheet } from '@/ui/sheet';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needHome } from '@/ui/need';

const ROWS = [
  { key: 'notify', label: 'Hatırlatmalar', note: 'İş bitince ve yarıştan beş dakika önce' },
  { key: 'sound', label: 'Garaj sesleri', note: 'Tezgâh ve parça sesleri' },
  { key: 'voice', label: 'Sesli anlatım', note: 'Defne ve Kerem yarışı sesli anlatır' },
  { key: 'haptics', label: 'Titreşim', note: 'Dokunuşlarda ve büyük anlarda' },
  { key: 'calm', label: 'Hareketi azalt', note: 'Garaj sahnesi durur, pil az gider' },
] as const;

function Settings() {
  const t = useTheme();
  const router = useRouter();
  const { settings, set, home, signOut } = useSession();
  const view = useLeague((s) => s.view);
  const [ask, setAsk] = useState<'leave' | 'out' | null>(null);
  const leave = async () => {
    if (!view) return;
    const r = await post('/league/leave', { id: view.id });
    setAsk(null);
    if (!r.ok) return say(r.text, 'bad');
    useLeague.getState().clear();
    useSession.getState().open(null);
    await useSession.getState().refresh();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };
  const out = () => {
    setAsk(null);
    signOut();
    useLeague.getState().clear();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/basla');
  };
  return (
    <View style={{ flex: 1 }}>
      <Page pad share={0.28} head={<Head title="Ayarlar" />}>
        {ROWS.map((r, i) => (
          <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}><T v="h3">{r.label}</T><T v="small" c={C.ink2}>{r.note}</T></View>
            <Switch accessibilityLabel={r.label} value={settings[r.key]} onValueChange={(x) => set({ [r.key]: x })} trackColor={{ true: t.ink, false: '#CFCFC9' }} thumbColor="#FFFFFF" {...({ activeThumbColor: '#FFFFFF' } as object)} ios_backgroundColor="#CFCFC9" />
          </View>
        ))}
        <Part title="Ekran yönü"><Seg items={[{ key: 'auto', label: 'Telefonla döner' }, { key: 'tall', label: 'Dikey' }, { key: 'wide', label: 'Yatay' }]} value={settings.turn} onChange={(turn) => set({ turn })} /></Part>
        <Part title="Hesabın"><T>{home?.profile.nickname}</T><T v="small" c={C.ink2} style={{ marginTop: 2 }}>Bu hesap telefonuna bağlı. Uygulamayı silersen misafir hesabın kaybolur.</T></Part>
        <View style={{ marginTop: 30, gap: 10 }}>
          {view && <Btn label={`${teamInfo(view.me.key).short} takımını bırak`} kind="quiet" onPress={() => setAsk('leave')} />}
          <Btn label="Oturumu kapat" kind="quiet" onPress={() => setAsk('out')} />
        </View>
        <T v="small" c={C.ink2} style={{ marginTop: 30 }}>Pit Wall bağımsız bir oyundur. Buradaki takımlar, sürücüler, markalar ve pistler kurgudur; hiçbir yarış serisiyle bağı yoktur.</T>
      </Page>
      <Sheet open={ask !== null} onClose={() => setAsk(null)} title={ask === 'leave' ? 'Takımı bırakıyor musun?' : 'Oturumu kapat'} foot={<Btn label={ask === 'leave' ? 'Evet, bırak' : 'Kapat'} kind="bad" onPress={ask === 'leave' ? () => void leave() : out} />}>
        <T>{ask === 'leave' ? 'Takım bir bota geçer, bu sezonun jeton ödülünü kaybedersin. Geri alınamaz.' : 'Bu telefondaki misafir hesabına aynı telefonla yeniden girebilirsin.'}</T>
      </Sheet>
    </View>
  );
}

export default needHome(Settings);
