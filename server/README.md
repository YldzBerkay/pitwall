# Pit Wall sunucusu

Node 24, Postgres 16, düz HTTP. Oyunun kuralı burada yazmaz: `@pitwall/shared` karar verir, sunucu saklar, saati işletir ve parayı tutar.

## Nasıl çalışır

- **Bir lig bir satırdır.** `leagues.state` ligin tamamıdır (JSON). Her istek satırı kilitler, `advance` ile saati şimdiye getirir, hamleyi `act` ile yapar, sonucu yazar (`src/league/store.ts`).
- **Saat kimseyi beklemez.** `startClock` zamanı gelen ligleri tarar; sıralama, yarış, pazar ve bot hamleleri kimse bağlı değilken de olur. Kaçan zaman ilk istekte de yakalanır.
- **Canlı yarış önceden hesaplanır.** Yarış başlarken bütün turlar tohumla bellidir. İstemci `/league/live` ile sorar, sunucu yalnız olmuş turları gösterir. Pit ve tempo emri gelince kalan turlar yeniden hesaplanır.
- **Jeton defterlidir.** Bakiye tek başına değişmez; her hareket `wallet_ledger` satırıdır ve `(reason, ref)` tektir. Aynı ödül iki kez yazılamaz.
- **Reklam ödülünü telefon söylemez.** Ödül Google'ın imzalı geri çağrısıyla gelir (`/ads/ssv`). Yerelde `ADS_TRUST_CLIENT=1` bunu atlar.

## Çalıştırmak

```bash
npm install && cp .env.example .env && npm run dev
```

Şema açılışta kendiliğinden kurulur (`src/db/migrations`). Zamanı ileri almak için `npm run jump` (kök README).

## Ortam değişkenleri

| Değişken | Zorunlu | Ne işe yarar |
|---|---|---|
| `DATABASE_URL` | evet | Postgres |
| `SESSION_SECRET` | evet, 32+ karakter | Oturum imzası. Değişirse herkes yeniden girer |
| `EMAIL_HASH_PEPPER` | evet | E-posta özeti. **Asla değiştirme**, hesap bağları kopar |
| `PORT`, `HOST`, `PG_POOL_MAX` | hayır | Varsayılan 8787, tüm arayüzler, 10 |
| `GUESTS_PER_HOUR` | hayır | Bir ağdan saatte açılabilecek misafir hesabı, varsayılan 60 |
| `GOOGLE_CLIENT_IDS`, `APPLE_BUNDLE_IDS`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | hayır | Boşsa o giriş yolu kapalıdır |
| `APPLE_SHARED_SECRET` | satış için | App Store makbuzu |
| `GOOGLE_PLAY_PACKAGE_NAME`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | satış için | Google Play makbuzu |
| `ADS_TRUST_CLIENT` | yalnız yerel | `1` ise reklam ödülü telefonun sözüyle verilir. Yayında koyma |

## Uçlar

| Yol | Ne yapar |
|---|---|
| `GET /health` | Ayakta mı |
| `GET /onboarding/bootstrap` | Takma ad ve bölge önerisi |
| `POST /auth/guest`, `/auth/social`, `/auth/password/register`, `/auth/password/login` | Giriş |
| `GET /me`, `PATCH /me`, `POST /me/avatar` | Hesap, karakter |
| `POST /me/link`, `POST /me/delete` | Misafir hesabını e-posta ve şifreye bağlamak; hesabı geri dönüşsüz silmek |
| `GET /crowd` | Girişsiz: şu an kaç patron var |
| `GET /home`, `GET /career` | Takımların, jeton, reklam hakkı; kariyer ve kupa dolabı |
| `POST /league/quick`, `/create`, `/join`, `/leave`; `GET /league/open`, `/peek`, `/ticket` | Lig bulmak, kurmak, girmek, çıkmak |
| `GET /league`, `POST /league/act`, `POST /league/skip`, `GET /league/live` | Oyun: durum, hamle, jetonla kısaltma, canlı yarış (kimin izlediği de gelir) |
| `POST /wallet/slot`, `/wallet/purchase` | Takım yuvası, satın alma |
| `POST /ads/start`, `/ads/claim`, `GET /ads/ssv` | Reklam ödülü |

## Kimlik ve gizlilik

### Gizlilik sözleşmesi (KVKK/GDPR)

