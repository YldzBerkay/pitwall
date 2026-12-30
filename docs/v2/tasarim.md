# Pit Wall v2: oyun ve görünüm

30 Aralık 2026. Dayandığı araştırmalar: [OSM ve menajer oyunları](arastirma-osm.md), [2026 F1](arastirma-f1-2026.md), [gelir modeli](arastirma-gelir.md). Kodun kendisi `shared/src`; buradaki sayı koddakiyle çelişirse kod doğrudur.

## 1. Oyun tek cümlede

Bir F1 takımının patronusun. Günde üç dört kez, birer dakika garaja uğrar, işleri başlatırsın; her akşam aynı saatte lig arkadaşlarınla beş dakikalık canlı yarış koşulur.

## 2. Bir gün

Varsayılan yarış saati 21.00. Özel ligde 14.00-23.00 arası seçilir.

| Saat | Ne olur | Sen ne yaparsın |
|---|---|---|
| 08.00 | 1. antrenman açılır, pazar yenilenir, yeni reklam teklifleri gelir | Paketleri aç, tezgâhlara iş koy, seansa çık |
| 13.00 | 2. antrenman açılır | Uzun sürüş yap, sürücüyü çalıştır |
| 18.00 | 3. antrenman açılır | Ayarı bitir, yarış planını onayla |
| 20.00 | Sıralama turları. Araç ve ayar mühürlenir | Izgaraya bak, stratejiyi son kez değiştir |
| 21.00 | Yarış, 5 dakika canlı | İzle, istersen pite çağır ve tempo ver |
| 21.06 | Bülten, ödül, puan | Onarımı ve gece mesaisini başlat |

Seansı kaçıran cezalandırılmaz: açılan seans sıralamaya kadar açık kalır, hiç girmezsen asistan yarı değerinde yapar.

## 3. Sezon

| Tür | Yarış | Süre |
|---|---|---|
| Hızlı | 10 | 10 gün |
| Normal (herkese açık ligler) | 18 | 18 gün |
| Tam takvim | 24 | 24 gün |

Son yarıştan sonra bir gün kış arası var. **Aynı ligde ikinci sezon varsayılandır:** kalmak isteyen "Kalıyorum" der ya da son iki günde görünmüş olur. Araç yeniden çizilir (öğrendiğinin küçük payı kalır), bütçe sıfırlanır, tesislerin çoğu, sürücülerin ve kupa dolabın kalır.

## 4. Güçlenme

