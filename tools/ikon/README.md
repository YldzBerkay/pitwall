# Uygulama ikonu

Oyunun kendisinden çizilir: kulaklıklı patron, takımın arabası, beş start ışığı.

```bash
node tools/ikon/ikon.mjs                              # mobile/assets içindeki altı dosya
node tools/ikon/ikon.mjs --out /tmp/ikon              # önce bakmak için
node tools/ikon/ikon.mjs --team kitsune --boss m3     # başka takım, başka patron
```

iPhone projesi ikonun kendi kopyasını tutar. Yeni çizimden sonra `npx expo prebuild -p ios` onu yeniler; `eas build` bunu kendisi yapar.

Neden böyle: rakiplerin ikonlarında yalnız araba var. Patron "yönet", ışıklar "yarış" diyor. Yalnız kulaklıklı portre denendi, küçükken çağrı merkezi oyunu sanıldı.