- **Hesap açma sınırı adres tutmaz.** `src/http/limit.ts` adresin anahtarlı
  özetini yalnız bellekte sayar; süreç kapanınca anahtar da özet de gider.
- **İstemci IP'si asla saklanmaz.** `clientIpOf()` ile okunur, `regionForIp()`
  ile bir bölge kovasına (`EU`/`NA`/`LATAM`/…) çevrilir ve atılır — hiçbir
  tabloya, log satırına veya yanıta yazılmaz.
- **Ham e-posta ve şifre asla saklanmaz.** Yalnızca `email_hash`
  (`EMAIL_HASH_PEPPER` ile HMAC-SHA256) ve `password_hash` (scrypt) saklanır.
- Bu sözleşme yorumla değil, **`test/privacy.test.ts` ile kaynak ağacı
  üzerinde denetlenir**: log satırlarında IP/parola/e-posta geçip geçmediği,
  şemada ham adres/e-posta kolonu olup olmadığı, `clientIpOf` sonucunun
  yalnızca `regionForIp`'e gidip gitmediği ve `publicProfile()` çıktısında
  e-posta anahtarı/değeri olup olmadığı taranır. Bu test kırılırsa gizlilik
  sözleşmesi bozulmuş demektir — CI'da asla gevşetilmemeli.

### Operasyonel notlar

Bunlar inceleme sırasında bulundu ve kaybolmamalı:

1. **`EMAIL_HASH_PEPPER` asla döndürülmemeli.** Döndürmek sağlayıcılar arası
   her hesap bağlantısını öksüz bırakır. Pepper değişikliği veya veri
   aktarımından sonra `email_hash`'in farklı `user_id`'ler arasında benzersiz
   olduğu doğrulanmalı — iki kullanıcı aynı hash'i paylaşırsa
   `findUserByEmailHash` rastgele (ama deterministik) birini döner.
2. **Şifre maliyeti tavanı `MAX_N` değil `MAXMEM` ile sınırlı.**
   `maxmem = 64MB`, `r = 8` iken kullanılabilir en yüksek `N`, 32768 — mevcut
   16384'ün tam bir katlaması üstü. `N`'i bunun ötesine çıkarmak `MAXMEM`'i de
   orantılı artırmayı gerektirir, yoksa `hashPassword` kayıtta hata fırlatır.
3. **`create index concurrently` migration içinde kullanılamaz.** Her
   migration bir transaction içinde çalışır, PostgreSQL bu ifadeyi
   transaction içinde yasaklar.
4. **Askıda kalan bir HTTP handler soketi süresiz açık tutar.** Router'da
   handler zaman aşımı yok.
5. **IP→bölge `/16` çözünürlüğünde.** İyi bilinen bir adres kendi ülkesinden
   farklı bir bölgeye düşebilir — `1.1.1.1`, `OCE` değil `SEA` döner, çünkü o
   `/16` bloğu sayıca TH'ye ait adreslerce domine edilir. Bu bir hata değil,
   tasarımın beklenen sonucu.
6. **Üretilen IP tablosu zamanla eskir.** Tahsisler değiştikçe
   `npm run gen:ip-region`'ı arada bir yeniden çalıştırıp güncel ikiliyi
   commit'leyin.

## Sınamak

```bash
DATABASE_URL=postgres://pitwall:pitwall@localhost:5432/pitwall_test npm test
```

`game.test.ts` gerçek HTTP ile baştan sona oynar: misafir girer, lig kurar, arkadaşını çağırır, iş koyar, yarışır, sezon biter, jeton yazılır. `multiplayer.test.ts` on bir gerçek hesabı aynı lige koyar ve iki sezon oynatır: düello, teklif, takas, oylama, casus, itiraz, aynı anda gelen hamleler, terk eden ve dönen oyuncu.

## Yayına almak

[docs/infrastructure.md](../docs/infrastructure.md)

### Üretici script'ler — asla elle düzenlenmez

- `npm run gen:countries` → `src/identity/countries.ts` (endonym ülke listesi,
  CLDR verisinden üretilir)
- `npm run gen:ip-region` → `src/identity/ip-region-v4.bin` (RIR tahsis
  dosyalarından üretilen /16 IP→bölge tablosu)

Her iki dosya da **ÜRETİLMİŞTİR** — elle düzenlemeyin, ilgili script'i
çalıştırıp çıktıyı commit'leyin.
