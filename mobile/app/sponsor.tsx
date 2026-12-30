/** Eight places on the car, and the brands that want them. An offer is seen on the bodywork before it is signed. */
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { DEAL, ZONE, ZONES, brandOf, money, openZones } from '@pitwall/shared';
import type { SponsorDeal, ZoneKey } from '@pitwall/shared';
import { CarStage } from '@/scene/car-stage';
import { TryOn } from '@/screens/try-on';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

/** A brand as it looks on the bodywork. */
export function Plate({ brand, height = 34 }: { brand: string; height?: number }) {
  const b = brandOf(brand);
  return <View style={{ backgroundColor: b.bg, height, paddingHorizontal: 13, justifyContent: 'center', alignSelf: 'flex-start', borderWidth: b.bg === '#FFFFFF' ? 1 : 0, borderColor: C.line }}><T c={b.fg} style={{ fontFamily: F.wide, fontSize: height * 0.46, lineHeight: height * 0.62 }}>{b.name}</T></View>;
}

/** What stands on an empty place while nothing is chosen for it: here goes the advert. */
const EMPTY = { text: 'BURASI', bg: '#D7F05B', fg: '#14191B' };

/** The eight places in one row; a coloured bar means money is coming in from there. */
function Places({ zone, onZone }: { zone: ZoneKey; onZone: (z: ZoneKey) => void }) {
  const v = useView();
  const t = useTheme();
  const open = openZones(v.me.facilities.marketing);
  const row = useRef<ScrollView>(null);
  const at = useRef<Partial<Record<ZoneKey, number>>>({});
  // The chosen place is never outside the row.
  const show = (x: number) => row.current?.scrollTo({ x: Math.max(0, x - 70), animated: true });
  useEffect(() => { const x = at.current[zone]; if (x !== undefined) show(x); }, [zone]);
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: S.edge, gap: 8 }}>
      {ZONES.map((z) => {
        const on = z === zone;
        const d = v.me.sponsors[z];
        const shut = !open.includes(z);
        const n = v.me.offers.filter((o) => o.zone === z).length;
        const sub = d ? brandOf(d.brand).name : shut ? 'kapalı' : n ? `${n} teklif` : 'boş';
        return (
          <View key={z} onLayout={(e) => { at.current[z] = e.nativeEvent.layout.x; if (z === zone) show(e.nativeEvent.layout.x); }}><Tap accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${ZONE[z].label}, ${sub}`} onPress={() => onZone(z)} style={{ minHeight: 54, paddingHorizontal: 13, justifyContent: 'center', borderRadius: 6, backgroundColor: on ? t.nav : C.card, borderWidth: 1, borderColor: on ? t.nav : C.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{shut && <Lock size={14} color={on ? '#FFFFFF' : C.ink3} />}<T c={on ? '#FFFFFF' : shut ? C.ink3 : C.ink} style={{ fontFamily: F.big, fontSize: 18.5, lineHeight: 22 }}>{ZONE[z].label}</T></View>
            <T c={on ? '#FFFFFF' : d ? C.good : C.ink2} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 19 }}>{sub}</T>
          </Tap></View>
        );
      })}
    </ScrollView>
  );
}

/** One offer in one line: who, how much, and what for. Touching it puts it on the car. */
function Offer({ d, on, onPress }: { d: SponsorDeal; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Tap accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${brandOf(d.brand).name}, her yarış ${money(d.fee)}, ${d.races} yarış. ${DEAL[d.type].text(d)}`} onPress={onPress} style={{ paddingHorizontal: S.edge - 4, paddingVertical: 12, borderLeftWidth: 4, borderLeftColor: on ? t.ink : 'transparent', backgroundColor: on ? t.tint : C.card, borderTopWidth: 1, borderTopColor: C.line, gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Plate brand={d.brand} height={36} />
        <View style={{ alignItems: 'flex-end' }}><T style={{ fontFamily: F.say, fontSize: 23, lineHeight: 26 }}>{money(d.fee)}</T><T c={C.ink2} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 18 }}>her yarış, {d.races} yarış</T></View>
      </View>
      <T style={{ fontFamily: F.lean, fontSize: 17.5, lineHeight: 21 }}>{DEAL[d.type].text(d)} <T c={C.good} style={{ fontFamily: F.big, fontSize: 17.5 }}>{d.bonus ? 'Prim' : 'İmzada'} +{money(d.bonus || d.signing)}</T></T>
    </Tap>
  );
}

function Sponsors() {
  const v = useView();
  const router = useRouter();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const open = openZones(v.me.facilities.marketing);
  const [zone, setZone] = useState<ZoneKey>(() => open.find((z) => !v.me.sponsors[z] && v.me.offers.some((o) => o.zone === z)) ?? 'sidepod');
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setPicked(null), [zone]);
  const signed = v.me.sponsors[zone];
  const shut = !open.includes(zone);
  const offers = shut || signed ? [] : v.me.offers.filter((o) => o.zone === zone);
  const offer = offers.find((o) => o.id === picked);
  const b = offer && brandOf(offer.brand);
  const show = signed ? undefined : { zone, decal: b ? { text: b.name, bg: b.bg, fg: b.fg } : EMPTY };
  const fee = Object.values(v.me.sponsors).reduce((s, d) => s + (d?.fee ?? 0), 0);
  const sign = async () => {
    if (!offer || !(await act({ do: 'sign', offer: offer.id }))) return;
    say(`${brandOf(offer.brand).name} artık arabanda.`, 'good');
  };
  const foot = signed ? <Btn label="Anlaşmayı boz" note={`${money(Math.min(2, signed.races) * signed.fee)} ceza`} kind="quiet" disabled={busy} onPress={() => void act({ do: 'dropSponsor', zone }).then((ok) => { if (ok) say('Alan boşaldı.'); })} />
    : shut ? <Btn label="Pazarlamayı büyüt" note={`${ZONES.indexOf(zone) - 2}. seviye`} onPress={() => router.push('/tesis')} />
      : <Btn label={offer ? 'İmzala' : offers.length ? 'Bir teklif seç' : 'Bugün teklif yok'} note={offer ? `${money(offer.fee)} / yarış` : ' '} disabled={busy || !offer} onPress={() => void sign()} />;
  return (
    <TryOn title="Reklamlar" car={(insets) => <CarStage look={v.me.look} zone={zone} show={show} insets={insets} style={{ flex: 1 }} />} foot={foot}>
      <Places zone={zone} onZone={setZone} />
      <View style={{ marginTop: 14 }}>
        {signed ? (
          <View style={{ paddingHorizontal: S.edge, gap: 10 }}>
            <Plate brand={signed.brand} height={44} />
            <T style={{ fontFamily: F.big, fontSize: 21, lineHeight: 26 }}>Her yarış {money(signed.fee)}, {signed.races} yarış kaldı</T>
            <T c={C.ink2}>{DEAL[signed.type].text(signed)}{signed.bonus ? ` Prim ${money(signed.bonus)}.` : ''}</T>
          </View>
        ) : shut ? <T c={C.ink2} style={{ paddingHorizontal: S.edge }}>Bu alan pazarlama tesisi büyüyünce açılır.</T>
          : offers.length ? <View accessibilityRole="radiogroup" style={{ borderBottomWidth: 1, borderBottomColor: C.line }}>{offers.map((o) => <Offer key={o.id} d={o} on={o.id === picked} onPress={() => setPicked(o.id)} />)}</View>
            : <T c={C.ink2} style={{ paddingHorizontal: S.edge }}>Yarıştan sonra yeni teklifler gelir.</T>}
      </View>
      {fee > 0 && <T c={C.ink2} style={{ paddingHorizontal: S.edge, marginTop: 16, fontFamily: F.big, fontSize: 18, lineHeight: 22 }}>Reklamlardan her yarış {money(fee)}</T>}
    </TryOn>
  );
}

export default needLeague(Sponsors);