**Araç:** altı parça, her biri 20 seviye, dört seviyede bir yeni *evre*. Evre araçta gözle görülür: Tanıtım, İlk paket, Avrupa paketi, Yaz paketi, Son sürüm (2026'daki gerçek güncelleme dalgaları).

**Parça işi üç türlü:** Cesur (çabuk, riskli), Dengeli, Uzun mesai (2,3 kat süre, 1,85 kat getiri; günde bir giren için).

**Zayıf takım neden yetişir:** hepsi gerçek kurallardan.
- Rüzgâr tüneli payı: lider %58, sonuncu %125 (gerçekte %70-115).
- Kopyalama payı: en iyi parçadan geride olduğun her seviye için +%3, en çok +%30.
- Seviye maliyeti giderek artar: öndeki yokuş yukarı koşar.
- Pazar herkese eşit: genç al, çalıştır, sat.

**Ölçülen sonuç** (`sh shared/sim/all.sh`): son sıradaki takımı her gün ilgilenen biri aldığında en iyi aracı sezon başında 17-18., ortada 7-8., sonda 3-5. bitiriyor; ilk galibiyet ortalama 11-12. yarışta. Günde bir kez giren düşmüyor, ama yükselemiyor. Jetonla hızlandıran ile hızlandırmayan arasında ölçülebilir fark yok.

## 5. İki para

| | Bütçe (M) | Jeton |
|---|---|---|
| Nerede | Takımda | Hesapta |
| Ömür | Sezon sonunda silinir | Kalıcı |
| Kazanma | Yarış, sponsor, hedef, sürücü satışı | Sezon sonu, lider primi, 7 günlük seri, reklam, satın alma |
| Harcama | Parça, sürücü, tesis, antrenman | Lig kurma, takım yuvası, bekleme kısaltma, görünüm |

Aralarında kapı yok: jetonla bütçe alınamaz. Sebep hem adalet hem kural (Apple 3.1.1: satılan para silinemez).

Sezon sonu jetonu ekranda formülüyle yazar: sıra (150, 100, 70, 50...) + hedef tuttuysa 40 + beklentinin üstündeki her sıra için 12. Az insanlı ligde azalır, sezonun yüzde 60'ında görünmeyene ödenmez.

**Lider primi:** sezonun çeyreğinde, yarısında ve üç çeyreğinde lider 10, en çok yükselen takım 10 jeton alır. Para değil jeton, çünkü öndekine para vermek farkı açar.

## 6. Reklam ve mağaza

Yalnız isteğe bağlı ödüllü reklam; günde en çok 8. Banner ve araya giren reklam yok.

| Yer | Ödül | Sınır |
|---|---|---|
| Süren iş | 30 dakika kısalır | yarış başına 3 |
| Yarış sonu | Gelirin dörtte biri ek | yarış başına 1 |
| Mağaza | 2 jeton | günde 3 |
| Lig kurma | 5 reklam bir lig eder | 72 saatte birikir |

Araç üstünde 8 reklam alanı var (yan gövde, burun, arka kanat, motor kapağı, ön kanat, halo, kanat yanı, aynalar). Üçü açık başlar, Pazarlama seviyesi ötekileri açar. Dört anlaşma türü: Garanti, Puan, Podyum, Rekabet. Bugün markalar kurgu; ileride aynı alanlar gerçek markaya satılabilir.

Paketler: 100 / 550 / 1.200 / 2.600 jeton, ₺59,99 / 249,99 / 499,99 / 999,99.

## 7. Botlar

Boş koltuğu bot sürer ve insanla **aynı hamle kapısını** kullanır (`act`). Beş huy: fabrikacı, tüccar, riskçi, genç avcısı, sabırlı. Önündeki beş pistin istediğine göre parça seçer, stratejiyi oyuncunun gördüğü hesapla kurar, sürücüyü kazandıracağı yere göre alır, gece uyur. 1,5 gün görünmeyen oyuncunun takımına asistan bakar (onarım, güvenli iş), 4 gün görünmeyenin koltuğu açılır.

## 8. Görünüm: "Takımının rengi, senin dünyan"

Eski tema (siyah zemin, asit yeşili, mono yazı) bütünüyle gitti.

**Fikir.** Takımı seçince uygulama o rengi giyer. Üstte sahne: takım renginde, ışıklı, gerçek bir garaj; araban, mühendisin ve sen oradasın. Altta iş kâğıdı: açık renk, sakin, okunaklı. Yarış ekranı tek istisna: gece, koyu, yayın gibi.

**Pistin boyası arayüzün dili.** Üç işaret, başka süs yok:
1. *Izgara cebi:* asfalttaki açık ağızlı beyaz çerçeve. Bir şeyin **yeri** demektir: tezgâh, koltuk, reklam alanı. Boş cep eylem bekler.
2. *Kerb:* çapraz çizgili şerit. Yalnız **ilerleme** demektir.
3. *Pit tabelası:* siyah levha, sarı rakam. Yalnız **zaman ve tur** demektir.

**Renk.** Nötrler: beton `#F3F3F0`, kart `#FFFFFF`, çizgi `#DBDBD5`, mürekkep `#17181A`, ikinci `#5E6064`. Anlam: iyi `#12864F`, kötü `#C8321F`, jeton `#F2B22E`, ıslak `#2D78D6`. Takımsızken (giriş, takım seçimi) marka rengi bordo `#7E1226`.

**Yazı.** Tek aile, üç genişlik: Archivo Expanded (başlık ve büyük sayı), Archivo (metin), Archivo Condensed (tablo). Büyük harfle bağıran etiket yok, mono yazı yok.

**İnsanlar.** Mühendis Selin Duru her ekranda tek cümleyle sıradaki işi söyler. Yarışı Defne Karaca ve Kerem Aslan anlatır. Karakterler Cinekholm'den geldi, burada takım kıyafeti giyiyorlar.

**Ekranlar.** Garaj, Araç, Yarış, Kadro, Lig (alt çubuk). Üstüne açılanlar: Canlı yarış, Sonuç, Pazar, Sponsorlar, Tesisler, Takım sayfası, Bülten, Mağaza, Kariyer, Lig ve takım seçimi, Ayarlar.

**Kurallar.** Ekranda tek ana düğme. Aynı bilgi ekranda bir kez. Boş durum ne yapılacağını söyler. Dokunma alanı en az 44. Renk tek başına anlam taşımaz. Hareketi azalt ayarı sahneyi durdurur.

## 9. Lisans

Takım, sürücü, marka, pist adları ve pist çizgileri kurgu. "F1", "Formula 1", "Grand Prix" uygulama içinde ve mağaza adında geçmez. Yalnız ülke adları gerçek. Gerçek takım ve sürücüler ayrı ayrı lisans ister.
