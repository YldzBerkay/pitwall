# Sürücü tarzları ve gerçekçilik

31 Aralık 2026. İstek: "Leclerc pole alıyor ama yarış galibiyeti alamıyor, Hamilton'ın yarış temposu çok daha iyi gibi durumlar sürücü karakterine eklensin."

## Gerçekte fark var mı

2022-2025 yarış sonuçları, takım arkadaşını geçme oranı (ikisi de bitirdiğinde). Veri: [Jolpica F1](https://api.jolpi.ca/ergast/f1/2025/results.json).

| Sürücü | Sıralamada | Yarışta | Pole | Pole'den kazandığı |
|---|---|---|---|---|
| Leclerc | %66 | %67 | 18 | 3 |
| Verstappen | %86 | %94 | 35 | 28 |
| Hamilton | %32 | %39 | 1 | 0 |
| Albon | %71 | %85 | 0 | 0 |
| Russell | %69 | %61 | 8 | 4 |
| Gasly | %61 | %51 | 0 | 0 |

Pole, birinci sıradan başlanan yarıştır. Leclerc'in pole'leri çoğunlukla daha hızlı bir Red Bull'a karşı alındı; farkın bir kısmı arabadandır.

## Oyunda nasıl

- Eskiden tek bir "Hız" vardı, sıralamada da yarışta da aynı sayılırdı.
- Şimdi her sürücünün tek tur eğilimi var (-7 ile +7). Sıralama hızı = Hız + eğilim. Yarış hızı = Hız - eğilimin yarısı.
- Eğilim sürücünün adından gelir: aynı sürücü her ligde ve her sezonda aynı kişidir. Kaydedilen bir şey yok, oynanan ligler de bunu hemen kazanır.
- Toplam güç ve fiyat değişmez. Tarz bir üstünlük değil, bir seçimdir.
- Tarz adı en belirgin özellikten çıkar: sıralama, yarış, lastik, geçiş, yağmur, kalkış ustası, hatasız, riskli, dengeli. Sürücülerin beşte biri dengeli.
- Yarışın lideri temiz havada tur başına yaklaşık 0,1 saniye kazanır.
- Kural `shared/src/style.ts` içinde, test `shared/test/style.test.ts`.

Nerede görünür: Kadro (iki sürücü yan yana), sürücü sayfası, pazar, rakip takım sayfası, Yarış sayfası (geçmenin zor olduğu pistte sıralama hızı, kolay olduğunda yarış hızı en yüksek sürücün), haberler, yarış sonundaki "Neden böyle bitti".

## Ölçüm

40 sezon, 720 yarış, takımları botlar yönetti.

| Pole'ü alan | Yarışı kazanma |
|---|---|
| Sıralama ustası | %33 |
| Diğerleri | %45 |
| Yarış ustası | %49 (yalnız 39 yarış, 8 puan oynayabilir) |
| Hepsi | %40 |

| Takım arkadaşına karşı | Sıralamada | Yarışta |
|---|---|---|
| Tek turda belirgin hızlı | %62 | %44 |
| Yarışta belirgin hızlı | %35 | %57 |

## Bilerek gerçekten farklı olanlar

İyi yöneten kazanmalı. Bu iki şey istek üzerine böyle:

- **Son takım yükselebilir.** Her gün ilgilenen biriyle 11. takım kısa sezonda ortalama 5,3. oluyor (24 lig, en iyi 2.).
- **Farklar sezon içinde kapanır, kimse alıp yürümez.** 12 lig, 18 yarış, her gün ilgilenen oyuncu: 4. takım ortalama 2,3. bitiriyor ve 12 ligin 6'sında şampiyon; 5. takım ortalama 3,3. ve 12 ligin 2'sinde şampiyon. Günde bir giren aynı 5. takımla ortalama 6. oluyor.

Gerçekle öteki farklar (2023-2025): pole'den kazanma gerçekte %46-67, sezonda kazanan sürücü 3-7 (oyunda 8), takım arkadaşları arası fark %0,5-0,6 (oyunda %0,3). Geçiş sayısı, pit sayısı, yarış dışı kalanlar ve güvenlik aracı oranı gerçeğe yakın.
