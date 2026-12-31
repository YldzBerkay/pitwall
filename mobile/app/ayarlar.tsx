import { useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { teamInfo } from '@pitwall/shared';
import { post } from '@/api/client';
import { adChoices, openAdChoices } from '@/lib/ads';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { C, useTheme } from '@/theme';
import { Head, Page, Part } from '@/ui/screen';
import { Seg, TeamMark } from '@/ui/bits';
import { TeamsSheet } from '@/screens/teams';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needHome } from '@/ui/need';
import { Field } from './basla';

const ROWS = [
  { key: 'notify', label: 'Hatırlatmalar', note: 'İş bitince ve yarıştan beş dakika önce' },
  { key: 'sound', label: 'Sesler', note: 'Garaj, yarış ve telsiz. Sessiz modda çalmaz' },
  { key: 'voice', label: 'Sesli anlatım', note: 'Defne ve Kerem yarışı sesli anlatır' },
  { key: 'haptics', label: 'Titreşim', note: 'Dokunuşlarda ve büyük anlarda' },
  { key: 'calm', label: 'Hareketi azalt', note: 'Garaj sahnesi durur, pil az gider' },
] as const;

function Settings() {
  const t = useTheme();
  const router = useRouter();
  const { settings, set, home, signOut } = useSession();
  // Opened from the lobby one stands outside every team, so there is no team to speak of.
  const lobby = useLocalSearchParams<{ yer?: string }>().yer === 'lobi';
  const now = useLeague((s) => s.view);
  const view = lobby ? null : now;
  const [teams, setTeams] = useState(false);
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
  // Google's page for the answer about ads: only where the law asks for it.
  const [choices, setChoices] = useState(false);
  useEffect(() => { void adChoices().then(setChoices); }, []);
  const report = async () => {
    const r = await post<{ ok: boolean }>('/ads/report');
    if (!r.ok) return say(r.text, 'bad');
    say(r.data.ok ? 'Teşekkürler. Son izlediğin reklamı inceleyeceğiz.' : 'Son bir günde izlediğin reklam yok.', r.data.ok ? 'good' : 'plain');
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
        {view && (
          <Part first title="Bu takım">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
              <TeamMark team={view.me.key} size={44} />
              <View style={{ flex: 1 }}><T v="h3">{teamInfo(view.me.key).name}</T><T v="small" c={C.ink2}>{view.config.name} ligi, {view.table.indexOf(view.me.key) + 1}. sıra</T></View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <View style={{ flex: 1 }}><Btn label="Takım değiştir" kind="quiet" size="s" onPress={() => setTeams(true)} /></View>
              <View style={{ flex: 1 }}><Btn label="Takımı bırak" kind="quiet" size="s" onPress={() => setAsk('leave')} /></View>
            </View>
          </Part>
        )}
        <Part first={!view} title="Oyun">
          {ROWS.map((r, i) => (
            <Pressable key={r.key} accessible={false} onPress={() => set({ [r.key]: !settings[r.key] })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flex: 1 }}><T v="h3">{r.label}</T><T v="small" c={C.ink2}>{r.note}</T></View>
              <Switch style={{ alignSelf: 'center' }} accessibilityLabel={r.label} value={settings[r.key]} onValueChange={(x) => set({ [r.key]: x })} trackColor={{ true: t.ink, false: '#CFCFC9' }} thumbColor="#FFFFFF" {...({ activeThumbColor: '#FFFFFF' } as object)} ios_backgroundColor="#CFCFC9" />
            </Pressable>
          ))}
          <T v="h3" style={{ marginTop: 14, marginBottom: 9 }}>Ekran yönü</T>
          <Seg items={[{ key: 'auto', label: 'Otomatik' }, { key: 'tall', label: 'Dikey' }, { key: 'wide', label: 'Yatay' }]} value={settings.turn} onChange={(turn) => set({ turn })} />
        </Part>
        <Part title="Hesabın">
          <T v="h3">{home?.profile.nickname}</T>
          <T v="small" c={C.ink2} style={{ marginTop: 2 }}>{home?.linked ? 'E-postana bağlı. Yeni telefonda "Hesabım var" ile girersin.' : 'Bu hesap yalnız bu telefonda. Uygulamayı silersen takımın kaybolur.'}</T>
          <View style={{ marginTop: 14, gap: 10 }}>
            {!home?.linked && <Btn label="E-postama bağla" kind="quiet" size="s" onPress={() => setAsk('link')} />}
            <Btn label="Kariyerin" kind="quiet" size="s" onPress={() => router.push('/kariyer')} />
            <Btn label="Oturumu kapat" kind="quiet" size="s" onPress={() => setAsk('out')} />
          </View>
        </Part>
        <Part title="Yardım">
          <View style={{ gap: 10 }}>
            <Btn label="Nasıl oynanır" kind="quiet" size="s" onPress={() => router.push('/nasil')} />
            <Btn label="Gizlilik" kind="quiet" size="s" onPress={() => router.push('/gizlilik')} />
            <Btn label="Uygunsuz reklamı bildir" kind="quiet" size="s" onPress={() => void report()} />
            {choices && <Btn label="Reklam izinlerin" kind="quiet" size="s" onPress={() => void openAdChoices()} />}
          </View>
          <Tap accessibilityLabel="Hesabımı sil" onPress={() => { setWord(''); setAsk('delete'); }} style={{ minHeight: 48, marginTop: 6, justifyContent: 'center', alignItems: 'center' }}><T v="strong" c={C.bad}>Hesabımı sil</T></Tap>
        </Part>
        <T v="small" c={C.ink2} style={{ marginTop: 24 }}>Pit Wall bağımsız bir oyundur. Buradaki takımlar, sürücüler, markalar ve pistler kurgudur; hiçbir yarış serisiyle bağı yoktur.</T>
      </Page>
      <TeamsSheet open={teams} onClose={() => setTeams(false)} onEntered={() => { if (router.canDismiss()) router.dismissAll(); router.replace('/garaj'); }} />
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
