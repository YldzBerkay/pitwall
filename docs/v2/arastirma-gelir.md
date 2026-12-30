# Araştırma: gelir, reklam, fiyat, tutundurma, adalet, hukuk, lansman

Tarih: 30 Aralık 2026. Hedef: ücretsiz, çok oyunculu, asenkron F1 temalı menajerlik oyunu (iOS + Android), önce Türkiye.

İşaretler: **[D]** kaynağın kendisi açılıp okundu. **[Ö]** yalnızca arama özeti, asıl sayfadan teyit edilmedi. **[?]** doğrulanamadı. **[Y]** benim yorumum / tasarım önerim.

## 0. Önce bilinmesi gerekenler

| # | Bulgu | Sonuç |
|---|---|---|
| 1 | F1 kelime markaları oyun adlandırmada kullanılamaz; takım ve pilot hakları ayrı lisans ister ([F1 kılavuzu](https://www.formula1.com/en/toolbar/guidelines.html)) [D] | Gerçek takım, pilot, logo, "F1", "Grand Prix" markalaşmada kullanılmasın. Kurgu takım/pilot/pist [Y] |
| 2 | Satın alınan oyun içi para süresi dolamaz ([Apple 3.1.1](https://developer.apple.com/app-store/review/guidelines/)) [D] | Sezonda sıfırlanan yumuşak para **parayla alınamaz**; sert paradan yumuşağa çevrim de yapılmamalı [Y] |
| 3 | Reklam izleterek teşvik serbest: Apple 3.2.2(x) reklam izlemeyi açıkça sayıyor ([kılavuz](https://developer.apple.com/app-store/review/guidelines/)) [D] | "Lig kur: jeton öde veya N reklam izle" uygulanabilir |
| 4 | AdMob: ödül devredilemez olmalı, nakit/hediye kartı yasak, ödül ve gereken reklam sayısı önceden yazılmalı ([politika](https://support.google.com/admob/answer/7313578?hl=en)) [D] | Reklamla kazanılan jeton başkasına hediye edilemez, transfer pazarında el değiştiremez [Y] |
| 5 | Türkiye'de ödüllü reklam geliri düşük (~$2,5-4,9 eCPM) | Reklam tek başına taşımaz; IAP + sezon bileti asıl gelir [Y] |
| 6 | AB Dijital Adalet Yasası teklifi (11 Kasım 2026): reşit olmayanlara pay-to-win ve paralı kasa yasağı ([Liaise](https://www.liaiseadvocaten.nl/en/digital-fairness-act-video-games/)) [D] | Kasa ve paralı performans gücü hiç konmasın [Y] |
| 7 | Türkiye GP'si 1-3 Ekim 2027'de İstanbul Park'a dönüyor ([TOSFED](https://turkishgp.tosfed.org.tr/en), [FIA](https://www.fia.com/news/formula-1-returns-turkiyes-istanbul-park-2027-part-new-five-year-agreement)) [Ö] | En büyük pazarlama penceresi |

## 1. Ödüllü reklam pratiği

### 1.1 eCPM (1000 gösterim, USD)

| Pazar / kaynak | Ödüllü | Geçiş | Banner | Not |
|---|---|---|---|---|
| Türkiye, iOS ([eCPM Bazaar](https://ecpmbazaar.com/ecpm-benchmarks/)) [D] | 4,90 | 2,84 | 0,22 | "2027" projeksiyonu, yöntemi zayıf |
| Türkiye, Android casual ([MonetizationGuy](https://monetizationguy.com/ad-revenue-calculator)) [Ö] | ~2,50 | ~1,10 | ~0,10 | Ölçüm değil, tahmin |
| ABD iOS ([eCPM Bazaar](https://ecpmbazaar.com/ecpm-benchmarks/)) [D] | 21,80 | 12,64 | 0,98 | |
| K. Amerika iOS / Android ([Playio](https://blog.playio.co/mobile-game-ecpm-benchmarks-2026)) [D] | 13,6 / 9,0 | 10,4 / 9,6 | ~0,4-0,5 | Appodeal grafiklerinden okunmuş |
| Avrupa iOS / Android (aynı) [D] | 8,9 / 5,1 | 5,3 / 3,6 | | |
| Orta Doğu iOS / Android (aynı) [D] | 8,4 / 2,4 | 3,3 / 1,6 | | |

Ocak'ta eCPM belirgin düşer, Q4 %20-40 yüksektir ([Playio](https://blog.playio.co/mobile-game-ecpm-benchmarks-2026)) [D]. Lansman tahmininde Q1 için düşük uç alınmalı [Y].

**Kaba Türkiye hesabı [Y, varsayım]:** DAU'nun %40'ı izliyor, izleyen başına 3,5 reklam = 1,4 gösterim/DAU. $3 eCPM ile ARPDAU ≈ $0,0042. 10.000 DAU ≈ $42/gün ≈ $1.260/ay. 100.000 DAU ≈ $12.600/ay.

### 1.2 Katılım, sıklık, tutundurmaya etki

| Konu | Sayı | Güven |
|---|---|---|
| Ödüllü reklam izleyen DAU payı (Unity 2024, ikinci el): kelime %38,4, RPG %37,6, casual %36 ([derleme](https://moonetix.com/academy/monetization/mobile-game-monetization-statistics)) | spor ayrımı yok | [Ö] |
| Genel "opt-in" hedefi %40-70 | satıcı blogu | [Ö] |
| Strateji oyunlarında öneri: oturumda 2-4, günde 8-12 tavan ([Playio](https://blog.playio.co/ad-placement-mobile-games)) | satıcı önerisi | [Ö] |
| İlk hafta ödüllü izleyenlerde D30 çok daha yüksek ([NextApp](https://www.nextappinc.com/blog/mobile-game-monetization-statistics)) | **korelasyon**, nedensellik değil | [Ö] |
| İzleyenler IAP'ye 4,5 kat daha yatkın (Tapjoy, [aktaran](https://www.gamebizconsulting.com/blog/do-ads-hurt-in-app-purchase-revenue-in-mobile-games)) | korelasyon | [Ö] |
| Spor oyunlarında iOS ATT izni %54,1, oyun geneli ~%38-39 ([Adjust 2025](https://www.adjust.com/blog/att-opt-in-rates-2025)) | reklam opt-in'i değil, takip izni | [Ö] |

En iyi yerleşimler (menajerlik döngüsüne göre [Y]): süre kısaltma, yarış sonu sponsor geliri 2x, günlük ücretsiz jeton, ek antrenman/test turu (bilgi verir, güç vermez), lig kurma.

"Retry" (yarışı tekrar) çok oyunculu ligde **konmamalı** [Y].

### 1.3 Geçiş (interstitial) reklamı zarar verir mi?

Kanıt karışık:

| Deney | Sonuç |
|---|---|
| Ödeme yapmayan, 1 aydan eski oyunculara maç sonrası geçiş ([PocketGamer](https://www.pocketgamer.biz/what-five-in-game-ad-experiments-taught-us-about-player-behaviour-and-revenue/)) [D] | Reklam ARPDAU +%23; sıralama değiştirmek +%24 |
| Geçişler kaldırıldı, LatAm stüdyo vakası ([Loomit](https://loomit.ai/blog/interstitial-removal-and-iap-impact-a-study)) [D] | Reklam ARPDAU −%66, IAP ARPDAU +%50, toplam −%10; rastgele atama yok |

AdMob kuralları ([yasaklı kullanımlar](https://support.google.com/admob/answer/6201362?hl=en)) [D]: açılışta/çıkışta geçiş yok; iki kullanıcı eyleminde en fazla bir; beklenmedik anda açılmaz.

Karar önerisi [Y]: **lansmanda geçiş ve banner yok.** İkinci sezondan sonra, yalnızca hiç ödeme yapmamış ve 30+ günlük oyuncuda, yarış sonucu ekranından çıkarken günde en fazla 1, A/B testiyle.

### 1.4 AdMob ödüllü reklam kontrol listesi ([politika](https://support.google.com/admob/answer/7313578?hl=en)) [D]

- Kullanıcı açıkça "izle" der; kapatabilir/atlayabilir; atlamak oyunu engellemez.
- Gereken eylem ve ödül her gösterimden önce yazılır ("3 reklam izle, lig kur").
- Ödül devredilemez; nakit, kripto, hediye kartı olamaz.
- Rastgele ödül serbest ama olasılık önceden gösterilir (biz kullanmayalım [Y]).
- "Bizi desteklemek için izle" gibi yönlendirici metin/ikon yasak.
- **SSV:** imzalı sunucu geri çağrısı; `custom_data` ile yerleşim/işlem kimliği taşınır ([AdMob SSV](https://developers.google.com/admob/android/ssv)) [Ö]. Google anında istemci ödülü + sonradan doğrulama önerir; sert para ve lig kurma için **SSV'yi bekle** [Y]. Tavanlar sunucuda sayılsın, işlem kimliği tekil olsun.

### 1.5 Oyun dünyası içi sponsor reklamı (billboard)

| Sağlayıcı | Durum (2026) | Güven |
|---|---|---|
| Anzu | Aktif, ölçekli intrinsic platform ([inceleme](https://nofluffadvisory.com/research/gaming-advertising-2026/)) | [Ö] |
| Gadsme | Aktif, genişliyor (aynı) | [Ö] |
| Bidstack | İşletmecisi Haziran 2026'dan beri tasfiyede deniyor (aynı) | [?] tek kaynak |
| AdInMo | Sitesi Temmuz 2026'dan beri hata veriyor deniyor (aynı) | [?] tek kaynak |

CPM ve asgari DAU şartı bulunamadı [?]. Öneri [Y]: V1'de billboard'lar **kurgu sponsor** (ligin kimliği + kendi paketlerimizin tanıtımı); 50k+ DAU'da Anzu/Gadsme ile görüş. 2D/menü ağırlıklı oyunda gösterim az olur.

## 2. Uygulama içi satın alma

### 2.1 Rakip fiyatları (App Store sayfaları, 30 Aralık 2026) [D]

| Oyun | ABD | Türkiye |
|---|---|---|
| OSM ([US](https://apps.apple.com/us/app/id400201466), [TR](https://apps.apple.com/tr/app/id400201466?l=tr)) | Small $0,99 / $1,99; Elite $4,99; Medium $4,99; Large $9,99; X-Large $19,99; Boss $24,99 / $99,99; Super $49,99; Progression $2,49 | Small ₺41,99 / ₺85,99; Medium ₺209,99; Elite ₺209,99; Large ₺419,99; X-Large ₺859,99; Progression ₺109; Gold ₺134,99; Team of Week ₺284,99 |
| F1 Clash ([US](https://apps.apple.com/us/app/id1434561536), [TR](https://apps.apple.com/tr/app/id1434561536?l=tr)) | Bucks $0,99-$99,99; Premium Pit Pass $4,99; yıllık Pit Pass Premium $9,99; Golden Spin $0,99 | Bucks ₺59,99 / 299,99 / 599,99 / 1.299,99 / 2.999,99 / 5.999,99; Pit Pass ₺299,99; yıllık ₺599,99 |
| Top Eleven ([US](https://apps.apple.com/us/app/id459035295), [TR](https://apps.apple.com/tr/app/id459035295?l=tr)) | 14 jeton $1,99; 37 $4,99; 80 $9,99; 176 $19,99 | 14 ₺119,99; 37 ₺299,99; 80 ₺599,99; 176 ₺1.299,99 |
| iGP Manager ([US](https://apps.apple.com/us/app/id1214711127), [TR](https://apps.apple.com/tr/app/id1214711127?l=tr)) | 6 jeton $0,99 … 500 $40,99; VIP abonelik $5,99 | 6 ₺59,99; 40 ₺299,99; 85 ₺599,99; 180 ₺1.199,99; 500 ₺2.999,99; VIP ₺399,99 |

Notlar:
- OSM paketlerindeki Boss Coin adetleri ve lig kurma ücreti doğrulanamadı [?]. Forum/rehberlerde: Boss Coin süre atlamada ve hazırlık maçında harcanıyor, video ve günlük girişle az miktar kazanılıyor ([rehber](https://www.chaptercheats.com/cheats/iphone-ipod/495231/online-soccer-manager-osm-2021-cheat-codes), eski) [Ö].
- OSM Google Play yorumlarında "rakip parayla maçı satın alıyor" şikâyeti var ([Play](https://play.google.com/store/apps/details?id=com.gamebasics.osm&hl=en_AU)) [Ö].
- Top Eleven'da sezon bileti karşılığı "battle pass" + aylık kart var ([mağaza](https://apps.apple.com/JP/app/id459035295), Japonya aylık kart ¥800) [Ö].

### 2.2 Türkiye fiyat basamağı

Apple 3 Aralık 2026'da TL basamaklarını artırdı: 49,99→59,99 ($0,99 karşılığı), 149,99→199,99, 299,99→399,99; abonelikler otomatik zam dışı ([CNBC-e](https://www.cnbce.com/teknoloji/app-storeda-3-aralik-zammi-turkiyede-fiyatlar-yuzde-33e-kadar-artacak-h42882)) [D, tam tablo Apple duyurusunda yok]. F1 Clash hâlâ ₺299,99 Pit Pass gösteriyor: geliştirici elle belirlemiş veya sayfa gecikmeli [?]. Fiyatlar App Store Connect / Play Console'dan elle teyit edilmeli.

Google Play: Türkiye'de hizmet ücreti indirimi ve alternatif ödeme 31 Aralık 2026'ya kadar devreye giriyor ([Google TR blog](https://blog.google/intl/tr-tr/sirket-haberleri/google-play-is-modeli-ile-ilgili-guncellemeler/)) [Ö]; %10 + %5 faturalama ücreti bilgisi tek kaynak ([Webmasto](https://webmasto.com/google-play-hizmet-ucretleri-turkiye-de-31-aralik-ta-dusuyor-iste-yeni-oranlar)) [?].

### 2.3 Oran ve gelir karması

| Metrik | Değer | Kaynak / güven |
|---|---|---|
| Ödeyen oran | %2-5 | genel bloglar [Ö] ([MWM](https://mwm.ai/glossary/mobile-game-monetization)) |
| Battle pass alımı | aktiflerin %12-18'i (iyimser) | [Ö] satıcı blogu |
| Hibrit strateji/aksiyon gelir payı | IAP ~%82 | [Ö] ([NextApp](https://blog.nextappinc.com/mobile-game-monetization-statistics/)) |
| Mid-core genel | IAP %60-80, reklam %20-40 | [Ö] |
| Spor menajerliğine özel ARPDAU / dönüşüm | **bulunamadı** | [?] |

Plan varsayımı [Y]: Türkiye'de ödeyen %1,5-3, IAP:reklam ≈ 65:35, ARPDAU $0,015-0,04. Soft launch'ta ölçülecek.

## 3. Tutundurma

### 3.1 Kıyas ([GameAnalytics 2026, 2025 verisi](https://www.gameanalytics.com/reports/2026-mobile-pc-gaming-benchmarks)) [D]

| | Medyan | Üst %25 | Üst %5 | Bu oyun hedefi [Y] |
|---|---|---|---|---|
| D1 | ~%22 | ~%28 | ~%40 | %35 |
| D7 | <%4 | ~%7 | ~%16 | %12 |
| D30 | ~%0,7-0,8 | ~%1,8 | ~%6,6 | %4-5 |
| Oturum | 3,1-3,5 dk, günde ~3,8 | | | 2 × 2-3 dk |

Üst %25/%5 değerleri [Benchmarks Hub](https://www.gameanalytics.com/benchmarks-hub) özetinden [Ö]. Spor türü kırılımı yok. "Günde 4-5 dk" hedefi medyan davranışa uyuyor.

### 3.2 Sürükleyiciler

| Mekanik | Kanıt | Uygulama [Y] |
|---|---|---|
| Randevu (sabit saat) | OSM/asenkron ligde standart; ölçülü kaynak yok [?] | Antrenman, sıralama, yarış sabit TSİ saatinde; sonuç bülteni |
| Seri (streak) | Duolingo: seri bahsi D7 +%14; 7 güne ulaşan 2,4× daha çok döner; dondurma affediciliği ([vaka](https://www.pmcademy.com/product-case-studies/duolingo-streak)) [Ö, şirket verisi] | "Paddock serisi", haftada 1 ücretsiz dondurma; ödül kozmetik/jeton |
| Sosyal lig | Arkadaş serisi olanlar %22 daha çok ders bitiriyor (aynı tür kaynak) [Ö] | Özel lig davet linki, lig sohbeti, lig bülteni |
| Catch-up | Menajerlik için ölçülü kaynak bulunamadı [?] | Gerideki takıma ek rüzgâr tüneli süresi (gerçek F1 ATR mantığı), güçlüye azalan verim |
| Kayıp oyuncu | OSM'de tatil modu kaldırılmış, lig oynamaya devam ediyor ([forum](https://forum.onlinesoccermanager.com/topic/72671/holiday-mode)) [Ö] | Aşağıdaki tablo |

**Yok olan oyuncu [Y]:** 1. kaçan seans: asistan mühendis güvenli varsayılan strateji. 3 gün: bot devralır (geliştirme, lastik, sözleşme yapar; oyuncunun yıldız pilotunu satmaz). 10 gün: takım lige "serbest" açılır, yeni oyuncu katılabilir; dönene öncelik. Sezon başında botlar boş koltukları doldurur.

### 3.3 Bildirim

- Sıklık: oyunlarda günde ~1, aktif olmayana daha az; izni oyuncu ilk keyifli andan sonra iste ([rehber](https://dev.to/aplusgamesstudio/push-notifications-for-mobile-games-what-works-1b8h)) [Ö]. Medyan izin: Android %53, iOS %49 (Airship 2025 verisi); oyunlarda iOS ~%37'ye kadar düşük [Ö].
- KVKK 14 Ocak 2026 duyurusu: işlemsel ve reklam/kampanya bildirim izni ayrılmalı ([KVKK](https://www.kvkk.gov.tr/Icerik/8578/mobil-uygulamalar-uzerinden-gonderilen-anlik-bildirimlere-iliskin-kamuoyu-duyurusu), [özet](https://www.alomaliye.com/2026/01/14/mobil-uygulamalarda-tek-tik-riza-donemi-bitiyor-bildirim-amaclari-ayrilacak/)) [Ö]. Ayarda iki ayrı anahtar.
- Önerilen: en çok 2/gün işlemsel ("sıralama 1 saat sonra", "yarış bitti: P4"), pazarlama ≤2/hafta ve ayrı rıza [Y].

## 4. Adalet: pay-to-win'i önlemek

Tepki örnekleri: OSM'de para birimiyle maç kazanma şikâyeti (yukarıda) [Ö]; EA FC Mobile'da incelenen 45 olumsuz yorumun %33'ü pay-to-win ([analiz](https://glotier.com/games/ea-sports-fc-mobile)) [Ö]; iGP'de oyuncular ikiye bölünmüş, zorunlu harcama eleştirisi ve sezonluk jeton harcama tavanı önerisi var ([forum](https://igpmanager.com/forum-thread_11/63304)) [Ö].

Kurallar [Y]:

| Para alabilir | Para alamaz |
|---|---|
| Süre kısaltma (yarış haftasında sınırlı: en çok 2) | Ekstra geliştirme puanı / bütçe / performans |
| Kozmetik: livery, tulum, kask, karakter, garaj teması | Daha iyi pilot/personel havuzuna özel erişim |
| Lig kurma, lig özelleştirme | Yarış içinde anlık güç |
| Ek bilgi konforu (analiz grafiği, geçmiş) | Rastgele kasa |

- Herkese aynı **geliştirme tavanı** (maliyet tavanı); paralı hızlandırma tavanı aşamaz, yalnızca daha erken ulaştırır.
- Süre kısaltma, seans kilitlenme saatinden sonrasına avantaj taşımaz.
- Lig kurucusu "hızlandırma kapalı" ayarını seçebilsin (OSM forumunda benzer ayar var [Ö]).
- Eşleştirme: açık ligler deneyim/ödeme değil seviye + aktiflik üzerinden.
- Parayla giriş ücretinden ödül havuzu **oluşturma** (kumar sınıflandırması riski; avukata sorulmalı).

## 5. Mağaza ve hukuk

| Alan | Gereken | Kaynak |
|---|---|---|
| Apple 3.1.1 | Dijital satış yalnız IAP; satın alınan para bitmez; restore; rastgele ürünse olasılık açıklaması | [kılavuz](https://developer.apple.com/app-store/review/guidelines/) [D] |
| Google Play | Play Billing (TR'de alternatif ödeme geliyor); rastgele üründe satın almadan hemen önce olasılık; para yalnız satın alındığı oyunda | [Payments](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) [D] |
| AB CPC ilkeleri (21 Mart 2025) | Her ürünün ve paketin gerçek para karşılığını göster, zorla artık bırakma, reşit olmayanda harcama ebeveyn onayıyla. İlke, yasa değil; sektör hukuki yoruma itiraz ediyor | [Legal500](https://www.legal500.com/intelligence/european-union/consumer-protection/game-over-for-pay-to-progress-virtual-currencies-and-loot-boxes) [Ö], [Liaise](https://www.liaiseadvocaten.nl/en/digital-fairness-act-video-games/) [D] |
| AB DFA teklifi (11 Kasım 2026, henüz yasa değil) | m.14 gerçek para fiyatı; m.15 kasada olasılık + kapatma; reşit olmayana paralı kasa yok; m.16 pay-to-win yok; reşit olmayanda paralı para varsayılan kapalı. Yalnız oynayarak kazanılan para kapsam dışı | [Liaise](https://www.liaiseadvocaten.nl/en/digital-fairness-act-video-games/) [D], [Pinsent Masons](https://www.pinsentmasons.com/out-law/analysis/digital-fairness-act-proposal-puts-video-game-monetisation-models-in-focus) |
| AB yaptırım | CPC ağının 9 oyun şirketine eylemi (2026); tarih kaynaklarda çelişik | [Lexology](https://www.lexology.com/library/detail.aspx?g=b6cba61b-15b9-421b-869f-26a59566b9f6) [?] |
| Türkiye 7578 s. Kanun (RG 1 Mayıs 2026, 33240) | Oyun platformları derecesiz oyun sunamaz (derecesiz = 18+), ebeveyn araçları; yurt dışı platformda günlük 100k TR erişiminde temsilci; yürürlük 1 Kasım 2026; ceza 1-10 milyon, tekrarında 10-30 milyon TL + bant daraltma | [Capital](https://www.capital.com.tr/haberler/tum-haberler/turkiyede-oyun-sektorune-yeni-regulasyon-dalgasi) [D], [DonanımHaber](https://www.donanimhaber.com/oyun-yasasi-tbmm-komisyonundan-gecti-degisiklikler-yapildi--203994) [D] |
| Türkiye uygulama | Yükümlülük esas olarak platformda; bizim için mağaza yaş anketi eksiksiz olmalı. "Oyun platformu" tanımı geniş: oyun içi içerik dağıtırsak kapsam riski; yönetmelik durumu takip edilmeli | [?] |
| KVKK | Zorunlu olmayan SDK/reklam için ayrı açık rıza; aydınlatma ve rıza ayrı; yurt dışı aktarımda m.9 güvencesi (standart sözleşme) | [KVKK standart sözleşme](https://kvkk.gov.tr/Icerik/7991/Standard-Contracts) [Ö] |
| GDPR / AdMob | AEA, UK, İsviçre'de Google sertifikalı CMP (UMP) zorunlu | [AdMob](https://support.google.com/admob/answer/13554116?hl=en) [D] |
| ATT | IDFA için iOS izni; reddedene kişiselleştirilmemiş reklam. İzni onboarding'den sonra iste [Y] | [Apple](https://developer.apple.com/app-store/review/guidelines/) |
| Çocuk | Karışık kitlede nötr yaş ekranı, çocuk/yaşı bilinmeyene AAID yok, yalnız Families sertifikalı reklam SDK'sı | [Play Families](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en) [D] |

Öneri [Y]: hedef kitle **13+** beyan et, çocuklara yönelik görsel dilden kaçın (karakterler "tatlı" olduğu için mağaza "çocuklar da hedef" diyebilir: dikkat), yine de nötr yaş kapısı koy; 18 altına kişiselleştirilmiş reklam kapalı. Sohbet için raporla/engelle + küfür filtresi (mağaza UGC şartı).

## 6. Lansman ve pazarlama

Kanıtlı bir indie F1 menajerlik lansman vakası **bulunamadı** [?]. Bilinenler:
- F1'in kendi verisi: Türkiye'de 19 milyondan fazla taraftar, sosyalde 7,5 milyon takipçi ([formula1.com](https://www.formula1.com/en/latest/article/formula-1-returns-to-turkeys-istanbul-park-from-2027-as-part-of-new-five-year-agreement.1I7OZGeDPoC6Vysv3iqadY)) [D].
- Resmî olmayan F1 sitelerine sorumluluk reddi metni isteniyor ([kılavuz](https://www.formula1.com/en/toolbar/guidelines.html)) [D]; "F1" kullanan içerik üreticilerine ihtar haberleri var ([haber](https://www.news.gp/en/f1-vs-content-creators-using-f1-in-their-branding)) [Ö].

Plan önerisi [Y]:

| Zaman | Eylem |
|---|---|
| Ocak-Şubat 2027 | Kapalı beta 200-500 kişi (Discord/WhatsApp), D1/D7 ölçümü |
| Sezon açılışı (Mart 2027) | Açık lansman; "arkadaş ligi kur" paylaşım kartı; yarış bülteni görsel olarak paylaşılabilir |
| Her yarış hafta sonu | Takvime bağlı etkinlik, tahmin mini görevi, bülten |
| Sürekli | 5-30k takipçili TR F1 yayıncı/TikTok üreticilerine özel lig: yayıncıya karşı yarış |
| Eylül-Ekim 2027 | İstanbul yarışı: özel kurgu etkinlik (resmî ad/logo kullanmadan), ASO ve reklam bütçesi buraya |
| Sonra | EN açılışı, AB için DFA uyumu hazır |

## 7. Önerilen reklam yerleşim tablosu

Tümü isteğe bağlı ödüllü. Genel tavan **günde 8**, iki izleme arası ≥60 sn, sunucu sayar, SSV. [Y]

| # | Yerleşim | Ödül | Tavan | Not |
|---|---|---|---|---|
| 1 | Süren iş (parça, antrenman, tesis) | −30 dk | 3/gün | Seans kilidinden sonrasına etki yok |
| 2 | Yarış sonu bülteni "sponsor primi" | yumuşak para +%50 (puana etki yok) | 1/yarış | Sezon ekonomisi bunu tavanın içinde saymalı |
| 3 | Market "günlük jeton" | küçük sert para (ör. 2) | 3/gün | Ayda en çok ~180 jeton |
| 4 | Ek veri turu | bir sonraki seans için telemetri/ipucu | 1/seans | Güç değil bilgi |
| 5 | Scout raporu yenileme | yeni aday listesi | 1/gün | Aynı havuz, ek avantaj yok |
| 6 | Seri kurtarma | streak dondurma | 1/hafta | |
| 7 | Lig kurma (jeton yerine) | 1 lig sezonu | 5 reklam, 72 saat içinde birikir | "5 reklam izle, lig kur" ilerleme çubuğu; günlük tavandan ayrı |
| — | Banner | — | yok | Gelir çok düşük, UI'ı bozar |
| — | Geçiş | — | lansmanda yok | §1.3 koşullu A/B |
| — | Kurgu pist billboard'u | kendi tanıtımımız | — | SDK sonra |

Reklamsız paket/pass sahibi: 1, 2, 4 ödüllerini reklam izlemeden alır (aynı tavanla) [Y].

## 8. Önerilen paket ve fiyat tablosu

Sert para (kalıcı; satın alınır, sezon sonu kazanılır): çalışma adı **Jeton**. Yumuşak para (her sezon sıfırlanır, **asla satılmaz**): **Bütçe**. Tüm rakamlar [Y]; TL, 3 Aralık sonrası basamaklara göre, konsoldan teyit edilmeli.

| Ürün | İçerik | TR | ABD | Tür |
|---|---|---|---|---|
| Cep | 100 Jeton | ₺59,99 | $0,99 | consumable |
| Pit | 550 Jeton (+%10) | ₺249,99 | $4,99 | consumable |
| Garaj | 1.200 Jeton (+%20) | ₺499,99 | $9,99 | consumable |
| Fabrika | 2.600 Jeton (+%30) | ₺999,99 | $19,99 | consumable |
| Holding | 7.000 Jeton (+%40) | ₺2.499,99 | $49,99 | consumable |
| Başlangıç paketi (tek sefer, ilk 7 gün) | 300 Jeton + özel livery + tulum | ₺99,99 | $1,99 | non-consumable + jeton |
| Sezon Bileti (lig sezonu boyu, ~2-6 hafta) | kozmetik yol, toplam 400 Jeton, ödül reklamlarını atlama | ₺199,99 | $3,99 | sezonluk, yenilenmez |
| Paddock Üyeliği | reklam ödülleri izlemesiz, derin analiz, 300 Jeton/ay, 2 lig kurma hakkı | ₺249,99/ay | $4,99/ay | abonelik |
| Reklamsız | yalnız geçiş reklamı eklenirse gerekli | — | — | ertele |

Basamak gerekçesi: Pit Pass ₺299,99/$4,99, iGP VIP ₺399,99/$5,99, Top Eleven 14 jeton ₺119,99; biz TR'de bir tık altta. Rakiplerde $4,99 ≈ ₺210-300.

| Harcama | Jeton |
|---|---|
| Lig kurma (1 sezon, 10-20 kişi) | 200 (veya 5 reklam) |
| İkinci sezonu aynı ligde sürdürme | 100, bölüşme yok, **kurucu öder** (devredilemezlik) veya 3 reklam |
| 1 saat süre kısaltma | 10 |
| Livery / tulum / kask | 80-400 |
| Ek takım slotu (ikinci lig) | 300 |

| Jeton kazanımı | Miktar |
|---|---|
| Lig sonu P1 / P2 / P3 / katılım | 150 / 100 / 60 / 20 (en az %60 aktiflik; bot ligi sayılmaz) |
| Günlük görev serisi (7 gün) | 30 |
| Reklam | 2 × 3/gün |

Sonuç: görev serisiyle ayda ~120, tüm jeton reklamları izlenirse ek ~180 (toplam ~300 + lig sonu ödülü); yani aktif ücretsiz oyuncu yaklaşık ayda bir lig kurabilir, 5 reklamlık yol her zaman açık [Y]. Sahte hesapla jeton farm'ını önlemek için sezon ödülü yalnız en az 6 gerçek insanlı ligde.

## 9. Açık kalanlar

- OSM Boss Coin paket adetleri ve lig kurma bedeli: uygulama içinden bakılmalı.
- Spor menajerliğine özel dönüşüm, ARPDAU, opt-in: yayınlı veri yok; soft launch ölçecek (olaylar: ad_offer_shown, ad_started, ad_rewarded, iap_view, iap_purchase, session_lock_missed).
- 7578 ikincil yönetmelikleri ve mobil uygulamaların kapsamı; DFA'nın son hâli: hukukçu teyidi.
