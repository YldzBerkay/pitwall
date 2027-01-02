# Geliştirme stratejileri denemesi (1 Ocak 2027)

Soru: hep en kısa işi seçen, hep en kritik parçayı seçen ve hep en uzun işi seçen oyuncu nasıl bitirir?

Oyunun kendi kodu (`shared/src`) çalıştırıldı, rakipler botlar. Her hücrede aynı ligler (aynı tohumlar) oynandı. Hiçbir denge kuralı değiştirilmedi.

## Tekrar çalıştırmak

`shared/` klasöründe:

```bash
for s in "main 40" "grid 32" "other 32" "extra 32" "duel 40" "queue 32" "absent 32"; do set -- ${=s}; node_modules/.bin/tsx sim/strategies.ts $1 $2 --json=/tmp/$1.json; done
```

Aynı tohum aynı sonucu veriyor: `main` 12 tohumla ikinci kez koşturuldu, 540 oyunun hepsi aynı çıktı.

Kaydedilen sonucu yeniden tabloya dökmek: `node_modules/.bin/tsx sim/strategies.ts show /tmp/main.json`. Setlerin ne ölçtüğü `sim/strategies.ts` dosyasının başında yazıyor. Döngü zsh içindir.

## Oyuncu tipleri

| Ad | Ne seçiyor |
|---|---|
| Hep en kısa | En düşük seviyeli parça, Hızlı |
| Hep en kritik | O an arabaya en çok kazandıracak parça, Normal |
| Hep en uzun | En yüksek seviyeli parça, Uzun |
| Mühendisin önerisi | Uygulamanın önerdiği parça, Normal |
| Saate bakan | En çok kazandıracak parça, dönene kadar bitecek en uzun iş |

Takımlar: Jaguaré (zayıf), Montclair (orta), Kestrel (güçlü). Girişler: günde 1 (19.00), 4 ya da 8.

## Sonuç: sezon sonu sırası (11 takım, 40 lig)

| Takım, günde giriş | Hep en kısa | Hep en kritik | Hep en uzun | Mühendisin önerisi | Saate bakan |
|---|---|---|---|---|---|
| Jaguaré, 1 | 10,6 | 10,2 | 9,3 | 10,1 | **7,9** |
| Jaguaré, 4 | 7,1 | 6,6 | 10,9 | 6,5 | **6,0** |
| Montclair, 1 | 7,3 | 6,6 | 6,2 | 6,7 | **4,1** |
| Montclair, 4 | 3,3 | **2,8** | 10,0 | 2,9 | 3,0 |
| Kestrel, 1 | 2,7 | 2,1 | 2,5 | 2,5 | **2,0** |
| Kestrel, 4 | 1,4 | 1,4 | 4,7 | **1,3** | **1,3** |

Günde 8 giriş, 4 girişle aynı sonucu veriyor (en çok 0,3 sıra fark). Dördün üstünde girmek bir şey kazandırmıyor.

## Neden: iki ayrı seçim var

Parça seçimi ile iş türünü ayrı ayrı denedim (`grid`, 32 lig). Sıra:

| Takım, giriş | Parça | Hızlı | Normal | Uzun |
|---|---|---|---|---|
| Jaguaré, 1 | en kritik | 10,2 | 10,1 | **7,6** |
| | en düşük | 10,5 | 10,3 | 8,6 |
| | en yüksek | 10,3 | 10,1 | 9,2 |
| Jaguaré, 4 | en kritik | **5,9** | 6,4 | 6,5 |
| | en düşük | 6,9 | 7,2 | 7,5 |
| | en yüksek | 10,9 | 10,9 | 10,9 |
| Montclair, 1 | en kritik | 7,1 | 6,5 | **4,2** |
| | en düşük | 7,2 | 7,1 | 5,0 |
| | en yüksek | 7,4 | 7,1 | 6,2 |
| Montclair, 4 | en kritik | **2,4** | 2,6 | 2,8 |
| | en düşük | 3,3 | 4,0 | 3,4 |
| | en yüksek | 9,4 | 9,8 | 10,0 |

