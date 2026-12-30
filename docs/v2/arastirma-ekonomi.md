# Ekonomi: başlangıç parası, gelir, fiyat

30 Aralık 2026. Araştırmayı ve ilk ölçümü bir Sonnet ajanı yaptı; kararlar ve ikinci sezon ölçümü sonradan eklendi.

## Gerçek F1'de para

| Konu | Bulgu | Kaynak |
|---|---|---|
| Ödül parası | 1. takım yaklaşık 133 M$, 10. takım yaklaşık 58 M$ (2,3 kat, dergi tahmini) | [The Race](https://www.the-race.com/formula-1/f1-2025-prize-money-split-revealed-mclaren-only-fourth/) |
| Zayıfa yardım | Aerodinamik test hakkı: lider %70, sonuncu %115 | [F1](https://www.formula1.com/en/latest/article/the-beginners-guide-to-the-f1-constructors-championship.66nTfWSqrUYv3bnbosPkHV) |
| En hızlı ile en yavaş araba | 2021 %3,21, 2023 %1,46, 2025 %1,38 | [Motor Sport](https://www.motorsportmagazine.com/articles/single-seaters/f1/mph-2025-f1-grid-was-the-closest-in-years-but-why/) |
| Araba mı sürücü mü | Sonuç farkının yaklaşık %88'i takım ve arabadan (2014-2021) | [van Kesteren](https://arxiv.org/abs/2203.08489), [Bell](https://eprints.whiterose.ac.uk/id/eprint/96995/) |

Bulunamayan: OSM, F1 Clash, iGP Manager ve F1 Manager 2024'ün başlangıç parası ile maç geliri. Bu yüzden sayılar başka oyunlardan alınmadı, kendi ölçümümüze dayanıyor.

Bizde sezon başında en hızlı ile en yavaş araba arasında tur başına %1,39 fark var; gerçek 2025 ile neredeyse aynı.

## Sorun neydi

- Güçlü takım hem hızlı arabayla hem daha çok parayla başlıyordu. Net geliri de zayıf takımın 2,1 katıydı.
- Başlangıç parası 4 ile 8 yarışlık gelire denkti; para değil, mekanik süresi sınırlıyordu.
- Günde bir giren oyuncunun mekanikleri saatlerce boş duruyordu. Jaguaré'de sezonu 10,8. bitiriyordu.

## Ne değişti

| Ayar | Önce | Şimdi | Dosya |
|---|---|---|---|
| Başlangıç parası (Kestrel'den Jaguaré'ye) | 46, 45, 44, 41, 39, 37, 38, 35, 34, 34, 33 | 27, 27, 28, 28, 28, 29, 33, 30, 31, 32, 33 | `teams.ts` |
| Sponsorun güçlü takımı kayırması | `1.24 - sıra * 0.042` | `1.12 - sıra * 0.022` | `sponsors.ts` |
| Sonraki sezonların parası | `32 + (11 - beklenen) * 0.9` | `42 - beklenen * 0.8` | `economy.ts` |
| Parça işinin fiyatı | `0.30 + 0.066 * seviye` | `0.31 + 0.072 * seviye` | `economy.ts` |
| Patronun hedefi | 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8 | 1, 2, 3, 4, 4, 5, 6, 7, 7, 8, 9 | `economy.ts` |
| İş sırası | Atölye 2. seviyede ikiye çıkıyordu | Baştan mekanik sayısı kadar | `economy.ts` |
| Boş mekanik | Beklerdi | Oyuncu 10 saat girmezse kendine normal bir iş seçer; en az 3 M kasada kalır. "Sen yokken" özetinde yazar | `bot.ts` |
| Yeni sezonda araba | `2.2 + (11 - beklenen) * 0.27` | `2 + (11 - beklenen) * 0.36` | `league.ts` |

## Ölçüm

İki sezon, takım ve alışkanlık başına 8 lig, 18 yarış. Bu sayıda ligde ortalama 0,7 sıra kadar oynayabilir.

| Oyuncu | 1. sezon önce | 1. sezon şimdi | 2. sezon önce | 2. sezon şimdi |
|---|---|---|---|---|
| Kestrel, normal | 1,5 | 1,4 | 1,4 | 2,6 |
| Montclair, normal | 2,6 | 3,0 | 3,6 | 3,9 |
| Jaguaré, hırslı | 7,3 | 6,6 | 3,5 | 4,8 |
| Jaguaré, günde bir | 10,8 (40 sezon) | 9,8 | ölçülmedi | 10,3 |

Jaguaré hırslı 40 sezonda: ilk üç yarışta en iyi araba 12,0'dan 10,7'ye, son beş yarışta 8,6 (değişmedi), sezon sonu 6,1'den 5,8'e geldi.

İlk denemede sonraki sezonun parası `31 + beklenen * 0.1` idi. Şampiyon oyuncuyu ikinci sezonda 4,1. sıraya düşürdüğü için bırakıldı.

## Bilerek yapılmayanlar

- Botların hepsini güçlendirmek: denendi, günde bir giren oyuncu daha da geriye düştü.
- Günde bir giren oyuncuyu fiyatla kurtarmak: olmuyor. Boş mekaniğin iş seçmesi bunun için eklendi, sıra farkı yine de duruyor. Oynayan kazansın diye böyle bırakıldı.
- 10 ve 24 yarışlık sezonların ekonomisi ayrıca ölçülmedi.
