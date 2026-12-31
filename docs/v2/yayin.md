# Yayın: sunucu ve TestFlight

31 Aralık 2026.

## Sunucu

- Adres: `https://pitwall-oyun.up.railway.app`, sağlık: `/health`.
- Railway projesi `pit-wall`: `server` ve `Postgres`, ikisi de Avrupa'da (Amsterdam).
- GitHub'daki `main`'e giden her değişiklik kendiliğinden yayına çıkar, ama yalnız `server/` ya da `shared/` değiştiyse. `shared/` oyunun kurallarıdır: kural değişikliği o an oynanan ligleri de etkiler.
- Veritabanı internete kapalıdır. Bakmak için: `railway connect Postgres --tunnel-only`.
- Veritabanı bakıma girerse sunucu üç dakikaya kadar bekler ve kendisi devam eder.

| Değişken | Ne işe yarar |
|---|---|
| `DATABASE_URL` | Railway'in kendi veritabanı |
| `SESSION_SECRET`, `EMAIL_HASH_PEPPER` | Rastgele üretildi. **`EMAIL_HASH_PEPPER` hiç değişmemeli:** değişirse e-postayla açılan hesaplara girilemez |
| `ADS_TRUST_CLIENT=1` | Yalnız test için: ödül, Google'ın bildirimi beklenmeden verilir. Mağazaya çıkmadan silinir, `/health` bunu uyarı olarak gösterir |
| `APPLE_BUNDLE_IDS` | Apple ile giriş için |

Mağazadan önce: veritabanı yedeği açılmalı, [reklam listesi](reklam.md) tamamlanmalı.

## TestFlight

Derleme profili hazır: `mobile/eas.json`, adı `test`. Kalanlar Apple hesabını istiyor:

1. [App Store Connect](https://appstoreconnect.apple.com) içinde yeni uygulama: ad "RPM: Online Race Manager" (24 harf; alınmışsa "RPM: Race Team Manager"), paket kimliği `com.yberkayarda.pit-wall`, dil Türkçe.
2. `mobile` klasöründe `eas init`, sonra `eas build --platform ios --profile test --auto-submit`. Apple girişini sorar, imzayı kendisi kurar.
3. TestFlight'ta arkadaşlar: aynı ekipten olanlar hemen, dışarıdan gelenler ilk sürümün kısa Apple incelemesinden sonra.

Jeton paketleri App Store Connect'te açılana kadar satın alma çalışmaz; reklamlar Google'ın test reklamıdır.
