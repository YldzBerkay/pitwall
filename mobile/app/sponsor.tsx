/** Eight places on the car, and the brands that want them. */
import { useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { DEAL, ZONE, ZONES, brandOf, money, openZones } from '@pitwall/shared';
import type { SponsorDeal, ZoneKey } from '@pitwall/shared';
import { CAR_STILL } from '@/scene/assets';
import { useLeague, useView } from '@/store/league';
import { C, S, useTheme } from '@/theme';
import { Slot } from '@/ui/marks';
import { usePage } from '@/ui/layout';
import { Head, Page, Part } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

/** A brand as it looks on the bodywork. */
export function Plate({ brand, height = 34 }: { brand: string; height?: number }) {
  const b = brandOf(brand);
  return <View style={{ backgroundColor: b.bg, height, paddingHorizontal: 13, justifyContent: 'center', alignSelf: 'flex-start', borderWidth: b.bg === '#FFFFFF' ? 1 : 0, borderColor: C.line }}><T c={b.fg} style={{ fontFamily: 'Archivo-WideBlack', fontSize: height * 0.46, lineHeight: height * 0.62 }}>{b.name}</T></View>;
}

function Offer({ d, onSign, busy }: { d: SponsorDeal; onSign: () => void; busy: boolean }) {
  return (
    <View style={{ backgroundColor: C.card, borderRadius: S.r, padding: 15, gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Plate brand={d.brand} /><T v="small" c={C.ink2}>{brandOf(d.brand).line}</T></View>
      <View><T v="h3">{DEAL[d.type].label}</T><T v="small" c={C.ink2}>{DEAL[d.type].text(d)}</T></View>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Her yarış</T><T v="row">{money(d.fee)}</T></View>
        <View style={{ flex: 1 }}><T v="small" c={C.ink2}>{d.bonus ? 'Başarırsan' : 'İmzada'}</T><T v="row" c={C.good}>+{money(d.bonus || d.signing)}</T></View>
        <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Süre</T><T v="row">{d.races} yarış</T></View>
      </View>
      <Btn label="İmzala" size="s" disabled={busy} onPress={onSign} />
    </View>
  );
}

function Sponsors() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const page = usePage(false, 0.42);
  const [zone, setZone] = useState<ZoneKey | null>(null);
  const open = openZones(v.me.facilities.marketing);
  const fee = Object.values(v.me.sponsors).reduce((s, d) => s + (d?.fee ?? 0), 0);
  const offers = v.me.offers.filter((o) => o.zone === zone);
  const signed = zone ? v.me.sponsors[zone] : null;
  return (
    <View style={{ flex: 1 }}>
      <Page pad share={0.42} contentContainerStyle={page.wide ? undefined : { paddingTop: 0 }} head={<Head title="Sponsorlar" note={fee ? `Her yarıştan sonra en az ${money(fee)} geliyor.` : 'Araban bomboş. Her boş alan her akşam kaçan para demek.'}>
        {CAR_STILL[v.me.key] && <Image source={CAR_STILL[v.me.key]} resizeMode="contain" accessibilityElementsHidden style={{ width: page.head - 20, height: Math.min(190, page.head * 0.46), marginLeft: -10, marginBottom: page.wide ? 0 : -26, marginTop: page.wide ? 'auto' : 0 }} />}
      </Head>}>
        {!page.wide && <View style={{ height: 14 }} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {ZONES.map((z) => {
            const d = v.me.sponsors[z];
            const on = open.includes(z);
            const n = v.me.offers.filter((o) => o.zone === z).length;
            return (
              <View key={z} style={{ width: '47%', flexGrow: 1 }}>
                <Tap accessibilityLabel={`${ZONE[z].label}: ${d ? `${brandOf(d.brand).name}, ${d.races} yarış kaldı` : on ? `boş, ${n} teklif` : 'kapalı'}`} onPress={() => (on ? setZone(z) : router.push('/tesis'))}>
                  <Slot on={!!d} color={on ? undefined : '#D3D4CE'} style={{ minHeight: 104 }}>
                    <T v="small" c={C.ink2}>{ZONE[z].label}</T>
                    {d ? <View style={{ gap: 6, marginTop: 8 }}><Plate brand={d.brand} height={28} /><T v="small" tab>{money(d.fee)}, {d.races} yarış kaldı</T></View>
                      : on ? <View style={{ marginTop: 8 }}><T v="h3" c={t.ink}>{n ? `${n} teklif var` : 'Teklif yok'}</T><T v="small" c={C.ink2}>{n ? 'Seç ve imzala' : 'Yarın yenileri gelir'}</T></View>
                        : <View style={{ marginTop: 9, flexDirection: 'row', gap: 6, alignItems: 'center' }}><Lock size={17} color={C.ink3} /><T v="small" c={C.ink2} style={{ flex: 1 }}>Pazarlama {ZONES.indexOf(z) - 2}. seviye</T></View>}
                  </Slot>
                </Tap>
              </View>
            );
          })}
        </View>
        <Part title="Bilmen gereken"><T c={C.ink2}>Teklifler her yarıştan sonra yenilenir ve şampiyonadaki yerine göre değişir. İmzaladığın alan, süresi dolana kadar o markanındır.</T></Part>
      </Page>
      <Sheet open={zone !== null} onClose={() => setZone(null)} title={zone ? ZONE[zone].label : ''} note={signed ? 'Bu alan dolu.' : 'Üç teklif, bir imza.'}>
        {signed ? (
          <View style={{ gap: 14, paddingBottom: 8 }}>
            <Plate brand={signed.brand} height={44} />
            <T>{DEAL[signed.type].text(signed)} Her yarış {money(signed.fee)}{signed.bonus ? `, başarırsan ${money(signed.bonus)} daha` : ''}. {signed.races} yarış kaldı.</T>
            <Btn label="Anlaşmayı boz" note={`${money(Math.min(2, signed.races) * signed.fee)} ceza`} kind="quiet" disabled={busy} onPress={() => void act({ do: 'dropSponsor', zone: zone! }).then((ok) => { if (ok) { say('Anlaşma bitti, alan boşaldı.'); setZone(null); } })} />
          </View>
        ) : <View style={{ gap: 12, paddingBottom: 8 }}>{offers.length ? offers.map((o) => <Offer key={o.id} d={o} busy={busy} onSign={() => void act({ do: 'sign', offer: o.id }).then((ok) => { if (ok) { say(`${brandOf(o.brand).name} artık arabanın üstünde.`, 'good'); setZone(null); } })} />) : <T c={C.ink2}>Bugün teklif yok. Yarıştan sonra yenileri gelir.</T>}</View>}
      </Sheet>
    </View>
  );
}

export default needLeague(Sponsors);
