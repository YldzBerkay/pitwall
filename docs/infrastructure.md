# Yayına almak

Sunucu Railway'e, uygulama mağazalara gider. Değişkenlerin tam listesi [server/README.md](../server/README.md) içinde.

> v2 henüz Railway'de çalıştırılmadı. Aşağıdakiler hazırlıktır.

## Sunucu

`server/` paketi `../shared` klasörüne bağlıdır. Railway servisinin kök klasörü `server/` olursa `shared/` gelmez. Bu yüzden:

1. Servisin **Root Directory** alanını boş bırak (deponun kökü).
2. **Config file** olarak `/server/railway.json` ver. Derleme `server/Dockerfile` ile yapılır, `shared/` de içeri alınır.
3. Projeye PostgreSQL ekle; `DATABASE_URL` kendiliğinden gelir.
4. `SESSION_SECRET` ve `EMAIL_HASH_PEPPER` üret, konsola gir:

```bash
openssl rand -base64 48
```

5. Satış açılacaksa makbuz değişkenlerini, sosyal giriş açılacaksa sağlayıcı değişkenlerini gir.
6. `ADS_TRUST_CLIENT` **koyma**.
7. Sağlık kontrolü `/health`.

Şema açılışta kurulur ve hata olursa süreç çıkar. Tek kopya yeter; iki kopya da güvenlidir, çünkü saat ligleri satır kilidiyle alır.

**v1 veritabanının üstüne kurma.** v2'nin şeması baştan yazıldı (`001_identity.sql`, `002_game.sql`, `003_visits.sql`). Yeni bir veritabanı aç.

## En kritik üç uyarı

1. **`EMAIL_HASH_PEPPER` asla döndürülmemeli.** Hesaplar, doğrulanmış
   e-postanın biberli (peppered) bir hash'i üzerinden sağlayıcılar arasında
   bağlanır; ham adres hiçbir zaman saklanmaz. Pepper'ı döndürmek mevcut
   *her* bağlantıyı öksüz bırakır — Google ile kayıt olup sonra Apple ile
   giriş yapan bir kullanıcı kendi hesabına değil, sıfırdan boş bir hesaba
   düşer. Bunun geri dönüşü yoktur; eski pepper'la üretilmiş hash'leri yeni
   pepper'a taşıyacak bir migration yolu da yoktur.
2. **`SESSION_SECRET` döndürülebilir.** Tek sonucu, mevcut tüm oturum
   token'larının doğrulanamaz hale gelmesidir — herkes oturumdan atılır ve
   yeniden giriş yapar. Bunu pepper ile karıştırmayın: biri (pepper) kalıcı
   veri bütünlüğünü etkiler ve geri dönüşsüzdür, diğeri (oturum sırrı) sadece
   geçici bir oturum durumunu etkiler ve zararsızca döndürülebilir.
3. **Migration'lar başlangıcı kilitler.** `runMigrations()`, `listen()`'dan
   önce çalışır; başarısız olursa süreç hatayı loglayıp `exit(1)` ile çıkar,
   Railway dağıtımı sağlıksız (unhealthy) olarak işaretler. Bu kasıtlıdır —
   yarı uygulanmış bir şema üzerinden asla servis vermeyiz. Bu şekilde
   başarısız olan bir dağıtım yeniden başlatma ile değil, migration'ı
   düzeltmekle çözülür.

## Sağlayıcı kimlik bilgileri kurulumu

- **`GOOGLE_CLIENT_IDS`**: Google Cloud Console → API'ler ve Hizmetler →
  Kimlik Bilgileri altında oluşturulan OAuth istemci ID'leri. iOS ve Android
  ayrı istemci ID'leridir; değişken virgülle ayrılmış birden çok değeri kabul
  eder (`ios-id,android-id`).
- **`APPLE_BUNDLE_IDS`**: Apple Developer hesabındaki uygulama bundle
  identifier'ı (birden çoksa yine virgülle ayrılmış liste).
- **`FACEBOOK_APP_ID`** / **`FACEBOOK_APP_SECRET`**: Meta for Developers
  üzerinde oluşturulan uygulamanın app id ve app secret'ı.

Bu değişkenlerden biri **ayarlanmazsa ilgili giriş yöntemi kapalı-güvenli
(fail closed) davranır** — o sağlayıcıyla gelen her girişi reddeder, hiçbir
şeyi kabul etmez. Yani eksik bir sağlayıcı yapılandırması sisteme zarar
vermez ama sessizce devre dışı kalır; dağıtımdan sonra her yöntemi tek tek
denemek gerekir.

## Uygulama

| Ne | Nerede |
|---|---|
| Sunucu adresi | `EXPO_PUBLIC_API` |
| Ödüllü reklam birimleri | `EXPO_PUBLIC_AD_IOS`, `EXPO_PUBLIC_AD_ANDROID` |
| AdMob uygulama kimlikleri | `mobile/app.json`, `react-native-google-mobile-ads` (şu an Google'ın deneme kimlikleri) |
| AdMob geri çağrı adresi | AdMob konsolunda her birime `https://<sunucu>/ads/ssv` |
| Mağaza ürünleri (tüketilen) | `com.yberkayarda.pitwall.` ile başlayan `jeton100`, `jeton550`, `jeton1200`, `jeton2600` |

## Yayından önce açık işler

- Misafir hesabı açmaya hız sınırı yok. Sunucunun önüne (Cloudflare ya da Railway) bir sınır koy.
- iOS'ta izleme izni (ATT) ve reklam onayı (UMP) metni.
- Mağaza metinlerinde "F1", "Formula 1", "Grand Prix" geçmesin.