- **Günde bir giren için sınır mekanik süresi.** En çok 2 iş çalışır, 2 iş sırada bekler. Uzun iş bu dört yeri gün boyu dolu tutuyor. Normal yerine Uzun, zayıf ve orta takımda 2,3-2,5 sıra kazandırıyor. Parça seçimi ikinci derecede.
- **Sık giren için sınır bütçe.** Para başına kazanç üç iş türünde neredeyse aynı (8. seviyede 1 M için Hızlı 0,73, Normal 0,71, Uzun 0,69 seviye). En kritik parçada iş türü en çok 0,6 sıra oynatıyor. Belirleyici olan parça.
- **En yüksek parçaya yüklenmek tuzak.** Seviye arttıkça aynı para daha az seviye getiriyor (3. seviyede 1 M ≈ 2,5 seviye, 8. seviyede 0,7). Zayıf ve orta takımda, günde 4 girişte, bu oyuncunun ortalama parça seviyesi sezonu 10,3-11,8'de kapatıyor, en kritiği seçeninki 13,8-14,1'de. Dört girişte Jaguaré ve Montclair sonlarda kalıyor.
- **"Hep en kısa" baskın değil, işe yaramaz da değil.** Sık girende en kritiğin en çok 1 sıra gerisinde. Günde bir girende, zayıf ve orta takımda, Uzun seçenin 2,7-3,2 sıra gerisinde.

Günde bir giren "hep en yüksek parça + Uzun" oyuncusu, aynı seçimi yapan sık girenden iyi bitiriyor. Sebebi boştaki mekaniklerin kendi seçtiği Normal işler: bu oyuncunun işlerinin üçte biri onlardan geliyor.

## Sezon boyunca araba hızı

Arabanın 11 takım arasındaki hız sırası; 3., 9. ve 18. yarıştan sonra (12 lig):

| Takım, giriş | Hep en kısa | Hep en kritik | Hep en uzun | Saate bakan |
|---|---|---|---|---|
| Jaguaré, 1 | 10,2 → 9,5 → 7,6 | 10,1 → 8,6 → 6,1 | 9,2 → 4,0 → 2,8 | 8,7 → 2,1 → 2,1 |
| Jaguaré, 4 | 2,3 → 1,7 → 2,3 | 2,1 → 1,0 → 2,0 | 9,0 → 11,0 → 11,0 | 1,8 → 1,3 → 2,0 |
| Montclair, 1 | 6,8 → 6,5 → 2,8 | 7,2 → 5,3 → 1,8 | 6,3 → 4,8 → 3,2 | 5,5 → 1,5 → 1,3 |
| Montclair, 4 | 1,5 → 1,5 → 2,8 | 1,7 → 1,3 → 2,3 | 6,1 → 10,9 → 11,0 | 1,2 → 1,2 → 3,7 |

Sık giren zayıf takımın arabası üçüncü yarıştan sonra en hızlılar arasında. Zayıf takımda günde bir giren aynı yere Uzun ile 9. yarışta geliyor, Normal ile sezon sonunda bile gelemiyor.

## Diğer ölçümler (`main`, Jaguaré)

| | Kısa, 1 | Kritik, 1 | Uzun, 1 | Kısa, 4 | Kritik, 4 | Uzun, 4 |
|---|---|---|---|---|---|---|
| Puan | 9 | 18 | 38 | 111 | 136 | 2 |
| İş (oyuncu + mekaniklerin kendi) | 59+27 | 58+27 | 42+23 | 127 | 113 | 39 |
| Mekaniklerin boş süresi | %73 | %65 | %47 | %62 | %49 | %57 |
| Parçaya harcanan, M | 81 | 86 | 108 | 119 | 121 | 81 |
| Tesise harcanan, M | 34 | 33 | 21 | 22 | 22 | 15 |
| Sezon sonunda kalan, M | 9 | 11 | 9 | 7 | 8 | 5 |
| Parça güvenilirliği | 81 | 82 | 85 | 76 | 80 | 85 |
| Sezonda arıza (araç-yarış) | 3,8 | 3,7 | 3,3 | 3,6 | 3,5 | 3,3 |

