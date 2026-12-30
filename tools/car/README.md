# Pit Wall: 3B araba ve sahne

Araba, garaj ve yarış girişi tek bir sayfadadır: `mobile/assets/stage/stage.html`. Uygulama onu WebView içinde açar ve mesajla yönetir. Sayfa internete çıkmaz; model, yazı, ışık, hepsi içindedir.

## Ne nerede

| Yol | İçerik |
|---|---|
| `build_car.py`, `lib/` | Arabayı sıfırdan üreten Blender betiği. Ölçüler `lib/dims.py`, gövde `core.py`, kanatlar `wings.py`, taban, yan kutu, güç ünitesi ve süspansiyon `body.py`, reklam alanları `decals.py`, gölge `bake.py` |
| `build_garage.py` | Garaj eşyaları, 5 seviye |
| `web/src/` | Sayfanın kodu (three.js) |
| `web/build.mjs` | Modeli sıkıştırır, tek dosyalık sayfayı yazar |
| `web/stills.mjs` | Liste ve kartlar için durgun resimler |
| `web/check.mjs` | Sayfayı gerçek tarayıcıda baştan sona dener |
| `out/` | Ara dosyalar, git'e girmez |

## Yeniden üretmek

```bash
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup -P tools/car/build_car.py -- --samples 128     # ~30 sn
$B -b --factory-startup -P tools/car/build_garage.py -- --samples 64   # ~15 sn
cd tools/car/web && npm install
node build.mjs      # stage.html + car.glb
node check.mjs      # hepsi "tamam" demeli
node stills.mjs     # cars/, parts/, garage_*.webp   (tek tür: node stills.mjs cars)
```

Yalnız sayfa kodu değiştiyse `node build.mjs` yeter. Biçim denerken `build_car.py`'ye `--no-ao` verin, 2 saniyede biter. `STAGE_OUT=/baska/klasor node build.mjs` canlı dosyaya dokunmadan dener.

## Mesajlar

Hepsi JSON metnidir. Uygulama `window.postMessage` ile yollar; sayfa `window.ReactNativeWebView.postMessage` ve `window.parent.postMessage` ile cevap verir. Önce `ready` beklenir, erken gelen mesaj da kaybolmaz.

### Uygulama → sayfa

| Mesaj | Ne yapar |
|---|---|
| `{type:'scene', scene:'garage', garageLevel:1..5, wall:'6'}` | Boyalı duvar, koyu zemin, duvarda dev numara. `wall` yalnız rakamdır, boşsa numara yoktur |
| `{type:'scene', scene:'studio'}` | Araba tek başına. Parmakla döner, iki parmakla yaklaşır |
| `{type:'scene', scene:'track', time:'day'\|'night', wet:true\|false, boards:[{text,bg,fg}]}` | Akan yol. `boards` pist kenarı panolarıdır, verilmezse kurgu adlar yazılır |
| `... insets:{top,bottom}` | (her `scene` ile) Uygulamanin üstten ve alttan kapladığı pay, 0..1. Araba arada kalır. Stüdyoda verilmezse üst 130, alt 74 piksel sayılır |
| `... transparent:true` | (stüdyo) Duvar ve zemin çizilmez, yalnız gölge kalır |
| `{type:'car', colors:{primary,secondary,accent}, pattern, number, parts:{frontWing:1..5, floor, sidepod, rearWing, suspension, powerUnit}, tyre, sponsors:{bolge:{text,bg,fg,mark}\|null}, helmet:{base,accent}}` | Arabayı giydirir. Eksik alan eski hâlinde kalır |
| `{type:'people', left:{layers:[{src,tint}], h, flip}\|null, right:{...}\|null}` | İnsan resimlerini duvarla araba arasına koyar; araba önlerinden geçer. `layers` verilen sırayla üst üste biner, hepsi aynı piksel boyunda olmalı. `tint` verilen katman maske sayılır ve o renkle dolar. Tek resim için `layers` yerine `src` yeter. Saydam kenarlar kırpılır, ayaklar zemine basar ve gölge düşer. `h` kırpılmış boyun sahne yüksekliğindeki payıdır, varsayılan 0,54. `flip:true` aynalar. `null` o yanı boşaltır, yazılmayan yan eski hâlinde kalır |
| `{type:'focus', part\|null}` | Stüdyoda parçaya yaklaşır. Başka sahnedeyken akılda tutulur |
| `{type:'fit', part, phase}` | Stüdyoda eski parça kalkar, yenisi oturur, ışık geçer. Garajda doğrudan takılır |
| `{type:'aero', mode:'corner'\|'straight'}` | Aktif kanatlar kapanır, açılır |
| `{type:'explode', on:true\|false}` | Parçalar ayrılır, toplanır (stüdyo) |
| `{type:'pause'}`, `{type:'play'}` | Duraklat, sürdür. Duraklatılmışken gelen değişiklik tek kare olarak çizilir |
| `{type:'snapshot', id, width, height, transparent, mime, camera, only, shadow, clip}` | Resim alır. `camera`: `{pos,target,fov}` ya da `{az,el,fov}`; `only`: tek parça |

