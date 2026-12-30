/** How it is played, on one page. */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { DUEL_ASKED, GREY_FINE, money } from '@pitwall/shared';
import { C } from '@/theme';
import { usePage } from '@/ui/layout';
import { Head, Page } from '@/ui/screen';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';

const CARDS: { t: string; b: string }[] = [
  { t: 'Bir gün', b: 'Sabah, öğlen ve akşamüstü birer dakika garaja uğra: işleri başlat, seansa çık, günün kararını ver. Sıralama 20.00, yarış 21.00. Yarış beş dakika sürer ve bütün lig aynı anda izler.' },
  { t: 'Araba', b: 'Altı parça, her biri yirmi seviye. Her işte parçaya bir yön de verirsin: düzlük mü, viraj mı? Önündeki beş pist hangisini istiyorsa o kazandırır. Yeni parça önce güven ister, yolda denenmeden kolay bozulur.' },
  { t: 'Motorlar', b: 'Araç başına sezonda birkaç motorun var. Her yarış eskir. Yenisini uzun düzlüklü piste sakla; hak bitince her yeni motor on sıra cezadır.' },
  { t: 'Zayıf takım', b: 'Sonda olan rüzgâr tünelinde daha çok saat alır ve öndekilere bakarak öğrenir. Her gün ilgilenen, sezonun ortasında büyükleri geçmeye başlar.' },
  { t: 'Rakipler', b: `Rakibin sayılarını göremezsin, casus gönderirsen üç yarış görürsün. Birine meydan oku: önde bitiren ligden ${money(DUEL_ASKED)} alır. Sürücüsüne teklif ver, takas et, kurallar için oy kullan.` },
  { t: 'Kuralın kenarı', b: `Gri alan çok getirir ama üç yarış boyunca yakalanabilirsin: parça gider, ${money(GREY_FINE)} ceza gelir. Rakibinden şüphelenirsen itiraz et; haklıysan kazanırsın.` },
  { t: 'İki para', b: 'Bütçe takımındır, sezon sonunda silinir; harca. Jeton hesabındır, kalır: lig açar, bekleme kısaltır, arabayı hızlandırmaz.' },
  { t: 'Sezon sonu', b: 'Aynı ligde yeni sezon başlar. Son haftalarda bir tezgâhı gelecek yılın aracına ayıran, kışı önde bitirir.' },
];

export default function HowTo() {
  const router = useRouter();
  const page = usePage(false, 0.3);
  return (
    <Page pad share={0.3} head={<Head title="Nasıl oynanır" note="Sekiz kısa kart." />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: page.wide ? 22 : 24 }}>
        {CARDS.map((c) => <View key={c.t} style={{ width: page.wide ? '45%' : '100%', flexGrow: 1, gap: 5 }}><T v="h2">{c.t}</T><T c={C.ink2} style={{ fontSize: 16, lineHeight: 23 }}>{c.b}</T></View>)}
      </View>
      <Btn label="Bir dakikalık deneme yarışı" style={{ marginTop: 28 }} onPress={() => router.push('/deneme')} />
    </Page>
  );
}
