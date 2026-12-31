/** How it is played, on one page. */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { GREY_FINE, money } from '@pitwall/shared';
import { C } from '@/theme';
import { usePage } from '@/ui/layout';
import { Head, Page } from '@/ui/screen';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';

const CARDS: { t: string; b: string }[] = [
  { t: 'Bir gün', b: 'Günde üç kez bir dakika gir: parça geliştir, antrenmana çık, günün kararını ver. Sıralama 20.00, yarış 21.00. Yarış beş dakika sürer.' },
  { t: 'Araba', b: 'Altı parça var, her biri 20 seviye. Bir parçayı geliştirirken neye güç vereceğini seç: viraj, düzlük, lastik. Sıradaki pistler ne istiyorsa onu seçmek kazandırır. Yeni parça antrenmanda denenince arıza riski düşer.' },
  { t: 'Sürücüler', b: 'Her sürücünün bir tarzı var. Sıralama ustası önden başlar ama yarışta yerini korumakta zorlanır. Yarış ustası geriden gelir. Geçmenin zor olduğu pistte sıralama hızı, kolay olduğu pistte yarış hızı önemlidir.' },
  { t: 'Motorlar', b: 'Motor eskidikçe güç düşer, arıza artar. Motor sayfasında kaç hakkın kaldığı ve motorun kaç yarış daha gideceği yazar. Hakkın bitince yeni motor 10 sıra ceza getirir.' },
  { t: 'Zayıf takım', b: 'Son sıralardaki takımlar arabasını daha hızlı geliştirir. Her gün girersen sezon ortasında üst sıraları yakalarsın.' },
  { t: 'Rakipler', b: `Rakibin parçalarını görmek için casus gönder. Sürücüsüne teklif yap ya da takas et. Lig kuralları için oy ver.` },
  { t: 'Riskli geliştirme', b: `Riskli iş daha çok geliştirir. Üç yarış içinde yakalanırsan parça silinir, ${money(GREY_FINE)} ceza gelir. Rakibinden şüphelenirsen itiraz et.` },
  { t: 'İki para', b: 'Bütçe takımın parasıdır, sezon sonunda sıfırlanır. Jeton hesabında kalır: lig ve garaj açar, bekleme süresini kısaltır.' },
  { t: 'Sezon sonu', b: 'Aynı ligde yeni sezon başlar. Son yarışlarda gelecek sezonun arabasına çalışırsan önde başlarsın.' },
];

export default function HowTo() {
  const router = useRouter();
  const page = usePage(false, 0.3);
  return (
    <Page pad share={0.3} head={<Head title="Nasıl oynanır" note="Kısa açıklamalar." />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: page.wide ? 22 : 24 }}>
        {CARDS.map((c) => <View key={c.t} style={{ width: page.wide ? '45%' : '100%', flexGrow: 1, gap: 5 }}><T v="h2">{c.t}</T><T c={C.ink2} style={{ fontSize: 16, lineHeight: 23 }}>{c.b}</T></View>)}
      </View>
      <Btn label="Bir dakikalık deneme yarışı" style={{ marginTop: 28 }} onPress={() => router.push('/deneme')} />
    </Page>
  );
}
