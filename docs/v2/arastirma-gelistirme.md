# Araç geliştirme sistemi: gerçek oyunlar ne yapıyor, biz ne yapmalıyız

30 Aralık 2026. Soru: günde 4-5 dakika girilen, 11 takımlı, günde bir yarışlı bir ligde araç geliştirme ve çevresindeki sistemler nasıl çalışmalı? Önceki araştırmalar: [OSM ve menajer oyunları](arastirma-osm.md), [2026 F1](arastirma-f1-2026.md), [gelir](arastirma-gelir.md). Kurallarımız: [tasarim.md](tasarim.md).

## 0. Kısa cevap

1. **En büyük eksik karar.** Bugün oyuncu günde 4-5 parça işi başlatıyor ama işin türünü (Cesur, Dengeli, Uzun mesai) seçmesi sonucu neredeyse değiştirmiyor. Sezon sonunda bütün arabalar aynı arabaya dönüyor.
2. **En ucuz büyük kazanç: her evre atlayışını iki seçenekli yapmak.** Altı parça, sezonda yaklaşık 18 kez "bu parça hangi pistin parçası olsun?" sorusu.
3. **Rakiplerin arabası bugün herkese açık.** Casusun, blöfün ve merakın önünü bu kesiyor.
4. **Botlar güçlü olmalı.** `c8e710a` kaydında büyük botlar sezonu 40-63 M harcanmamış parayla bitiriyordu. Yeni kod bunu düzeltiyor (3.1). Rakip zayıf olunca en iyi geliştirme sistemi bile sıkıcı kalır. F1 Manager 2024 tam buradan eleştirildi.
5. **Oyuncudan oyuncuya para geçiren hiçbir kapı açma.** Yazılmakta olan sürücü teklifinde böyle bir kapı var, ölçtüm (3.1). iGP bunu Ocak 2026'da denedi, daha ilk günlerinde sömürüye karşı önlem almak zorunda kaldı.

### Etiketler

| Etiket | Anlamı |
|---|---|
| kaynak | Resmi sayfa, geliştirici yazısı ya da oyunun kendi wikisi |
| rehber | Oyuncuların yazdığı rehber. Genelde doğru, resmi değil |
| oyuncu | Forumda bir ya da birkaç oyuncunun anlattığı |
| arama özeti | Sayfayı açamadım, arama motorunun özetinden aldım |
| ölçüm | Kendi kodumuzun kopyasında koştuğum simülasyon |
| hesap | Sayılardan benim çıkardığım |
| öneri | Benim önerim, ölçülmedi |

## 1. Karşılaştırma tablosu

| | F1 Manager 2022-24 | Motorsport Manager (PC) | iGP Manager | GPRO | F1 Clash | Grand Prix Story | Pit Wall bugün |
|---|---|---|---|---|---|---|---|
| Parça | 6 aero + 3 güç ünitesi | 6: motor, vites, fren, süspansiyon, iki kanat | 8 özellik, parça yok | 11 parça, 9 seviye | 7 bileşen | Araç + takılan parçalar | 6 parça, 20 seviye |
| Parçanın taşıdığı | Birkaç özellik, ömür, ağırlık | 1 performans + dayanıklılık + kırmızı bölge | Tek sayı | Güç, yol tutuş, hızlanma + aşınma | Hız, viraj, güç ünitesi, sıralama, pit süresi, geçiş modu | Dayanıklılık, hız, hızlanma, yol tutuş | Tek seviye, sabit ağırlıkla 5 eksene dağılır |
| Bedel | Para + maliyet tavanı | Para + gün | Yarış başına tasarım puanı | Para, yarışlar arası tek güncelleme | Kart + coin | Araştırma verisi | Para (bütçe) |
| Süre | Tasarım 33-44 gün, üretim 3-10 gün | Gün, bileşene göre | Anında | Anında; test zinciri 3 yarış | Kasa açılışı saatler sürer | Bakılmadı | 1,4-7 saat |
| Aynı anda iş | Tesise göre artar | Tek tasarım + fabrikaya göre iyileştirme yuvası | Sınırsız dağıtım | Tek güncelleme | 4 kasa yuvası | Bakılmadı | 2-3 tezgâh |
| Risk | Kaza ve ömür. Tasarım hep tutar | Yasadışı parça, kırmızı bölge | Bakımsız dayanıklılık | Aşınma + yarış riski | 2026 özellik listesinde dayanıklılık yok | Dayanıklılık 0 olursa yarış biter | Yalnız puan dalgalanması |
| Piste göre seçim | Sürgüler, farklı sürümler | Bileşen seçimi, takvime göre parça | Hangi özelliğe puan | Araç tipi ile pist tipi | Pistin öne çıkardığı özellik | Zemin türü | Hangi parçayı önce geliştirdiğin |
| Gelecek sezon | Ayrı araştırma projesi | En iyi 2 parça yeni taban olur | Baş tasarımcıya göre arka planda oluşur | Puan taşınır, bir kısmı silinir | Sıfırlanır, puana çevrilir | Araç ve parça verisi yeni oyuna geçer | Formül. Oyuncunun kararı yok |
| Geride olana yardım | Alt sıraya çok tünel saati, azalan verim | Belirgin yardım yok | Liderle farkın yüzdesi | Lig basamakları | Takım puanına göre eşleşme | Bakılmadı | Tünel payı + kopyalama payı |
| Rakibin aracı görünür mü | Evet, tam | Sıralama çubuğu | Fark olarak | Doğrulanmadı | Doğrulanmadı | Bakılmadı | Evet, seviyesine kadar tam |
| En çok kızılan | Çok kolay, kural değişimi anlamsız | Küçük takımla başlamak, tek tip parça oylaması | Çoklu hesap, yamalar | Ağır arayüz | Para baskısı | Bakılmadı | Henüz oyuncu yok |

## 2. Oyun oyun bulgular

### 2.1 F1 Manager 2022, 2023, 2024

