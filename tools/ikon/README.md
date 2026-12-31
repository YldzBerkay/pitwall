# Uygulama ikonu

Oyunun kendi arabası ve karakteriyle çekilir: kulaklıklı patron önde, araba ıslak gece pistinde, arkada beş start ışığı, altta "RPM".

```bash
node tools/ikon/ikon.mjs --draft --out /tmp/ikon      # taslak, yarım dakika
node tools/ikon/ikon.mjs                              # mobile/assets içindeki altı dosya, birkaç dakika
node tools/ikon/ikon.mjs --layers /tmp/katman         # katmanları saklar; yerleşim denerken yeniden çekmez
```

| Dosya | Ne |
|---|---|
| `sahne.py` | Blender sahnesi: pist, ışıklar, araba, kıvılcımlar. `tools/car/out/car_raw.glb` ister (`tools/car/build_car.py` üretir) |
| `ikon.mjs` | patronu karakter stüdyosunda aynı ışıkla çeker, katmanları ve yazıyı birleştirir, altı dosyayı yazar |

Kamera ya da araba değişirse `--layers` klasörünü baştan verin: arka plan ile arabanın dış çizgisi aynı kameradan çıkmalı, yoksa iki araba görünür.

iPhone projesi ikonun kendi kopyasını tutar. Yeni çizimden sonra `npx expo prebuild -p ios` onu yeniler; `eas build` bunu kendisi yapar.

Neden böyle: rakiplerin hepsinde sinema gibi bir sahne ve okunur bir ad var (OSM, MM4, GT Manager, iGP, F1 Clash). İlk ikonumuz düz kırmızı zemindeydi, yanlarında sade kaldı. Patron "yönet", araba ve ışıklar "yarış" diyor. Patron oyunun sahibine benzer: yana taranmış siyah saç, kahverengi göz.
