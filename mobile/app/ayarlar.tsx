import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { teamInfo } from '@pitwall/shared';
import { post } from '@/api/client';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, useTheme } from '@/theme';
import { Head, Page, Part } from '@/ui/screen';
import { Seg } from '@/ui/bits';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needHome } from '@/ui/need';
import { Field } from './basla';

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
  const [ask, setAsk] = useState<'leave' | 'out' | 'link' | 'delete' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const link = async () => {
    setBusy(true);
    const r = await post('/me/link', { email: email.trim(), password });
    setBusy(false);
    if (!r.ok) return say(r.text, 'bad');
    setAsk(null);
    say('Hesabın artık e-postanda da duruyor.', 'good');
    void useSession.getState().refresh();
  };
  const erase = async () => {
    setBusy(true);
    const r = await post('/me/delete', { confirm: 'SİL' });
    setBusy(false);
    if (!r.ok) return say(r.text, 'bad');
    useSession.setState({ secret: null, guest: null });
    out();
  };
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
          <Pressable key={r.key} accessible={false} onPress={() => set({ [r.key]: !settings[r.key] })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}><T v="h3">{r.label}</T><T v="small" c={C.ink2}>{r.note}</T></View>
            <Switch style={{ alignSelf: 'center' }} accessibilityLabel={r.label} value={settings[r.key]} onValueChange={(x) => set({ [r.key]: x })} trackColor={{ true: t.ink, false: '#CFCFC9' }} thumbColor="#FFFFFF" {...({ activeThumbColor: '#FFFFFF' } as object)} ios_backgroundColor="#CFCFC9" />
          </Pressable>
        ))}
        <Part title="Ekran yönü"><Seg items={[{ key: 'auto', label: 'Telefonla döner' }, { key: 'tall', label: 'Dikey' }, { key: 'wide', label: 'Yatay' }]} value={settings.turn} onChange={(turn) => set({ turn })} /></Part>
        <Part title="Hesabın">
          <T>{home?.profile.nickname}</T>
          <T v="small" c={C.ink2} style={{ marginTop: 2 }}>{home?.linked ? 'E-postana bağlı. Yeni telefonda "Hesabım var" ile girersin.' : 'Bu hesap yalnız bu telefonda. Uygulamayı silersen takımın kaybolur.'}</T>
          {!home?.linked && <Btn label="E-postama bağla" kind="quiet" size="s" onPress={() => setAsk('link')} style={{ marginTop: 12 }} />}
        </Part>
        <View style={{ marginTop: 30, gap: 10 }}>
          {view && <Btn label={`${teamInfo(view.me.key).short} takımını bırak`} kind="quiet" onPress={() => setAsk('leave')} />}
          <Btn label="Oturumu kapat" kind="quiet" onPress={() => setAsk('out')} />
          <Btn label="Nasıl oynanır" kind="quiet" onPress={() => router.push('/nasil')} />
          <Btn label="Gizlilik" kind="quiet" onPress={() => router.push('/gizlilik')} />
          <Tap accessibilityLabel="Hesabımı sil" onPress={() => { setWord(''); setAsk('delete'); }} style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}><T v="strong" c={C.bad}>Hesabımı sil</T></Tap>
        </View>
        <T v="small" c={C.ink2} style={{ marginTop: 30 }}>Pit Wall bağımsız bir oyundur. Buradaki takımlar, sürücüler, markalar ve pistler kurgudur; hiçbir yarış serisiyle bağı yoktur.</T>
      </Page>
      <Sheet open={ask === 'leave' || ask === 'out'} onClose={() => setAsk(null)} title={ask === 'leave' ? 'Takımı bırakıyor musun?' : 'Oturumu kapat'} foot={<Btn label={ask === 'leave' ? 'Evet, bırak' : 'Kapat'} kind="bad" onPress={ask === 'leave' ? () => void leave() : out} />}>
        <T>{ask === 'leave' ? 'Takım bir bota geçer, bu sezonun jeton ödülünü kaybedersin. Geri alınamaz.' : home?.linked ? 'E-postan ve şifrenle yeniden girebilirsin.' : 'Bu telefondaki misafir hesabına aynı telefonla yeniden girebilirsin.'}</T>
      </Sheet>
      <Sheet open={ask === 'link'} onClose={() => setAsk(null)} title="E-postana bağla" note="Hesabın aynı kalır, ikinci bir anahtarı olur." foot={<Btn label={busy ? 'Bağlanıyor' : 'Bağla'} disabled={busy || !email.includes('@') || password.length < 8} onPress={() => void link()} />}>
        <View style={{ gap: 14 }}>
          <Field label="E-posta" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Field label="Şifre, en az 8 karakter" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
        </View>
      </Sheet>
      <Sheet open={ask === 'delete'} onClose={() => setAsk(null)} title="Hesabını sil" note="Hemen olur ve geri alınamaz." foot={<Btn label={busy ? 'Siliniyor' : 'Her şeyi sil'} kind="bad" disabled={busy || word.trim().toLocaleUpperCase('tr') !== 'SİL'} onPress={() => void erase()} />}>
        <View style={{ gap: 14 }}>
          <T>Takımların botlara geçer. {home?.profile.jeton ?? 0} jetonun, kariyerin ve kupaların silinir. Satın aldığın jetonlar da geri gelmez.</T>
          <Field label="Eminsen SİL yaz" value={word} onChangeText={setWord} autoCapitalize="characters" autoCorrect={false} />
        </View>
      </Sheet>
    </View>
  );
}

export default needHome(Settings);