- Dokuz parça var. Altısını takım tasarlıyor: şasi, ön kanat, arka kanat, yan gövde, taban, süspansiyon. Motor, enerji sistemi ve vites kutusu satın alınıyor, geliştirilemiyor, sezonluk adedi sınırlı. Aşınca grid cezası geliyor. [kaynak](https://f1manager.com/en-US/2024/news/car-development-research-guide)
- Tasarım süresi 33 ya da 44 gün, bedeli 1,0-1,8 M dolar. Üretim ayrı: 3-10 gün, 0,2-0,55 M. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=3295235386)
- Parçanın değerinin %80'i birikmiş bilgiden, kalanı personel ve tesisten geliyor. Bilgi düşükken hızlı, yüksekken yavaş artıyor. Geride olanın yetişme yolu bu. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=3295235386)
- Üç çalışma biçimi var: normal, aceleci (pahalı, çabuk), yoğun (3 kat para, 1,5 kat bilgi). [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=3295235386)
- Odak sürgüleri bir özelliği artırırken ötekileri düşürüyor. Aynı parçanın farklı pistler için birden çok sürümü tutulabiliyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=3295235386)
- Rüzgâr tüneli saati yılda 6 dönem. Alt sıradaki takım daha çok saat alıyor, kullanılmayan yanıyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=3295235386), [kaynak](https://f1manager.com/en-US/2024/news/car-development-research-guide)
- Kural değişikliği parça bilgisinin bir kısmını siliyor, araştırma bunu geri kazandırıyor. Kural nisanda oylanıyor. Rehberler, rakibin güçlü olduğu alana oy vermeyi öğütlüyor. [rehber](https://www.gamepressure.com/f1-manager-2022/new-season-rule-changes-research/z21039e)
- **Kızılan:** En zayıf takımla üç yılda en iyi araca ulaşılması, yapay zekânın geliştirme yuvalarını doğru kullanmaması, zirvede kalmanın kolaylığı, kural değişiminin hiçbir karar getirmemesi. Aynı başlıkta bir oyuncu, gerçekteki gibi bazı parçaların tutmamasını istiyor. [oyuncu](https://steamcommunity.com/app/2591280/discussions/0/4516633293697409992/), [oyuncu](https://steamcommunity.com/app/2591280/discussions/0/592883578486981521/)
- **Uyarı:** Şampiyon olup sonraki sezona 19. sırada başlayan bir oyuncu sebebini anlayamadığı için bırakmış, başkaları da aynı durumu bildirmiş. [oyuncu](https://steamcommunity.com/app/2591280/discussions/0/4428814058379647126/) Sıfırlama sert olabilir ama hesabı ekranda yazmalı.

### 2.2 Motorsport Manager (PC)

- Her parça bileşenlerden kuruluyor. Beş kademe var ve her kademede üç rastgele seçenek, bir de baş tasarımcının kendi bileşeni bulunuyor. Seçenekler sezon başında belirleniyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=801128239)
- Bileşen ya hemen performans ya da ileride açılacak tavan veriyor. Süre, bedel, dayanıklılık ve risk de bileşenle değişiyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=801128239)
- **Riskli parça:** daha iyi ama kurala aykırı. Yarıştan sonra denetim var. Yakalanırsan sıralamadan düşürülüyorsun ve parça yasaklanıyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=801128239) Tecrübeliler riskli parçayı yapıp yarıştırmıyor, çünkü sezon sonunda risk siliniyor, performans kalıyor. [oyuncu](https://steamcommunity.com/app/415200/discussions/0/152391920352512895)
- Yarış sonrası sıra düşürme çok sert bulunuyor. Bir oyuncu düşük riskle iki sıra ve sponsor primi kaybedip oyunu kapatmış. [oyuncu](https://steamcommunity.com/app/415200/discussions/0/133255708300357505)
- Üretilen parça sonra mekaniklerle iyileştiriliyor. İş gücü performans ile dayanıklılık arasında bir sürgüyle bölünüyor. Güvenli yarış için %70-80 dayanıklılık yetiyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=801128239)
- Her kategorideki en iyi iki parça sonraki sezonun tabanı oluyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=801128239) Sezon içi harcamayı anlamlı kılan bağ bu.
- **Kural oylaması:** 56 günde bir. Çekimser kalan bir oy biriktiriyor. Tahmini sonuç görünüyor. Başka takım oyunu satın almak isteyebiliyor. [rehber](https://steamcommunity.com/sharedfiles/filedetails/?id=801128239)
- **Kızılan:** Oylamanın geliştirmeyi kapatması (bütün parçaların tek tipe dönmesi), saçma kuralların gelmesi, yeni alınan kararın hemen geri çevrilmesi. [oyuncu](https://steamcommunity.com/app/415200/discussions/0/208684375428273272/), [oyuncu](https://steamcommunity.com/app/415200/discussions/0/1473096694438925979/)
- Zayıf takımla ilk sezonlar umutsuz geliyor, yetişmek birkaç sezon sürüyor. [oyuncu](https://steamcommunity.com/app/415200/discussions/0/208684375433497252) 18 günlük bizim sezonumuz bunu kaldırmaz.
- Tasarımcının imzası oyunu değiştiriyor: süre kısaltan, risk düşüren ya da bedava üst bileşen veren tasarımcılar farklı oyun planları açıyor. [rehber](https://gameplay.tips/guides/3580-motorsport-manager.html)

### 2.3 Motorsport Manager (mobil)

- Üçüncü oyun ayarı kart ve şans oyununa çevirdi, tedarikçi ağı ekledi. Eleştirmen, PC sürümünün ince ayar işini iş gibi, mobil sürümü eğlenceli buluyor. [inceleme](https://www.motorsportmagazine.com/articles/e-sports/esports/motorsport-manager-mobile-3-review/)
- Başka bir inceleme bizim için en önemli uyarı: yükseltme her zaman vaktinde ve çalışır gelince, yarış dışındaki her şey sırayla düğmeye basmaya dönüyor. Gerçek seçim yalnız yarışta kalıyor. [inceleme](https://vice.com/en/article/ev8v5j/motorsport-manager-3-runs-a-good-race-but-is-too-scared-of-losing)
- Çevrimiçi sürümün sorunları için bkz. [arastirma-osm.md 7.5](arastirma-osm.md).
- Motorsport Manager 2, 2027'de yalnız PC'ye geliyor ve tek kişilik. [Wikipedia](https://en.wikipedia.org/wiki/Motorsport_Manager_2)

### 2.4 iGP Manager

- Eski sürümde herkes aynı arabayı yapıyordu. Geliştirici sistemi bu yüzden değiştirdi: puanı istediğin özelliğe veriyorsun, tedarikçiler eşit büyüklükte ama farklı yönde bonus getiriyor. Amaç, bir arabanın hız pistinde, ötekinin sokak pistinde öne çıkması. [kaynak](https://igpmanager.com/news-article_7/109/new-igp-car-development) **Bizim bugünkü derdimiz birebir bu.**
- Araştırma, seçtiğin alanda en iyi araçla farkın bir yüzdesini kapatıyor. Az alan seçersen pay büyüyor. [kaynak](https://igpmanager.com/news-article/124) 2025'ten beri verim 30. seviyede %30, her alt seviyede 2 puan fazla. [kaynak](https://igpmanager.com/news-article_6/166/new-igp-manager-the-car)
- Baş tasarımcının güçlü ve zayıf yanı var, yeni sezon arabası ona göre doğuyor. [kaynak](https://igpmanager.com/news-article_7/109/new-igp-car-development)
- Yeni sezon hesabı uzun süre gizliydi. Oyuncular önceki şampiyonun açık ara önde başlamasından ve formülün bilinmemesinden yakındı. Geliştirici ilerlemeyi ekrana koymaya söz verdi. [oyuncu ve geliştirici](https://igpmanager.com/forum-thread/5647)
- **Ocak 2026, şasi tedarikçisi:** oyuncular başka oyuncuların takımına şasi sağlayıp karşılığında bonus aldı. Geliştirici ilk gün kasmaya karşı önlem koydu, yetmeyince tasarım puanı bonusunu tümden kaldırdı. Oyuncular çok hesaplıların sahte müşteriyle kazanacağından yakındı. [kaynak ve oyuncu](https://igpmanager.com/forum-thread/64537)
- **Haziran 2026, hesap sınırı:** bir kişi bir günde 1.000 hesap açıp transfer pazarını bozdu. Cihaz başına 3 hesap sınırı geldi, habersiz geldiği için sıradan oyuncuyu da kızdırdı. [kaynak ve oyuncu](https://igpmanager.com/forum-thread/66100)
- Sıralama puanı kasmak için sahte hesap kullananlara üç aşamalı ceza var. [kaynak](https://igpmanager.com/forum-thread/37823)

### 2.5 GPRO

- On bir parça, dokuz seviye. Yarışlar arasında tek güncelleme hakkı. Parça aşınıyor, seviye düşürüp aşınmayı azaltabiliyorsun. [kaynak](https://wiki.gpro.net/index.php/Update_Car/Car_Wear)
- Test 1 M, en çok 100 tur ve 10 sürüş. Kazanılan puan üç yarış sonra araca dönüyor. Herhangi bir parça %90'dan fazla aşınmışsa test yok. [kaynak](https://wiki.gpro.net/index.php/Testing)
- Araç güç, yol tutuş, hızlanma dengesine göre tip alıyor. Tip pistle eşleşince hızlanıyor. [kaynak](https://wiki.gpro.net/index.php/Car_Character_Points)
- Kural: kişi başına bir hesap, bilgisayar başına bir oyuncu. Tatildeyken takımını güvendiğin birine resmen bırakabiliyorsun. Borca giren parça alamıyor. [kaynak](https://gpro.net/gb/GPRORules.asp)
- Takım: en çok 10 menajer, kurma 5 M, katılma 3 M. Puanlar toplanıyor, sezon sonunda ödül eşit bölünüyor. [kaynak](https://gpro.net/gb/GPRORules.asp)

### 2.6 F1 Clash

- Yedi bileşen: fren, vites, iki kanat, süspansiyon, motor, 2026'da eklenen batarya. Her pistin öne çıkardığı bir sürücü, bir bileşen özelliği var. [kaynak](https://www.hutch.io/blog/games/f1-clash-beginners-tips-part-1-basics)
- Batarya üç yönde ayrışıyor: etki, süre, dolum. Hangisi iyi diye tek cevap yok. [kaynak](https://www.hutch.io/blog/games/f1-clash-beginners-tips-part-4-advanced-strategy/) Küçük ama iyi tasarlanmış bir seçim.
- Sezon sonunda ilerleme siliniyor, puana çevrilip yeni sezonda başlangıç avantajı veriyor. [kaynak](https://www.hutch.io/blog/games/f1-clash-2025-season-score-guide)
- Geliştirici, saatlerce kasa açılışı beklemenin eğlenceli olmadığını kendisi yazdı ve geliri yarışa kaydırdı. [kaynak](https://www.hutch.io/blog/games/f1-clash-2023-coin-economy-changes)
- Kulüp: 50 kişiye kadar, dört haftalık kulüp ligleri, ödül olarak yarış gücüne dönen ek kaynak. [kaynak](https://www.hutch.io/our-games/f1-clash/patch-notes/patch-notes-update-15-clubs-beta-launch)
- **Kızılan:** Düşük puanlı yorumların %37'si para ve ödeyenin kazanması üzerine (bizim [önceki sayımımız](arastirma-osm.md)).

### 2.7 Grand Prix Story

- Araştırma verisi yarışarak ve eski arabayı hurdaya çıkararak kazanılıyor. Parçayı, arabayı ve personeli aynı kaynak geliştiriyor, sürekli bir "hangisine?" sorusu var. [rehber](https://www.pocketgamer.com/articles/033493/r/)
- Dayanıklılık sıfırlanınca araba yarış dışı kalıyor. [rehber](https://www.pocketgamer.com/articles/033493/r/)
- Personel bazen parlıyor ("aura"). O an yapılan iş daha çok getiriyor, oyuncular bunu önemli işe saklıyor. [rehber](https://kairosoft.wiki.gg/wiki/Tips_(Grand_Prix_Story))
- Yeni oyuna araç ve parça bilgisi geçiyor, para ve personel geçmiyor. [rehber](https://kairosoft.wiki.gg/wiki/Endgame_(Grand_Prix_Story))

### 2.8 Oyuncuyu ligde tutan şeyler (Top Eleven, OSM, Hattrick)

- **Top Eleven:** birliklerin en az 4 üyesi her hafta sonu turnuvaya giriyor, 11 basamak var. [kaynak](https://nordeus.helpshift.com/hc/en/3-top-eleven-be-a-soccer-manager/faq/1038-what-is-a-football-association-fa-1619767211) Birlik yükselince herkes jeton alıyor, her sezon puanların %20'si siliniyor. [rehber](https://gamingonphone.com/guides/top-eleven-association-guide-tips)
- **OSM:** günde bir casus rakibin dizilişini gösteriyor, gizli antrenman onu engelliyor. Ayrıntı [arastirma-osm.md 2.1](arastirma-osm.md).
- **Hattrick:** çok yavaş, buna rağmen beş yıldan uzun süre yaklaşık 200 bin oyuncuyu koruyor. [yazı](https://www.galaxus.at/en/page/hattrick-you-can-easily-play-this-game-for-ten-or-twenty-years-31883) Oyuncular kalma sebebi olarak en çok topluluğu söylüyor. [arama özeti](https://www95.hattrick.org/az/Community/Testimonials/) Arkadaşın oyuncusunu şişirilmiş fiyata almak yasak, anormal transfer sonradan düzeltiliyor. [arama özeti](https://wiki.hattrick.org/wiki/Transfer_Price_Adjustment)
- **Araştırma:** 51 bin oyunculu bir incelemede başlarda başarı özellikleri, ilerlemenin sonuna gelindiğinde sosyal özellikler kalıcılığı en iyi tahmin ediyor. [makale](https://arxiv.org/abs/1702.08005v1)
- Yalnız sohbet eklemek yetmiyor. Sektör yazısı, anlamlı etkileşim olmadan kulüp özelliğinin boşa gittiğini söylüyor. [yazı](https://naavik.co/f2p-mobile/building-clan-features/)

## 3. Bizde ölçtüğüm durum

`shared/src` klasörünün `c8e710a` kaydındaki halinin kopyasında koşuldu, projeye dokunulmadı. Sonradan yazılan kod için 3.1'e bak. 18 yarışlık sezon, ligde bir insan taklidi ve on bot. Aynı koşunun tekrarında sıra yaklaşık 0,3-0,4 oynar, küçük farkları kesin sayma.

| Ne | Sonuç |
|---|---|
| İlgili oyuncunun sezonluk parça işi | 81 iş, 105 M. Üçüncü yarıştan sonra kasada hep 3-5 M |
| İş türü hep Cesur / Dengeli / Uzun olsa | Sezon sonu araç 75,2 / 74,7 / 74,7. Fark yok |
| En iyi ile en kötü araç farkı | Sezon başı 17,8 puan, sonu 5-7 puan |
| Ulaşılan ortalama seviye | 20 üstünden 13. Parçaların %1,9'u "Son sürüm" evresini görüyor |
| Botların sezon sonu parası | Kestrel 42 M, Vespera 63 M, Rheinwerk 58 M |
| Yalnız botlarla 16 sezon | On altısında da şampiyon Kestrel |
| Kestrel'i ilgili oyuncu alırsa | 16 sezonun 16'sında şampiyon, sezonda 15 galibiyet |
| Montclair'i (6. beklenen) normal oyuncu alırsa | Ortalama 2. sıra |

**Okuma:** Para her zaman dar, süre hiçbir zaman dar değil. Bu yüzden iş türleri ve bekleme kısaltma sonucu etkilemiyor. İkincisi iyi (ödeyen kazanmıyor), birincisi kötü (seçim sahte).

### 3.1 Bu araştırma sürerken yazılan kod

Ben çalışırken aynı klasörde henüz kaydedilmemiş yeni mantık belirdi: parça karakteri (`lean`), parça güveni (`trust`), gelecek sezon işi (`future`), günün kararı, düello, sürücü teklifi, kural oylaması ve hazır mesajlar. 30 Aralık 14.52'deki halinin kopyasını da ölçtüm. O kod değişmeye devam ediyor olabilir.

| | `c8e710a` | Yeni kod |
|---|---|---|
| Botların sezon sonu parası | 19-63 M | 14-27 M |
| 16 bot sezonunda şampiyon olan farklı takım | 1 | 4 |
| Sezon sonu araç farkı (en iyi - en kötü) | 5-7 | 8-10 |
| Jaguaré, ilgili oyuncu / ödeyen | 5,4 / 4,9 | 5,9 / 5,4 |
| Montclair, normal oyuncu | 2,0 | 3,3 |

Yön doğru: arabalar daha çok ayrışıyor, botlar daha iyi, ödeyen hâlâ kayırılmıyor. Kalan üç sorun:

1. **Sürücü teklifinde para pompası var (acil).** `paddock.ts` içindeki `BID_LOW 0,75` ve `BID_HIGH 1,6` iki arkadaşa şunu yaptırıyor: B, A'nın yıldızını kendi sürücüsü ve fazla parayla alıyor; ertesi gün A onu ucuza geri alıyor. Denedim: iki günde A'ya net 19,8 M, altı günde 43,5 M geçti ve kadrolar başa döndü. **Düzeltme:** iki insan arasında 0,90-1,15; aynı çift sezonda bir anlaşma; satılan sürücü o sezon eski takımına dönemez.
2. **Rakibin arabası hâlâ açık.** `view.ts` bütün takımların `parts` değerini gönderiyor, artık karakter ve güven de içinde. Bkz. 4.2.
3. **Şampiyon yeni sezona hâlâ önde başlıyor.** `newSeason` eğimi 0,38 kaldığı için ikinci sezonun ilk yarışında araç farkı 10-11. 4.5'teki formülle 6-6,5.

**Bölüm 4 ile eşleşme.** 4.0 bot harcaması: yapılmış. 4.1 yön: `lean` ile yapılmış; fark şu ki `lean` her işte biraz kayıyor, 4.1 evrede bir büyük seçim istiyor. Ekranda evre atlayışı yine büyük an olmalı. 4.5 seneye ve oylama: büyük ölçüde yapılmış, eğim kaldı. 6.3 rakip ve 6.4 telsiz: düello ve hazır mesajla yapılmış. **Hâlâ yok:** 4.2 sis, 4.3 gri alan ve itiraz, 4.4 motor havuzu, 4.6 pist kiti, 4.7 şef imzası, 4.9 jeton.

## 4. Öneri: eklenecek ve değişecek yedi mekanik

Sıra, oyun dakikası başına eğlence tahminime göre. Etkisi yazan mekanikler kopyada denendi.

### 4.0 Önce düzelt: botlar parasını harcasın

- **Kural:** `bot.ts` içinde uyanma sıklığı `WAKE 0.06 → 0.08`, `WAKE_SKILL 0.11 → 0.15`.
- **Neden daha fazla değil:** 1,8 katı denedim. Son takımı alan ilgili oyuncu 5,6. sıradan 8,4. sıraya düştü, yani oyunun ana sözü bozuldu. [ölçüm]

### 4.1 Evre yönü (her evre atlayışında A ya da B)

**Kaynak:** F1 Manager odak sürgüleri, Motorsport Manager bileşenleri, iGP'nin "herkes aynı arabayı yapıyor" dersi.

**Kural.** Parça 5, 9, 13 ve 17. seviyeye çıkınca iki tasarımdan biri seçilir. Seçim o evre boyunca kalır, sonraki evrede yeniden sorulur. Etki eksen puanıdır (0-100 ölçeği) ve evreyle büyür: 2. evre 1,5; 3. evre 2; 4. evre 2,5; 5. evre 3. Aşağıdaki katsayılar bu sayıyla çarpılır.

| Parça | A | B |
|---|---|---|
| Ön kanat | Viraj +1, düzlük −0,6 | Düzlük +0,7, lastik +0,6, viraj −0,6 |
| Taban | Viraj +1, dayanıklılık −0,6 | Çekiş +1, viraj −0,6 |
| Yan gövde | Düzlük +1, dayanıklılık −0,6 | Dayanıklılık +1, lastik +0,5, düzlük −0,5 |
| Arka kanat | Düzlük +1, viraj −0,6 | Viraj +1, düzlük −0,6 |
| Süspansiyon | Çekiş +1, lastik −0,6 | Viraj +0,7, lastik +0,6, çekiş −0,6 |
| Güç ünitesi | Düzlük +1, dayanıklılık −0,6 | Çekiş +1, dayanıklılık +0,4, düzlük −0,6 |

24 saat seçilmezse mühendis önündeki beş piste göre seçer. **Bu şart:** hiç yön almayan takım 3 sıra kaybediyor.

**Ölçüm** (Kitsune, normal oyuncu, 40 sezon):

| Seçim | Sezon sonu sırası |
|---|---|
| Takvime bakarak | 3,4 |
| Hep viraj | 4,1 |
| Hep düzlük | 4,4 |
| Rastgele | 4,7 |
| Hiç | 6,9 |

Tek doğru araba yok, takvime bakan kazanıyor. Dördüncü evrede hep düzlük seçen araba Velocità'da viraj arabasından yaklaşık 0,35 sn hızlı, Çöl Gülü'nde 0,2 sn yavaş. [hesap]

- **Günlük karar:** sezonda yaklaşık 18, günde bir. Yaklaşık 10 saniye.
- **Bot:** önündeki beş piste göre seçer, `botSkill` kadar yanılır.
- **Ekran, dikey:** paket açılınca iki büyük kart. Üstte parçanın iki şekli, altta kazanç ve kayıp çubukları, en altta önündeki beş pistin çizgisi ve her birinde artı/eksi. **Yatay:** solda dönen araba, seçime göre parça değişir; sağda iki kart yan yana.

### 4.2 Rakip sisi (casus nihayet işe yarasın)

**Kaynak:** OSM casusu ve gizli antrenmanı. Karşı örnek: F1 Manager'da her şey açık olduğu için merak yok.

**Kural.**
- Rakibin seviyesi, puanı, yönü ve tezgâhı gizlenir. Görünen: her parçanın evresi (araçta zaten gözle görülüyor) ve her eksende beş kelimeden biri: zayıf, geride, orta, iyi, çok iyi.
- Casus başarılı olursa o takım 3 yarış boyunca tam görünür: seviyeler, yönler, süren işler, motor yaşı, lastik planı. Bedel (0,55 M), süre (5 saat) ve %72 şans aynı kalır.
- **Perdeyi çek:** 0,4 M, bir yarış boyunca casus şansı %72'den %30'a iner ve gelen casusun kim olduğu yazılır.

- **Günlük karar:** kime bakayım, bugün perde çekeyim mi. Yaklaşık 15 saniye.
- **Bot:** Riskçi ve tüccar bugünkü gibi öndekine bakar. Evre atlayan bot %25 olasılıkla perde çeker.
- **Denge:** Araç gücüne dokunmaz. Kopyalama payı aynı çalışır, yalnız "en iyi parçadan 4 seviye gerideydik" cümlesi iş bitince görünür.
- **Ekran:** Takım sayfasında her satır iki halde: "Tahmin" (kelime) ve "Kesin, 2 yarış önce" (sayı). **Yatay:** solda senin araban, sağda onunki, aradaki farklar ortada.

### 4.3 Gri alan ve itiraz

**Kaynak:** Motorsport Manager riskli parçaları ve denetimi. Yumuşatılmış hali.

**Kural.**
- Dördüncü iş türü **Gri**: süre 1, maliyet 1, getiri 1,35-1,65 kat. Parça 3 yarış boyunca denetime açık, her yarış %6. Toplam yakalanma %17. [hesap]
- Yakalanırsa: o işin puanı silinir, 2,0 M ceza, bültende haber. **Yarış sonucu değişmez**, çünkü Motorsport Manager'da oyunu kapattıran şey bu.
- Her sabah bülten iki takım için "kaşlar kalktı" yazar. Ligde gri parça varsa ikisinden biri doğrudur.
- **İtiraz:** 0,6 M ile bir rakibin belli bir parçasını denetlet. Tutarsa parça hemen yakalanır, sen 0,6 M'nı geri alır ve 25 kariyer puanı kazanırsın. Tutmazsa para yanar. Yarış başına bir itiraz, aynı takıma üç yarışta bir.

**Ölçüm** (hep gri çalışan oyuncu, itiraz yok):

| Ayar | Sezon sonu sırası |
|---|---|
| %6 ve 1 M ceza | 2,4 (fazla güçlü) |
| **%6 ve 2 M ceza** | **3,8** |
| %8 ve 1,5 M ceza | 4,5 |
| Karşılaştırma: hep Uzun mesai | 3,5 |

Seçilen ayarda sürekli gri çalışmak kazandırmıyor, doğru anda çalışmak kazandırabiliyor. İtiraz bunu daha da riskli yapar.

- **Günlük karar:** bugün risk alayım mı, bu söylenti doğru mu. Yaklaşık 15 saniye.
- **Bot:** Riskçi, hedefin gerisindeyken işlerinin %15'ini gri yapar. Sabırlı hiç yapmaz. Puan cetvelinde komşusu söylentide geçen bot %20 olasılıkla itiraz eder.
- **Ekran, dikey:** iş seçiminde dördüncü satır, üstünde küçük terazi simgesi ve "%17 yakalanır". İtiraz takım sayfasında parçanın yanında. **Yatay:** söylenti kartı lig tablosunun yanında durur.

### 4.4 Motor havuzu (onarım tıklamasının yerine)

**Kaynak:** F1 Manager ve gerçek F1'in ünite sınırı, GPRO aşınması.

Bugün her yarış durum 8-14 düşüyor, oyuncu her gün "onar" düğmesine basıyor ve basmamak hep yanlış. Bu bir karar değil, bir vergi.

**Kural.**
- Olağan yarış aşınması kalkar. `condition` yalnız kazayla düşer ve onarımla düzelir.
- Araç başına **3 motor** (10 yarışlık sezonda 2, 24 yarışlıkta 4). Yarış başına aşınma: `100 × motor sayısı / yarış sayısı × (0,85 + 0,42 × pistin düzlük payı)`, Saldır ile 1,2, Koru ile 0,8 kat.
- Sağlık 70'in altına inince her puan düzlük ekseninden 0,14 götürür. Arıza riski `0,75 + 1,6 × ((100 − sağlık) / 100)²` ile çarpılır. Kaza hasarının arıza etkisi yarıya iner (`race.ts` içinde 45 yerine 90).
- Fazladan motor: o araç o yarışta **10 sıra geriden** başlar.
- Ek ünite bedeli 1,6 M. Bugünkü onarım gideri sezonda 7,2 M, dört ünite 6,4 M eder. [hesap] Simülasyonda ünite ücretsizdi.

**Ölçüm** (Kitsune, 60 sezon): akıllı değişim 3,3; düzenli değişim 3,6; cezadan hep kaçan 3,8; hiç değiştirmeyen 6,4. Dört yarışta bir değiştirip her cezayı göze alan 3,1 ile en iyisi çıktı. Fark gürültü sınırında, ama ceza ucuz olabilir: ünite bedeli eklenince yeniden ölç.

- **Günlük karar:** yeni motoru Velocità'ya mı saklayayım, cezayı geçişin kolay olduğu pistte mi alayım. İki araçla iki üç günde bir, 10 saniye.
- **Bot:** düzlük payı 0,40 üstü pistte 42'nin altındaki motoru değiştirir. Hakkı bitmişse cezayı geçiş 0,60 üstü pistte alır (24 pistin 13'ü).
- **Ekran, dikey:** Araç ekranında üç yuva, kerb şeridiyle sağlık. Altında takvim, uygun pistler işaretli. **Yatay:** iki aracın motorları üst üste, takvim boydan boya.

### 4.5 Seneye çalış ve kural oylaması

**Kaynak:** F1 Manager araştırması ve oylaması, Motorsport Manager'ın parça devri ve oy biriktirmesi, iGP'nin gizli formül şikâyeti.

**Kural, seneye.**
- Sezonun yarısından sonra (18 yarışta 10. yarış) bir tezgâh "seneye" ayrılabilir. Bedeli ve süresi aynı, puan bu yılki arabaya değil gelecek yılki parçaya yazılır. Parça başına tavan 320 puan, yani yaklaşık 1,5 seviye.
- `newSeason` içindeki başlangıç: `3 + (11 − yeni sıra) × 0,24`, üstüne seneye puanları. Bugünkü `1,6 + (11 − sıra) × 0,38 + ortalama × 0,14` şampiyonu her yıl önde başlatıyor.
- Hesap, sezon sonu ekranında satır satır yazar.

**Ölçüm** (iki sezon, 24 tekrar, Kitsune):

| | Yeni sezonun ilk yarışında aracın sırası | Sahadaki araç farkı |
|---|---|---|
| Bugünkü formül | 3,1 | 11,2 |
| Yeni, seneye çalışmayan | 8,3 | 6,0 |
| Yeni, seneye çalışan | 2,5 | 6,5 |

Seneye çalışmanın bu sezona bedeli 0-1 sıra. Kestrel çalışmazsa birincilikten altıncı araca düşüyor.

**Kural, oylama.**
- 9. yarıştan sonra üç kart çıkar, 12. yarışa kadar oylanır. Her kart iki parçanın bilgisini siler (yeni sezonda o parçalar 1,5 seviye aşağıdan başlar, seneye puanı 1,5 kat işler) ve bir küçük farklılık getirir. Örnek: "Taban sadeleşiyor", "Arka kanat küçülüyor", "Motor yeniden doğuyor".
- İnsan 2 oy, bot 1 oy. Çekimser kalan sonraki oylamaya 1 oy taşır, en çok 4. Eşitlikte alt sıradaki takımın seçimi geçer.
- Geliştirmeyi kapatan, puan sistemini bozan ya da ızgarayı rastgele dizen kart **yok**. Karar bir sezon sürer.

- **Karar:** şampiyonluk mu gelecek yıl mı, hangi kural rakibimi vurur. Sezonda bir büyük, haftada birkaç küçük karar.
- **Bot:** yarıdan sonra parça işlerinin %30'unu seneye ayırır. Oyunu, en güçlü komşusunun iyi parçasını vuran karta verir.
- **Ekran, dikey:** tezgâh kartında "Bu yıl / Seneye" anahtarı; oylama Lig sekmesinde üç kart. **Yatay:** solda bu yılın arabası, sağda gelecek yılınki hayalet çizgiyle, oylamada takımların tercihleri altta sıralı.

### 4.6 Pist kiti

**Kaynak:** F1 Manager'da aynı parçanın pist sürümleri, F1 Clash'in pist özelliği, OSM kampının satın alınamayan hali.

**Kural.** Sezonda 4 hak. 0,9 M, bir tezgâhı 3 saat tutar. Yalnız bu yarış için seçilen eksene +3. Jetonla ek hak alınamaz.

**Ölçüm:** Kullanan ile kullanmayan aynı sırada bitiyor (3,6). Doğru sonuç bu: bedava güç değil, hedefin ucunda kaldığın ya da "Rekabet" sponsorunun prim ödediği günün aracı.

- **Bot:** bir eksenin payı 0,50 üstüyse kullanır.
- **Ekran:** Yarış haftası sayfasında tek satır, dört nokta kalan hakkı gösterir. **Yatay:** pist çizgisinin yanında.

### 4.7 Tasarım şefinin imzası

**Kaynak:** iGP ve Motorsport Manager tasarımcıları.

**Kural.** Her tasarım şefinin iki güçlü parçası (iş getirisi ×1,15) ve bir zayıf parçası (×0,90) olur. Puan etkisi bugünkü gibi kalır. Her parçaya eşit çalışan takımda ortalama kazanç %3,3. [hesap]

- **Karar:** pazarda 78 puanlı genel şef mi, 70 puanlı "taban ve arka kanat" ustası mı. Haftada bir.
- **Bot:** işe alırken kendi zayıf iki parçasına uyana %10 fazla değer verir.
- **Ekran:** kişi kartında araç silueti, iki parça yeşil, biri kırmızı, altında kelimeyle. **Yatay:** aynı kart geniş.

### 4.8 Paketin tamamı birlikte

Yön, motor, kit, seneye ve daha çalışkan botlar bir arada. Rakip sisi, itiraz, oylama ve şef imzası simülasyona **girmedi**.

| Takım ve oyuncu | Bugün | Paketle |
|---|---|---|
| Jaguaré, ilgili (4 giriş) | 5,4 | 5,8 |
| Jaguaré, ilgili ve ödeyen | 4,9 | 5,4 |
| Kitsune, normal | 3,6 | 3,7 |
| Montclair, normal | 2,0 | 2,1 |

- Son takım son beş yarışı ortalama 5,4. bitiriyor. Yarı sezon sözü duruyor.
- Ödeyenle ödemeyen arasındaki fark 0,4-0,5 sıra, bugünkü gibi.
- Kestrel'in her sezon şampiyon olması **çözülmedi**. 4.9'daki jeton düzeltmesi zararı azaltır, asıl çözüm ligde iki üç insan olması.
- Günlük ek süre tahminim 40-60 saniye. Onarım tıklaması kalktığı için net artış daha az.

### 4.9 Küçük düzeltme: kolay takım daha çok jeton kazanmasın

Bugün Kestrel'le şampiyonluk 190, Montclair'le ikincilik 188, Jaguaré'yle altıncılık 132 jeton. [hesap] Öneri: sıra ödülünü `0,6 + beklenen sıra × 0,06` ile çarp. Yeni değerler 139, 184 ve 140.

## 5. Kopyalanmayacaklar

| Ne | Kimde | Neden |
|---|---|---|
| Oyuncunun oyuncuya parça ya da bilgi satması | iGP şasi tedarikçisi | Çok hesaplı kazanır. Geliştirici çıkar çıkmaz bir bonusu kaldırmak zorunda kaldı |
| Kasa, kart, kopya parça | F1 Clash | Şansı satar, düşük puanın bir numaralı sebebi |
| Yarış sonrası sıra silme | Motorsport Manager | Beş dakika izlenen sonucun geri alınması oyunu kapattırıyor |
| Geliştirmeyi kapatan oylama | Motorsport Manager | Oyunun ana zevki oyla elinden alınıyor |
| 12 özellikli sürgü ekranı | F1 Manager | 4-5 dakikaya sığmaz. Aynı kararı A/B kartı verir |
| Günlerce ince ayar | GPRO, Motorsport Manager PC | İş gibi geliyor. Mobil sürüm bunu bilerek attı |
| Üç yarış gecikmeli puan zinciri | GPRO | 18 günlük sezonda altıda bir. Seneye çalış aynı gerilimi veriyor |
| Yetişmenin sezonlar sürmesi | Motorsport Manager | Bizde bir sezon 18 gün |
| **Tünel payını dönem dönem kilitlemek** | F1 Manager, gerçek F1 | Denedim. Hızlı yükselen ödeyen oyuncu altı yarış boyunca son sıranın payını kullanıyor, ödeyenin avantajı 0,4 sıradan 1,4 sıraya çıkıyor. Bugünkü canlı sıra daha adil |
| Gizli formül | iGP, OSM | Her iki toplulukta da güvensizlik doğurmuş |
| Habersiz hesap sınırı | iGP | Suçluyu değil sıradan oyuncuyu kızdırdı. Önce duyur, sonra uygula |

## 6. İnsanlar arası etkileşim: dört öneri

`c8e710a` kaydında ligde iki insan birbirine pazar dışında tek bir şey yapamıyordu; yeni kod bunu değiştiriyor (3.1). Dördü de aynı anda çevrimiçi olmayı gerektirmiyor, ligde bot varken de çalışıyor ve hiçbiri para taşımıyor.

### 6.1 Casus, perde ve itiraz

4.2 ve 4.3'teki kurallar. En güçlü etkileşim bu, çünkü hamlenin karşı tarafta bir izi var: "Bu gece garajına biri girdi."

| Kötüye kullanma | Önlem |
|---|---|
| Arkadaşın bilerek yakalanıp sana ödül kazandırması | Ödül para değil, 25 kariyer puanı. Aynı takıma üç yarışta bir |
| İki kişinin birine sürekli itiraz etmesi | Takım başına yarışta en çok bir itiraz kabul edilir, tutmayan itiraz hedefe bir şey kaybettirmez |
| Arkadaşların birbirine bilgi vermesi | Engellenemez. Bilgi 3 yarışta eskir |

### 6.2 Kural oylaması

4.5'teki kural. Oylama süresince her takım tercihini açıklayabilir ya da gizleyebilir. Botların eğilimi görünür, böylece bir kişinin oyu gerçekten kilit olabilir.

| Kötüye kullanma | Önlem |
|---|---|
| Çok hesapla oy yığmak | Oy, sezonda yarışların en az yarısına katılmış takıma verilir |
| Oy satma | Para aktarma yolu olmadığı için karşılığı yok |

### 6.3 Dönem rakibi

**Kural.** Her 6 yarışta bir, her insana puanda en yakın insan rakip atanır. İnsan sayısı tekse biri botla eşleşir. Her yarışta önde bitiren bir puan alır. Dönem sonunda kazanana 40 kariyer puanı ve kupa dolabında rakibin renginde küçük bir plaka. Onay istemez, reddedilmez.

Yarış ekranında rakibin iki arabası işaretlenir, bülten bir cümle ayırır: "Kapışma 3-2, sıradaki pist onun pisti."

| Kötüye kullanma | Önlem |
|---|---|
| Arkadaşın bilerek yavaşlaması | Ödül küçük ve yalnız kariyer puanı. Sezonda en çok 3 dönem |
| İkinci hesabı rakip yapmak | Eşleşmeyi sistem seçer, aynı çift sezonda iki kez eşleşmez |
| Rakibin bırakması | Koltuk bota geçerse eşleşme botla sürer |

### 6.4 Telsiz: hazır mesaj ve dürtme

**Kural.** On altı hazır cümle ve dört tepki. Haberlere, sonuçlara ve rakibe gönderilir. Günde 6 hak. Yarıştan önce tek basın açıklaması: "Bugün podyum için buradayız" gibi bir iddia. Tutarsa 10 kariyer puanı, tutmazsa bülten hatırlatır.

**Dürtme:** bir gündür girmeyen insana günde bir bildirim. **Ortak seri:** ligdeki insanların en az %70'i 6 yarışın 5'ine hazırlanmışsa hepsine 5 jeton. En az 4 insan gerekir. Oyuncunun arkadaşını lige geri çağırması için bir sebep verir.

| Kötüye kullanma | Önlem |
|---|---|
| Taciz | Serbest yazı yok. Tek dokunuşla sustur |
| Jeton için sahte hesap | En az 4 insan, hesabı 7 günden yeni olan sayılmaz, hesap başına ayda en çok 15 jeton |
| Bildirim yorgunluğu | Kişi günde en çok bir dürtme alır, ayarlardan kapanır |

Dürtme için gerçek bildirim sunucusu gerekir. Bugün `mobile/src/lib/notices.ts` yalnız telefonun kendi kurduğu bildirimleri kullanıyor.

### 6.5 Şimdilik hayır

- **Kulüp:** Top Eleven ve F1 Clash'te değerli, ama birkaç yüz aktif lig ister. Aynı ligde ikinci sezon tutarsa sonraki adım.
- **Ortak parça projesi ve para hediyesi:** iGP dersi.
- **Serbest sohbet:** denetim yükü getirir, tek başına oyuncuyu tutmaz.

## 7. Bugünkü mantığın eksikleri

`c8e710a` kaydına göre. 1, 5, 9 ve 13 numaralar yeni kodda büyük ölçüde, 7 kısmen ele alınmış.

| # | Dosya ve kural | Sorun | Öneri |
|---|---|---|---|
| 1 | `bot.ts`, `WAKE`, `parts`, `build` | Botlar 40-63 M ile sezonu bitiriyor | 4.0 |
| 2 | `act.ts`, `list` ve `buy` (teklif için ayrıca 3.1) | **Açık kapı.** Fiyat değerin yarısı ile 1,5 katı arasında ve arkadaş ilanı anında alabiliyor. Kestrel'in 22,5 M'lık sürücüsü 11,2 M'a geçer; bu, başlangıç bütçesinin üçte biri kadar hediye | İnsandan insana satışta değerin %85-%120'si, ilk 60 dakika kimse alamaz ve isteyenler arasından kura çekilir, aynı çift sezonda bir kez, üç yarış oynamadan satış yok |
| 3 | `view.ts`, `viewOf` | Her takımın `parts` ve `axes` değeri telefona tam gidiyor. Ekranda gizlesen bile okunur | 4.2, sunucuda kelimeye çevir |
| 4 | `economy.ts`, `APPROACH` | Üç iş türünün para başına getirisi 1,03 / 1,01 / 1,00. Para dar olduğu için seçim boş | Uzun mesai maliyeti 1,85 yerine 1,7, Cesur 0,9 yerine 1,05. Denenmedi, önce ölç |
| 5 | `car.ts`, `AXIS_PARTS` | Bir parçanın tek hali var, arabalar birbirine dönüyor | 4.1 |
| 6 | `car.ts`, `MAX_LEVEL`, `PHASES` | Parçaların %1,9'u beşinci evreyi görüyor, "Son sürüm" modeli boşa çizilmiş | Evreyi 16 seviyeye yay: 1-3, 4-6, 7-9, 10-12, 13+. Bu durumda yön seçimi 4, 7, 10 ve 13'te sorulur, 4.1'in büyüklükleri yeniden ölçülür |
| 7 | `league.ts`, `newSeason` | Şampiyon önde başlıyor, oyuncunun kararı yok | 4.5 |
| 8 | `league.ts`, `settle` ve `repair` | Her gün aynı tıklama, kararı yok | 4.4 |
| 9 | `league.ts`, `finishJob` | Parça hiç geri gitmiyor, hiçbir şey tutmamazlık etmiyor | 4.3 |
| 10 | `types.ts`, `Staff` | Personel tek sayı, kimliği yok | 4.7 |
| 11 | `economy.ts`, `seasonJeton` | En kolay takım en çok jetonu veriyor | 4.9 |
| 12 | `league/service.ts`, `sit` | Aynı kişinin iki hesabıyla aynı lige girmesine karşı bir denetim görmedim | Aynı cihazdan aynı lige ikinci hesap alınmasın. Kardeşler için özel ligde kurucu izin verebilsin. Önce duyur |
| 13 | Bütün `shared/src` | İnsanlar arası hamle yok | 6. bölüm |

## 8. Yapım sırası

1. **Bugün, küçük ve kesin:** teklif pompası (3.1), 7. bölümdeki 2 numaralı pazar kapısı, `newSeason` eğimi, 4.9 jeton.
2. **İlk büyük adım:** 4.2 sis. Yön zaten yazıldığı için hemen değer kazanır: gizli yön, casusa bakacak bir şey verir.
3. **Sonra:** 4.4 motor havuzu ve 4.6 pist kiti. İkisi de yarış haftası ekranına giriyor.
4. **Ardından:** 4.3 gri alan ve itiraz.
5. **En son:** 4.7 şef imzası, 6.4'teki dürtme ve ortak seri.

`balance.test.ts` için üç yeni söz: hep aynı yönü seçen oyuncu takvime bakandan en çok 1,5 sıra geride kalır; sürekli gri çalışan, uzun mesai çalışandan önde bitmez; hiç motor değiştirmeyen en az 2 sıra kaybeder.

## 9. Doğrulayamadıklarım

- **Reddit** hiçbir araçla açılmadı. Oyuncu sesi Steam ve iGP forumlarından geldi, çoğu 2016-2018 ve 2024-2026. Bir başlık, bütün oyuncuları temsil etmez.
- Fandom wikileri, AllClash ve Hattrick sayfaları otomatik okumayı reddediyor. Steam inceleme akışı da açılmadı, bu yüzden Motorsport Manager ve F1 Manager için yüzdeli şikâyet sayımı yok.
- F1 Clash parçalarının güncel yükseltme maliyetleri ve kulüp ödüllerinin bugünkü hali.
- iGP'nin güncel araştırma formülünün tamamı. Yalnız verim yüzdesi yazılı. Cihaz başına hesap sınırının bugün yürürlükte olup olmadığı da belirsiz.
- Football Manager Mobile'da bize örnek olacak eşzamansız lig özelliği bulamadım.
- Motorsport Manager'da rakibin parçasını çalma mekaniği için kaynak bulamadım.
- Arkadaşlı ligin oyuncuyu ne kadar tuttuğuna dair güvenilir bir sayı yok. Dolaşan yüzdeler kaynaksız.
- Simülasyondaki "insan" basit bir taklit. Merak, inat ve arkadaşlık ölçülmüyor. Eğlence sıralaması benim yargım.