`pattern`: `sweep, split, stripe, block, fade, chevron, wave, dazzle`. `tyre`: `soft, medium, hard, inter, wet`.

Reklam bölgeleri: `noseTop, frontWingFlap, sidepodL, sidepodR, engineCoverL, engineCoverR, rearWingMain, rearWingEndplateL, rearWingEndplateR, halo, mirrors`. `sidepod` yazmak iki yanı birden boyar. `bg` boşsa logo doğrudan boyaya basılır ve okunmayan mürekkep siyaha ya da beyaza döner. `mark`, 0..100 kutusunda bir SVG yoludur.

### Sayfa → uygulama

| Mesaj | Ne zaman |
|---|---|
| `{type:'ready', patterns, parts, ms}` | Model yüklendi, gölgelendiriciler derlendi, ilk kare hazır |
| `{type:'anchors', scene, left:{x,y,h}, right:{x,y,h}, car:{x,y,w,h}, horizon, parts:{frontWing:{x,y}, ...}}` | Görüntü durulunca, değiştiyse. Hepsi sayfa eninin ve boyunun payıdır (0..1). `left` ve `right` ayakların yeri, `h` oradaki 1,75 m'lik insanın boyu. Stüdyoda `left`, `right`, `car` gelmez. Ekran dışındaki parçanın payı 0'ın altında ya da 1'in üstünde olabilir |
| `{type:'fitted', part, phase}` | Parça oturdu |
| `{type:'snapshot', id, dataUrl}` | Resim hazır |
| `{type:'tap', scene, x, y}` | Sürükleme olmadan dokunuldu |
| `{type:'error', message}` | Model yüklenemedi |

## Bilinmesi gerekenler

- **Duvar rengi** takımın birincil rengiyle birebir aynıdır; ton eşlemesinden geçmez. Zemin ve numara tonu `web/src/paint.js` içinde parlaklığa göre hesaplanır.
- **Garaj kadrajı** her boyda çözülür: araba eni doldurur, ufuk %66'da durur. Kamera yüksekliği buna göre bulunur (`garage.js`, `_solve`).
- **İnsanlar.** WebView üstüne konan resim arabanın önünde görünür. Tasarımdaki gibi arkada durması için `people` mesajı kullanılır.
- **Pil.** Garaj ve stüdyo durunca çizim durur. Yarış sahnesi süreklidir, gerekmediğinde `pause` yollayın. Cihaz yetişemezse çözünürlük kendiliğinden düşer, durunca netleşir.
- **Livery** resim değil hesaptır; kenarlar her yakınlıkta keskindir. Yeni desen `web/src/materials.js` içindeki `LIVERY` bölümüne eklenir.
- **Düğüm adları:** `core`, `<parça>_<evre>`, `flapFront_<evre>`, `flapRear_<evre>`, `wheel_FL/FR/RL/RR`, `hub_*` (direksiyon), `brake_<evre>_*`, `cover_<evre>_*`.
- Araba en ağır hâliyle 90.000 üçgenin altındadır; `check.mjs` bunu, boyutları ve bütün mesajları ölçer.
- Bütün marka, takım ve desenler kurgudur.