- Sezon sonunda kalan para yanıyor. Üç takımda günde bir girende 7-18 M, sık girende 5-8 M kalıyor.
- Hızlı işler güvenilirliği düşürüyor ama sezonluk arıza sayısı yarım arızadan az oynuyor.
- Motor sağlığı (64-65) ve motor cezası (yok denecek kadar az) bu seçimlerden etkilenmiyor.

## İkinci sezon

Aynı alışkanlıkla ikinci sezonda sıra (günde 4 giriş; kısa / kritik / uzun / öneri / saate bakan): Jaguaré 7,2 / 6,4 / 10,9 / 6,5 / 6,3; Montclair 5,3 / 4,6 / 10,9 / 4,1 / 4,9; Kestrel 2,7 / 2,3 / 9,3 / 2,8 / 1,9. Zayıf takım ikinci sezonda daha yukarı çıkmıyor.

## Sıra daha uzun olsaydı (`queue`)

Sıraya 2 yerine 4 iş alınsaydı (betik fazlasını elle koyuyor, oyun kuralı aynı):

| Takım, günde 1 giriş | Normal, bugün | Normal, sıra 4 | Saate bakan, bugün | Saate bakan, sıra 4 |
|---|---|---|---|---|
| Jaguaré | 10,1 | 8,5 | 7,6 | 7,1 |
| Montclair | 6,5 | 4,5 | 4,2 | 3,4 |
| Kestrel | 2,1 | 2,0 | 1,9 | 1,8 |

Günde 4 girende değişiklik yok (en çok 0,5 sıra, iki yöne de).

## Günleri atlamak (`absent`)

Referans oyuncu her gün giriyor. Sezon sonu sırası (32 lig):

| | Jaguaré, 1 giriş | Montclair, 1 giriş | Jaguaré, 4 giriş | Montclair, 4 giriş |
|---|---|---|---|---|
| Her gün giren | 7,6 | 4,2 | 5,9 | 3,2 |
| Her üç günden birini atlayan | 9,7 | 6,3 | 7,2 | 3,8 |
| 3 yarış hiç girmeyen (7-9. yarışlar) | 9,1 | 5,7 | 6,8 | 3,9 |
| 7 yarış hiç girmeyen (7-13. yarışlar) | 9,9 | 6,8 | 7,7 | 4,7 |

- Günde bir giren için her üç günden birini atlamak, bir hafta hiç girmemek kadar kötü. Atlanan günde sıradaki işler bitiyor, mekanikler boş kalıyor.
- Uzun yokluk ikinci sezona pek taşınmıyor. 7 yarış girmeyenin ikinci sezon sırası, her gün girenin en çok 0,6 sıra gerisinde.

**Koltuk kuralı (ana oturumda düzeltildi).** Deneme sırasında şu çıktı: tek oyuncu son yarış günü ve sezon arası girmez, "Kalıyorum"a da basmazsa koltuğu gidiyor ve lig kapanıyordu. Yeni kuralda devamsızlık ligdeki son oyuncuyu kaldırmıyor (`league.ts`). Yukarıdaki tablo yeni kuralla koştu; ilk sezon rakamları eski kuralda da aynıdır. Başka oyuncusu olan ligde, 2 günden uzun girmeyen ve "Kalıyorum" demeyen oyuncu yeni sezonda yine yerini bota bırakıyor.

## Diğer davranışlar (`other`, `extra`)

Karşılaştırılan oyuncu her şeyi yapan "saate bakan" oyuncu. Sayılar kaç sıra geride bitirildiği (32 lig, ilk sezon):

