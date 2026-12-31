# RPM

Mağaza adı "RPM: Online Race Manager". Klasör, paket kimliği ve `@pitwall/shared` eski çalışma adını (Pit Wall) taşır; oyuncu bunları görmez.

Arkadaşlarınla oynanan yarış takımı menajerliği. Bir takım alırsın, günde üç dört kez birer dakika garaja uğrarsın, her akşam aynı saatte lig arkadaşlarınla beş dakikalık canlı yarış koşulur. Boş takımları botlar yönetir.

Oyunun kuralları ve görünümü: [docs/v2/tasarim.md](docs/v2/tasarim.md). Neyin neden seçildiği ve sırada ne olduğu: [plan haritası](docs/v2/plan.md). Araştırmalar: [OSM ve menajer oyunları](docs/v2/arastirma-osm.md), [2026 F1](docs/v2/arastirma-f1-2026.md), [gelir modeli](docs/v2/arastirma-gelir.md), [geliştirme sistemleri](docs/v2/arastirma-gelistirme.md), [ekranlar](docs/v2/arastirma-ekranlar.md).

## Klasörler

| Klasör | Ne var |
|---|---|
| `shared/` | Oyunun kendisi: kurallar, yarış, botlar, bülten. Saat ve rastgelelik dışarıdan gelir, bu yüzden aynı girdi hep aynı sonucu verir |
| `server/` | Node + Postgres. Ligleri saklar, saati işletir, jetonu ve reklam ödülünü tutar ([server/README.md](server/README.md)) |
| `mobile/` | Expo uygulaması, iOS, Android ve tarayıcı ([mobile/README.md](mobile/README.md)) |
| `tools/car/` | Arabayı ve garajı üreten Blender betikleri ve 3B sahne |
| `tools/characters/` | Portreleri ve canlı 3B karakterleri üreten betikler |
| `docs/v1/` | Eski oyunun belgeleri, yalnız tarih |

## Çalıştırmak

Node 24 ve Docker gerekir.

```bash
docker run -d --name pitwall-db -e POSTGRES_USER=pitwall -e POSTGRES_PASSWORD=pitwall -e POSTGRES_DB=pitwall_v2 -p 5432:5432 postgres:16-alpine
```

```bash
cd shared && npm install && cd ../server && npm install && cp .env.example .env && npm run dev
```

```bash
cd mobile && npm install && npx expo start --port 8090
```

Uygulama açılınca `w` tarayıcıda, `i` iPhone simülatöründe açar (simülatör için önce `npx expo run:ios --port 8090`). Telefon ve bilgisayar aynı ağdaysa sunucuyu kendisi bulur.

### Bir gün beklemeden denemek

`server/` içinde, yalnız yerel veritabanında:

```bash
npm run jump                    # yalnız ligleri ve kodlarını listeler
npm run jump -- yaris ABC123    # o ligi yarış saatine alır
```

`yaris` ligi ışıkların sönmesinden hemen önceye alır. Ötekiler: `siralama`, `seans`, `bitis`, `sezon` ya da dakika sayısı.

## Sınamak

Sınama veritabanı bir kez kurulur:

```bash
docker exec pitwall-db createdb -U pitwall pitwall_test
```

```bash
cd shared && npm run typecheck && npm test
```

```bash
cd server && npm run typecheck && DATABASE_URL=postgres://pitwall:pitwall@localhost:5432/pitwall_test npm test
```

```bash
cd mobile && npm run typecheck && npm run lint
```

Denge değişince `sh shared/sim/all.sh 20` bütün takımları farklı oyuncu alışkanlıklarıyla sezon sezon oynatır ve tabloyu yazar.
