# Tabela: tasarım ve oyuncu denemesi araçları

Tuval: https://claude.ai/artifact/FqgqA1eA62KSdgMtebJdZJ, sayfa "Revize". Tarif: `docs/v2/tasarim-brief-3.md`, bulgular: `docs/v2/oyuncu-denemesi.md`.

- `esya.js`: tabela, plaka, lolipop, levha, kanca, kepenk. Karakter stüdyosunun sahnesine konur, ışık aynıdır.
- `ciz.mjs`, `ciz3.mjs`, `kisi.mjs`, `marka.mjs`: Selin, ekip korosu, sürücüler ve eşyaların resimleri (`isX.json` iş listeleri).
- `sahne.mjs`, `parca.mjs`: garaj ve parçalar, `tools/car/web` sahnesinden.
- `topla*.py`, `yap.py`, `dizin.py`: resimleri kırpar, ekranları ve tuval düzenini üretir.
- `bak.mjs`, `olc.mjs`, `kontrast.mjs`: ekran resmi, dokunma alanı ve yazı ölçümü.
- `ekranlar/`: ekranların kaynağı.
- `dunya.mjs`, `tel.mjs`: her oyuncuya ayrı veritabanı, ayrı sunucu, ayrı telefon açar; komutlar `tel.mjs` ile verilir.

Yollar geçici çalışma klasörünü gösterir; yeniden kullanırken dosyaların başındaki klasörü değiştirin.