| Davranış | Jaguaré, 1 | Jaguaré, 4 | Montclair, 1 | Montclair, 4 |
|---|---|---|---|---|
| Hiç parça geliştirmeyen | 3,4 | 5,1 | 6,7 | 7,8 |
| Parçaya hep pistlerin tersine yön veren | 2,7 | 4,4 | 4,9 | 6,2 |
| Yönü hep "İkisine de" bırakan | 1,8 | 4,1 | 2,3 | 5,0 |
| 10. yarışa kadar parçaya dokunmayan | 3,3 | 5,0 | 6,3 | 7,7 |
| Tek parçaya (taban) yüklenen | 3,3 | 5,1 | 5,8 | 7,6 |
| İki parçaya yüklenen | 2,8 | 5,1 | 3,3 | 6,4 |
| Sponsor almayan | 2,8 | 3,5 | 5,0 | 4,7 |
| Bütün parayı başta harcayan | 2,6 | 3,4 | 3,2 | 3,9 |
| Her yarış motor değiştiren (36 startın 29'u cezalı) | 2,5 | 2,6 | 2,8 | 2,9 |
| Yıldızlarını satıp ucuz sürücüyle koşan | 2,1 | 2,1 | 3,3 | 3,1 |
| 4. yarıştan beri gelecek sezonun arabasına çalışan | 2,1 | 2,1 | 2,3 | 1,6 |
| Hep "Riskli" iş | 2,0 | 1,1 | 2,6 | 1,7 |
| Yarış antrenmanına çıkmayan | 1,6 | 2,3 | 1,7 | 2,1 |
| Motoru hiç değiştirmeyen | 1,7 | 1,7 | 2,2 | 1,7 |
| Sürücü ve pit çalışması yaptırmayan | 1,4 | 1,6 | 1,1 | 0,2 |
| Yarış planına dokunmayan | 0,8 | 1,3 | 0,7 | 0,6 |
| Sürekli casus gönderen | 0,8 | 1,3 | 0,4 | 0,2 |
| Hiç onarmayan | 0,6 | 0,8 | 0,4 | 0,2 |

Fark yaratmayanlar (en çok 0,5 sıra): reklamla süre kısaltmak, gelecek sezona hiç çalışmamak, parası yettikçe iyi sürücü almak, gizli testleri ilk iki yarışta harcamak.

İki davranış referansı geçiyor:

- **Al-sat yapmak.** Zayıf takımda ilk sezonda 1,1-1,5 sıra kazandırıyor. İkinci sezonda Jaguaré 8,3 yerine 4,5 (1 giriş), 6,3 yerine 4,8 (4 giriş) bitiriyor. Para kışın siliniyor, alınan sürücüler kalıyor.
- **Tesis yapmamak.** İlk sezonda 0,1-1,4 sıra kazandırıyor. Betik fırsat buldukça en ucuz tesisi yapıyor; atölyeyi öne almak daha da kötü (zayıf takımda 2 sıra). İkinci sezonda sonuç karışık. Üçüncü ve sonraki sezonlar ölçülmedi.

## İki insanlı lig (`duel`)

İkinci oyuncu Kestrel'de, aynı sıklıkta ve aynı akılla (40 lig):

| Diğer oyuncu, giriş | Kestrel şampiyon, 1. sezon | 2. sezon | Kestrel'i geçme, 1. sezon | 2. sezon |
|---|---|---|---|---|
| Jaguaré, 1 | %57 | %23 | %3 | %15 |
| Jaguaré, 4 | %83 | %43 | %3 | %13 |
| Montclair, 1 | %57 | %23 | %13 | %45 |
| Montclair, 4 | %75 | %33 | %15 | %33 |

## Denge isteklerinle karşılaştırma

- **"İyi yönetilen son takım 4.-5. takımla mücadele edebilsin."** Günde 4 giren Jaguaré 6. bitiriyor. Arabası 3 yarış sonra hızda ortalama 2. sıra civarında; puanda neden 6. kaldığını ayrıca ölçmedim. Günde 1 giren Uzun ile 7,6, Normal ile 10. İkinci sezonda yukarı çıkmanın yolu sürücü pazarı: al-sat ile 4,5-4,8, parası yettikçe iyi sürücü alarak 5,4-6,1.
- **"İyi takımı alan yürüyüp gitmesin."** İlk sezonda gidiyor: günde 4 giren botlara karşı %83-85, ikinci bir oyuncuya karşı %57-83 şampiyon. İkinci sezonda belirgin biçimde yavaşlıyor.

## Oyunda eksik gördüklerim

1. **İş türü hep "Normal" seçili geliyor** (`mobile/app/(tabs)/arac.tsx`). Günde bir giren biri dokunmazsa zayıf ve orta takımda 2,3-2,5 sıra kaybediyor. Ekranda "Gece bırakmak için iyi" yazıyor ama yalnızca Uzun seçilince.
2. **Sıra 2 işlik.** Günde bir giren Normal iş verirse mekanikler günün çoğunda boş (boş süre %64-71).
3. **Sıradaki iş için hatırlatma yok** (`mobile/src/lib/notices.ts`). Bildirim yalnızca o an çalışan işler için kuruluyor. Sıradan başlayan iş bitince, uygulama arada açılmadıysa haber gelmiyor.
4. **En yüksek parça tuzağını ekran söylemiyor.** Geliştirme sayfası seçili parçanın kazanacağı seviyeyi gösteriyor, parçaları yan yana karşılaştırmıyor. "Mühendisin önerisi"ne uymak bu hataya düşürmüyor: en kritiği seçmekle hemen hemen aynı sonucu veriyor.
5. **Sezon sonunda artan para yanıyor.** Günde bir giren 7-18 M'i harcayamadan bitiriyor.
6. **Güçlü takım botlara karşı kolay.** En yüksek parçaya yüklenmedikçe, günde 4 giren Kestrel oyuncusu liglerin %83-85'inde şampiyon; günde 1 giren, Uzun'u seçerek, %57'sinde.
7. **Yön seçiminde öneriye uymamak çok pahalı.** "İkisine de" orta yol gibi duruyor ama 1,8-5,0 sıra kaybettiriyor (güçlü takımda 2,7-4,2). Uygulama önerilen yönü seçili getiriyor; değiştirmenin bedeli ekranda yazmıyor.
8. **Gelecek sezonun arabasına erken çalışmak tuzak.** Düğme 4. yarıştan sonra açılıyor ve "sezona önde başla" diyor. O yarıştan itibaren bir mekaniği buna ayıran 1,6-2,3 sıra kaybediyor; iki sezonu da böyle oynayınca ikinci sezonda da geride. Son 3 yarışta çalışmak ise ilk sezona bir şey kaybettirmiyor, ikinciye en çok 0,8 sıra katıyor.

## Öneriler (hiçbiri uygulanmadı)

Kural değiştirmeden, yalnızca uygulamada:

- İş türü Uzun seçili gelsin. Günde bir gireni 2,3-2,5 sıra yukarı taşıyor; sık girende en kritik parçada Normal ile arasında en çok 0,2 sıra fark var. Bedeli: Uzun iş daha pahalı, parası az olan oyuncu düğmede "eksik" görebilir.
- Sıradaki işler de bitince ya da mekanik boşta kalınca bir bildirim.

Kural değişikliği (onayın gerekir):

- Sırayı 4 işe çıkarmak. Günde bir giren "Normal" oyuncuya zayıf ve orta takımda 1,6-2 sıra kazandırıyor, sık girene etkisi yok. Favoriyi güçlendirmiyor: Kestrel'de fark 0,1.

## Sınırlar

- Oyuncular betik. Yarış sırasında duvardan talimat vermiyorlar, ana sette al-sat yapmıyorlar.
- Rakipler bot. İki insanlı lig yalnızca `duel` setinde.
- "Sıra 4 işlik" denemesinde fazla işleri betik sıraya elle koyuyor; botlar bundan yararlanmıyor.
- Hücre başına 32-40 lig. Sıra farklarında belirsizlik yaklaşık ±0,2-0,4.
