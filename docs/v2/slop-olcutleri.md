# AI slop ölçütleri

Bir ekranın "yapay zekâ yapmış" gibi durup durmadığını ölçmek için. Her madde 0-3 puan: 0 yok, 1 iz var, 2 belirgin, 3 ekranı bu tanımlıyor. Toplam 30. **Az olan iyi.** Puan, ekrandaki bir ayrıntı gösterilmeden verilmez.

| # | Ölçüt | Ne zaman 3 | Kaynak |
|---|---|---|---|
| 1 | **Eş kutular** | Aynı boyda, aynı yapıda üç ve daha çok kart yan yana | supercharge, refero |
| 2 | **Odak yok** | Her bölüm eşit ağırlıkta, başlıklar ortada, göz bir yere kilitlenmiyor | supercharge |
| 3 | **Şerit istifi, bento** | Ekran, üst üste konmuş ayrı zeminli kutulardan oluşuyor; içerik kutuya göre bölünmüş | supercharge |
| 4 | **Varsayılan renk** | Krem kart, mor-mavi geçiş, vurgu rengi anlamsız yerlerde | supercharge, refero |
| 5 | **Süs fazlası** | Gölge, kabartma, eğiklik, bant, hap etiket, rozet; hiçbiri bilgi taşımıyor | supercharge |
| 6 | **Kopya figür** | Kişiler aynı pozda, aynı ifadede, aynı uzaklıkta; biri ötekinin rengi değişmiş hâli | oyuncu yorumları, Selim'in raporu |
| 7 | **Yer tutucu söz** | "Kolay, orta, zor" gibi her oyuna konabilecek etiketler; sayı ve ad bir şey anlatmıyor | supercharge |
| 8 | **Doldurma** | Karar için gerekmeyen, tekrarlanan ya da boşluk kapatan şeyler | supercharge |
| 9 | **Tek sesli yazı** | Hepsi büyük harf ya da hepsi aynı kalınlıkta; ya da sebepsiz üç ayrı yazı tipi | supercharge |
| 10 | **Yeri olmayan nesne** | Havada duran, kesilmiş, ışığı ve ölçüsü tutmayan parçalar; hazır parçalar yan yana dizilmiş | oyuncu yorumları |

İki soru da cevaplanır, puana girmez:

- **Logo değiştirme:** Başka bir oyunun adını koysan ekran yine olur mu?
- **Yazarı var mı:** Ekranda birinin bilerek verdiği, savunabileceği tek bir karar göster.

## Liste yetmez

Yalnız yasak listesine uymak ekranı başka bir aynılığa iter: önce mor geçiş gider, yerine krem kâğıt gelir, o da gidince bomboş bir sadelik kalır. Bu yüzden her düzeltme bir **karar** ile başlar: bu ekranda oyuncu ne hissetsin, hangi tek şeye baksın, bu sahne gerçekte nerede geçiyor?

Kaynaklar: [60+ Signs of AI Slop](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design), [Spot the Slop](https://world.hey.com/kostac/spot-the-slop-a-ui-designer-s-guide-to-fixing-ai-defaults-4c448c9c), [iki adımlı denetim](https://yage.ai/share/llm-ui-smells-two-step-audit-en-20261212.md), [refero anti-slop](https://raw.githubusercontent.com/referodesign/refero_skill/f78b4eccf112d7a179b92afeafdd7e8684560ac2/references/anti-ai-slop.md), `oyuncu-denemesi.md`.

## Lobi ölçümü, 30 Aralık 2026

Üç ayrı Sonnet ajanı, yalnız resimlere bakarak ölçtü. İkisi hangi ekranın yeni olduğunu bilmiyordu.

| Ekran | 1. ajan | 2. ajan (kör) | 3. ajan (kör) |
|---|---|---|---|
| Eski lobi (üç kart) | 24 | 27 | 24 |
| Uygulamadaki lobi | 15 | 16 | 18 |
| Garaj | 7 | 12 | |
| Yeni lobi, 1. tur | 9 | 5 | |
| Yeni lobi, 2. tur | | | 8 |
| Yeni lobi, son | | | 7 |
| Eski sözleşme | 18 | 22 | |
| Yeni sözleşme | 6 | 4 | 5, sonra 4 |

Aynı ekrana farklı ajanlar 5 puana kadar farklı not verdi; puanın kendisi değil, aynı ajanın iki ekran arasındaki farkı anlamlıdır.

**Karar:** lobi bir kutu listesi değil, gece pit yolu. Kendi garajının önünde başlarsın, yana kaydırınca kamera yürür, seni isteyen her takım kendi garajında durur. Zorluk etiketle değil sahneyle anlatılır: Jaguaré'nin arabası tekerleksiz sehpada ve kepengi yarı inik, Montclair'in dolabında üç kupa var ve adamı ayağına gelmiyor.

**Denetimle düzelenler:** teklifler ilk ekranda görünmüyordu (altta "Seni istiyorlar" ve hedefler), takımlar kıyaslanamıyordu (üçünde de aynı sırayla araba, kasa, ilk yarış), herkes aynı yerde duruyordu, komşu garajın arabası duvardan sızıyordu.

**Açık kalan:** araba ile yazı arasındaki asfalt boş. Bütün karakterlerin pantolonu ve botu aynı. "Kodla katıl" ve "Ligler" tasarımda henüz bir yere açılmıyor.
