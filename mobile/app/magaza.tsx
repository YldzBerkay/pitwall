/** The shop. It sells time and comfort, never speed: that sentence stands on the page. */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { JETON_PER_AD, PACKS, num } from '@pitwall/shared';
import { post } from '@/api/client';
import { useAdReady, watchAd } from '@/lib/ads';
import { buy, storePrices } from '@/lib/iap';
import { useSession } from '@/store/session';
import { CoinStack } from '@/scene/coins';
import { C, F, S, useTheme } from '@/theme';
import { Coin } from '@/ui/bits';
import { Kerb, Paint } from '@/ui/marks';
import { usePage } from '@/ui/layout';
import { Band, Head, Page } from '@/ui/screen';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needHome } from '@/ui/need';

function Shop() {
  const t = useTheme();
  const router = useRouter();
  const page = usePage(false, 0.5);
  const { home, refresh, setJeton } = useSession();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { void storePrices(PACKS.map((p) => p.sku)).then(setPrices); }, []);
  useAdReady(!!home && (home.ads.jetonLeft > 0 || (home.ads.leagueLeft ?? 1) > 0));
  if (!home) return null;
  const { jeton } = home.profile;
  const { ads } = home;
  const pay = async (sku: string) => {
    setBusy(sku);
    const r = await buy(sku);
    setBusy(null);
    if (!r.ok) return say(r.text, 'bad');
    setJeton(r.jeton);
    say('Jetonların hesabında.', 'good');
  };
  const film = async (placement: 'jeton' | 'league') => {
    setBusy(placement);
    const r = await watchAd({ placement }, home.profile.id);
    setBusy(null);
    if (!r.ok) return say(r.text, 'bad');
    say(placement === 'jeton' ? `${JETON_PER_AD} jeton geldi.` : 'Bir adım daha.', 'good');
    void refresh();
  };
  const slot = async () => {
    setBusy('slot');
    const r = await post<{ jeton: number }>('/wallet/slot');
    setBusy(null);
    if (!r.ok) return say(r.text, 'bad');
    say('Yeni garajın açıldı.', 'good');
    void refresh();
  };
  const ready = ads.ticket >= ads.ticketOf;
  const w = (page.head - S.edge * 2 - 3 * 10) / 4;
  return (
    <Page share={0.5} head={
      <Head title="Mağaza" close right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Coin size={24} /><T c={t.on} style={{ fontFamily: F.wideBold, fontSize: 27.5, lineHeight: 32 }}>{num(jeton)}</T></View>} style={{ paddingBottom: 0 }}>
        <View style={{ marginHorizontal: -S.edge, paddingHorizontal: S.edge, paddingTop: 22, marginTop: 'auto' }}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 118, backgroundColor: t.floor }} />
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            {PACKS.map((p, i) => (
              <Tap key={p.sku} feel="light" disabled={!!busy} accessibilityLabel={`${p.jeton} jeton, ${prices[p.sku] ?? p.tl}`} onPress={() => void pay(p.sku)} style={{ width: w, alignItems: 'center', paddingBottom: 14 }}>
                <CoinStack n={[2, 7, 14, 27][i]} width={page.wide ? Math.min(w * 0.92, (page.height - 176) / 3.1) : w * 0.92} />
                <T c="#FFFFFF" style={{ fontFamily: F.wideBold, fontSize: 20.5, lineHeight: 24, marginTop: 9 }}>{num(p.jeton)}</T>
                <View style={{ alignSelf: 'stretch', height: 44, borderRadius: 6, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 8, paddingHorizontal: 6 }}><T tab numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.05} style={{ fontFamily: F.tightBold, fontSize: 18 }}>{busy === p.sku ? 'Bekle' : prices[p.sku] ?? p.tl}</T></View>
              </Tap>
            ))}
          </View>
        </View>
      </Head>}>
      <Band style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 16, paddingBottom: 16 }}>
        <View style={{ flex: 1 }}><T v="h2">Bedava {JETON_PER_AD} jeton</T><T v="small" c={C.ink2} style={{ fontSize: 14 }}>{ads.jetonLeft ? `Bugün ${ads.jetonLeft} reklam hakkın var` : 'Bugünkü hakkın doldu, yarın yine gel'}</T></View>
        <Btn label={busy === 'jeton' ? 'Yükleniyor' : 'İzle'} kind="quiet" size="s" wide={false} icon={<Film color={ads.jetonLeft ? C.ink : C.ink3} />} disabled={!!busy || ads.jetonLeft <= 0} onPress={() => void film('jeton')} style={{ paddingHorizontal: 24 }} />
      </Band>
      <Band tone="asphalt" style={{ marginTop: 8 }}>
        <View style={{ padding: 18 }}>
          <Paint color="#FFFFFF" full w={4} />
          <T v="h1" c="#FFFFFF">Kendi ligini kur</T>
          <T c={C.asphaltInk2} style={{ marginTop: 3 }}>Arkadaşlarını kodla çağır, yarış saatini sen seç.</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, marginBottom: 9 }}><T v="strong" c="#FFFFFF">{ads.ticketOf} reklamın {ads.ticket}{'\u2019'}{['ı', 'i', 'si', 'ü', 'ü', 'i'][ads.ticket]} tamam</T><T v="small" c={C.asphaltInk2}>üç gün geçerli</T></View>
          <Kerb value={ads.ticket / ads.ticketOf} height={14} dark />
          <View style={{ gap: 10, marginTop: 18 }}>
            {ready ? <Btn label="Ligi kur" kind="light" onPress={() => router.push('/lig-kur')} /> : (
              <>
                <Btn label={busy === 'league' ? 'Reklam yükleniyor' : 'Reklam izle'} note={ads.leagueLeft === 0 ? 'yarın devam' : `${ads.ticketOf - ads.ticket} kaldı`} kind="light" disabled={!!busy || ads.leagueLeft === 0} onPress={() => void film('league')} />
                <Tap accessibilityLabel={`${home.prices.league} jetonla hemen kur`} disabled={jeton < home.prices.league} onPress={() => router.push('/lig-kur')} style={{ height: 50, borderRadius: 6, borderWidth: 2, borderColor: jeton < home.prices.league ? '#6A6D73' : '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }}><T v="h3" c={jeton < home.prices.league ? C.asphaltInk2 : '#FFFFFF'}>Hemen kur</T><Coin size={18} /><T v="row" c={jeton < home.prices.league ? C.asphaltInk2 : '#FFFFFF'}>{home.prices.league}</T></Tap>
              </>
            )}
          </View>
        </View>
      </Band>
      <Band title="Bir takım daha" right={`${home.slots} garaj`}>
        <T c={C.ink2}>Her garaja bir takım girer, her takım ayrı bir ligde yarışır. Şu an {home.leagues.length} takımın var, en çok {home.maxSlots} olabilir.</T>
        <Btn label={home.slots >= home.maxSlots ? 'Hepsi açık' : 'Yeni garaj aç'} note={home.slots >= home.maxSlots ? ' ' : `${home.prices.slot} jeton`} kind="quiet" style={{ marginTop: 14 }} disabled={!!busy || home.slots >= home.maxSlots || jeton < home.prices.slot} onPress={() => void slot()} />
      </Band>
      <T c={C.ink2} style={{ paddingHorizontal: S.edge, paddingTop: 18 }}>Jeton arabanı hızlandırmaz. Bekleme kısaltır, garaj ve lig açar. Hiç silinmez.</T>
    </Page>
  );
}
const Film = ({ color }: { color: string }) => <Svg width={24} height={18} viewBox="0 0 24 18"><Path d="M3 0h18a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3zM9.5 4.6v8.8l7.4-4.4z" fill={color} fillRule="evenodd" /></Svg>;

export default needHome(Shop);
