# Deneme dünyası

Oyunu gerçek veritabanına dokunmadan denemek ve ekranları ölçmek için. Uygulama `localhost:8090` adresinde (web) açık olmalı.

- `node tools/deneme/dunya.mjs yeni` ayrı bir veritabanı (`pitwall_deneme_yeni`), ayrı bir sunucu (8830) ve bir tarayıcı telefonu açar.
- `node tools/deneme/tel.mjs yeni <komut>` o telefonu kullanır: `yol /garaj`, `metin "Boyat"`, `etiket "Takım değiştir"`, `kaydir asagi 600`, `yatay`, `dikey`, `bekle 31` (31 dakika ilerletir), `hata`.
- `BUYUK=1 node tools/deneme/olc.mjs` bütün sayfaları beş ekran boyunda, `BUYUK=1` ile bir de büyütülmüş yazıyla ölçer: kesilen, üst üste binen, kenara ya da kutusuna yapışan yazıları listeler. Yalnız bazı sayfalar: `node tools/deneme/olc.mjs "garaj;lig:Takvim"`. Önce `tel.mjs` ile bir takım imzalanmış olmalı. Üç dakikaya kadar sürer.

İş bitince `dunya.mjs` durdurulur, `pitwall_deneme_*` veritabanları silinir.
