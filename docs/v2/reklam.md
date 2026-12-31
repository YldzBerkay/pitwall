# Reklam: denetim, kurallar, yayın listesi

31 Aralık 2026. Kaynaklar: `multiple-games` projesindeki reklam çalışması (`docs/reklam-stratejisi.md` ve orada gerçek telefonlarda öğrenilenler), bu projenin [gelir araştırması](arastirma-gelir.md), Google ve Apple belgeleri.

## Karar

Yalnızca ödüllü reklam: oyuncu kendisi seçer. Banner, açılışta reklam ve araya giren reklam yok.

| Yer | Oyuncu ne alır | Sınır |
|---|---|---|
| Süren iş | 30 dakika kısalır | Yarış başına 3 |
| Yarış sonu | Prim büyür | Yarış başına 1 |
| Mağaza | 2 jeton | Günde 3 |
| Kendi ligini kurmak | 5 reklam = 1 lig | Günde 5 |

İlk üçünün toplamı günde en çok 8. OSM'de de bir reklam antrenmanı 30 dakika kısaltıyor ([eski rehber](https://www.levelwinner.com/online-soccer-manager-20-21-beginners-guide-tips-tricks-strategies-for-winning-more-consistently/)).

## Denetimde bulunanlar

| Bulgu | Tehlikesi | Yapılan |
|---|---|---|
| Sunucu, "izlendi" bildiriminin bizim reklam birimimizden geldiğine bakmıyordu. Google bütün yayıncıların bildirimini aynı anahtarla imzalar | Kendi AdMob hesabı olan biri bedava jeton alabilirdi | Birimler `ADMOB_REWARDED_AD_UNITS` listesinde olmalı. Liste boşsa reklam teklif edilmez, `/health` uyarır |
| Reklamlar yan yana açılırsa günlük sınır aşılıyordu | Sınırsız ödül | Sınır ödül verilirken de sayılır |
| Reklam ancak düğmeye basınca yükleniyordu | Öteki projede gerçek telefonlarda reklam hiç yetişmedi | Düğmenin olduğu ekran açılınca yüklenir, 55 dakikadan eskisi atılır, gelmezse üç kez yeniden denenir |
| Avrupa'nın istediği onay formu yoktu | Avrupa'da reklam gelmez, kural ihlali olur | Google'ın onay adımı ilk reklamdan önce çalışır. Ayarlar'da "Reklam izinlerin" yalnız gereken ülkede görünür |
| iOS izleme izni metni vardı ama soru hiç sorulmuyordu | Apple bunu ret nedeni sayabiliyor | Metin kalktı. Reklamlar kişiselleştirilmez, oyuncu izlenmez. Gizlilik sayfası da buna göre düzeltildi |
| Reklam gelmeyince nedeni bilinmiyordu | Testte körlük | Neden `ad_views.fault` alanına yazılır (`load no-fill`, `load not-approved`, `start consent-late` gibi) |
| Uygunsuz reklamı bildirme yolu yoktu | Apple 2.5.18 | Ayarlar, "Uygunsuz reklamı bildir": son izlenen reklam işaretlenir |
| Oyunun sesi reklamın üstüne biniyordu | Rahatsız edici | Reklam sürerken oyun susar |
| Google'ın alıcı listesi (SKAdNetwork) eksikti | iOS'ta daha düşük gelir | Google'ın 50 kimliği eklendi |

Simülatörde denendi: Google'ın test reklamı mağaza açıkken arkada yüklendi, basınca hemen açıldı, bitince 2 jeton geldi ve hak bir azaldı.

Denenmedi: gerçek reklam kimliği, Google'ın gerçek bildirimi, Avrupa onay formu, gerçek telefon, Android.

## Yayından önce yapılacaklar

Senin hesabınla yapılması gerekenler:

- [ ] AdMob'da Pit Wall için iOS ve Android uygulaması aç, her birinde bir **Ödüllü** (Rewarded) birim. "Ödüllü geçiş" değil.
- [ ] Birimlerde sunucu doğrulamasını aç, adres: `https://<sunucu>/ads/ssv`. "Verify URL" 200 dönmeli.
- [ ] AdMob, Gizlilik ve mesajlar: yalnız **Avrupa düzenlemeleri** mesajını yayınla. **IDFA açıklama mesajını açma:** izleme izni istemiyoruz, açılırsa oyuncuya İngilizce bir izin penceresi çıkar.
- [ ] Kumar ve yetişkin kategorilerini engelle.
- [ ] `app-ads.txt` dosyası olan bir web sayfası, mağaza sayfasında geliştirici sitesi olarak yazılı.
- [ ] App Store gizlilik etiketi: "izleme için kullanılmaz". Play Data Safety formunda reklam verisi.

Kimlikler gelince:

- [ ] `mobile/app.json` uygulama kimlikleri; derlemede `EXPO_PUBLIC_AD_IOS` ve `EXPO_PUBLIC_AD_ANDROID`. Boş bırakılırsa Google'ın test reklamı oynar, para kazandırmaz.
- [ ] Sunucuda `ADMOB_REWARDED_AD_UNITS` iki birimle dolu, `ADS_TRUST_CLIENT` **silinmiş**. `/health` uyarı vermemeli.

Arkadaşlarla testte: test reklamı Google'dan bildirim göndermez, bu yüzden test sunucusunda `ADS_TRUST_CLIENT=1` kalır. `/health` bunu uyarı olarak gösterir.

## Beklenti

Gelir araştırmasındaki kaba hesap: 10.000 günlük oyuncu, kişi başı 1,4 reklam ve 3 dolar eCPM ile günde yaklaşık 42 dolar. Kişiselleştirilmemiş reklam bunun altında kalabilir. Reklam destek geliridir; asıl gelir jeton paketleri olmalı.
