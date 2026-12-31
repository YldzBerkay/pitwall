/** What the game knows about a person, in plain words. The full text for the stores hangs on the same page of the web. */
import { View } from 'react-native';
import { C } from '@/theme';
import { Head, Page, Part } from '@/ui/screen';
import { T } from '@/ui/text';

const P = ({ children }: { children: string }) => <T c={C.ink2} style={{ fontSize: 16, lineHeight: 23 }}>{children}</T>;
export default function Privacy() {
  return (
    <Page pad share={0.28} head={<Head title="Gizlilik" note="Kısa ve açık." />}>
      <View>
        <Part first title="Ne tutuyoruz"><P>Seçtiğin padok adı, takımların, yarış sonuçların, jeton hareketlerin ve karakterin. Bağlarsan e-posta adresinin yalnız geri çevrilemeyen özeti ve şifrenin özeti. E-postanın kendisi sunucuda durmaz.</P></Part>
        <Part title="Ne tutmuyoruz"><P>Konumunu, rehberini, fotoğraflarını istemeyiz. İnternet adresin yalnız bölge önermek ve hesap açma hızını sınırlamak için o anda okunur, kaydedilmez.</P></Part>
        <Part title="Kim görür"><P>Lig arkadaşların padok adını, takımını ve sonuçlarını görür. Telsizde yalnız hazır sözler vardır, kimse sana serbest yazı gönderemez.</P></Part>
        <Part title="Reklam ve satın alma"><P>Reklamlar yalnız sen istersen açılır ve Google tarafından gösterilir. Kişiselleştirilmez, seni başka uygulamalarda izlemeyiz. Google reklamı seçmek ve sahte izlemeyi önlemek için telefonunun türünü ve bulunduğun şehri görebilir. Uygunsuz bir reklam görürsen Ayarlar sayfasından bildir. Ödemeyi App Store ya da Google Play alır, kart bilgin bize gelmez.</P></Part>
        <Part title="Silmek"><P>Ayarlar, Hesabımı sil. Hesabın, jetonların ve kariyerin hemen silinir, eski lig tablolarında adının yerine Eski patron yazar. Geri alınamaz.</P></Part>
      </View>
    </Page>
  );
}
