# Pit Wall: 3B araba ve sahne

Açılış, garaj, stüdyo ve yarış tek bir sayfadadır: `mobile/assets/stage/stage.html`. Uygulama onu WebView içinde açar ve mesajla yönetir. Sayfa internete çıkmaz; model, yazı, ışık, hepsi içindedir. Tek istisna canlı insanlardır: dosyalarını uygulamadan ister (aşağıda `need`).

## Ne nerede

| Yol | İçerik |
|---|---|
| `build_car.py`, `lib/` | Arabayı sıfırdan üreten Blender betiği. Ölçüler `lib/dims.py`, gövde `core.py`, kanatlar `wings.py`, taban, yan kutu, güç ünitesi ve süspansiyon `body.py`, reklam alanları `decals.py`, gölge `bake.py` |
| `build_garage.py` | Garaj eşyaları, 5 seviye |
| `web/src/` | Sayfanın kodu (three.js) |
| `web/pack.mjs` | Ham modeli sayfanın kendi biçimine çevirir: bütün evreler tek nokta tamponunda, ayrıca yansıma ve temas gölgesi için sade model |
| `web/build.mjs` | Tek dosyalık sayfayı ve `car.glb`'yi yazar |
| `web/stills.mjs` | Liste ve kartlar için durgun resimler |
| `web/check.mjs` | Sayfayı gerçek tarayıcıda baştan sona dener |
| `web/perf.mjs` | Sürüklerken kare başına maliyeti geçiş geçiş ölçer |
| `out/` | Ara dosyalar, git'e girmez |

## Yeniden üretmek

```bash
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup -P tools/car/build_car.py -- --samples 128     # ~30 sn
$B -b --factory-startup -P tools/car/build_garage.py -- --samples 64   # ~15 sn
cd tools/car/web && npm install
node build.mjs      # stage.html + car.glb
node check.mjs      # hepsi "tamam" demeli
node stills.mjs     # cars/, parts/, garage_*.webp, title_*.webp   (tek tür: node stills.mjs title)
node perf.mjs       # hız ayrıntısı
```

Yalnız sayfa kodu değiştiyse `node build.mjs --page` yeter; `people.js` değişince de aynısı gerekir, sayfanın içine girer. Biçim denerken `build_car.py`'ye `--no-ao` verin, 2 saniyede biter. `STAGE_OUT=/baska/klasor node build.mjs` canlı dosyaya dokunmadan dener.

## Mesajlar

Hepsi JSON metnidir. Uygulama `window.postMessage` ile yollar; sayfa `window.ReactNativeWebView.postMessage` ve `window.parent.postMessage` ile cevap verir. Önce `ready` beklenir, erken gelen mesaj da kaybolmaz.

### Uygulama → sayfa

| Mesaj | Ne yapar |
|---|---|
| `{type:'scene', scene:'garage', garageLevel:1..5, wall:'6'}` | Boyalı duvar, koyu zemin, duvarda dev numara. `wall` yalnız rakamdır, boşsa numara yoktur |
| `{type:'scene', scene:'studio'}` | Araba tek başına. Parmakla döner, iki parmakla yaklaşır |
| `{type:'scene', scene:'track', time:'day'\|'night', wet:true\|false, boards:[{text,bg,fg}]}` | Akan yol. `boards` pist kenarı panolarıdır, verilmezse kurgu adlar yazılır |
| `{type:'scene', scene:'title'}` | Açılış ekranı. Beş kırmızı lamba saniyede bir yanar, sönünce araba çıkar, sıradaki takım çizgisine gelir. Dünya takımın renginden koyulaşır |
| `{type:'scene', scene:'pit'}` | Lobi: gece pit yolu. Parmakla yana kaydırınca kamera yürür, sağdaki garaja dokununca oraya gider |
| `{type:'pit', garages:[{key, sign, kind, primary, secondary, accent, pattern, number, parts, person}], at, calm}` | Garajlar soldan sağa. `kind`: `mine`, `strong` (kupa, parlak ışık, kişi yerinden kıpırdamaz), `mid`, `weak` (kepenk yarı inik, araba tekerleksiz sehpada), `empty`, `locked`. `at`: önünde durulan garaj. `calm:true`: yürümez, geçer. Sayfa durduğu garajı `{type:'pit', at}`, ilk hazır kareyi `{type:'pit', shown:true}` ile bildirir |
| `{type:'title', team, hold, calm}` | `team`: o takımla başlar. `hold:true`: lambalar sönük bekler, insanlar nefes alır. `calm:true`: araba kalkmaz, görüntü eriyerek değişir. Sahne açılmadan da yollanabilir |
| `... insets:{top,bottom,left,right}` | (her `scene` ile) Uygulamanın dört yandan kapladığı pay, 0..1. Araba arada kalır; yatay ekranda sağdaki panel için `right` verin. Stüdyoda verilmezse üst 130, alt 74 piksel sayılır |
| `... transparent:true` | (stüdyo) Duvar ve zemin çizilmez, yalnız gölge kalır |
| `{type:'car', colors:{primary,secondary,accent}, pattern, number, parts:{frontWing:1..5, floor, sidepod, rearWing, suspension, powerUnit}, tyre, sponsors:{bolge:{text,bg,fg,mark}\|null}, helmet:{base,accent}}` | Arabayı giydirir. Eksik alan eski hâlinde kalır |
| `{type:'people', left:{id, clip}\|null, right:{id, clip}\|null, crew:0..3}` | Canlı insanlar, gerçek boyda. `id`: `tools/characters/live` kadrosu (`m1`, `e1`, `s13` ...), `clip` boşsa ayakta durur. `crew`: 1 tekerleğe çömelmiş usta, 2 arkada yürüyen, 3 masada duran. `crewIds` ile kişiler değişir. Açılışta `left` patron, `right` mühendistir; verilmezse `m1` ve `e1` |
| `{type:'part', name, data}` | `need` ile istenen dosya, base64. Her dosya bir kez istenir; 6 saniyede gelmezse bir kez daha |
| `{type:'perf', on:true\|false}` | Hız ölçerini açar |
| `{type:'people', left:{layers:[{src,tint}], h, flip}\|null, right:{...}\|null}` | Eski yol: insan resimlerini duvarla araba arasına koyar; araba önlerinden geçer. `layers` verilen sırayla üst üste biner, hepsi aynı piksel boyunda olmalı. `tint` verilen katman maske sayılır ve o renkle dolar. Tek resim için `layers` yerine `src` yeter. Saydam kenarlar kırpılır, ayaklar zemine basar ve gölge düşer. `h` kırpılmış boyun sahne yüksekliğindeki payıdır, varsayılan 0,54. `flip:true` aynalar. `null` o yanı boşaltır, yazılmayan yan eski hâlinde kalır |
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
| `{type:'team', key}` | Açılışta lambalar söndüğü an: sıradaki takım |
| `{type:'need', names:[...]}` | Bu insan dosyaları gerekli. `mobile/assets/people/<ad>` okunup `part` ile yollanır |
| `{type:'perf', scene, fps, js, calls, tris, q}` | Ölçer açıkken saniyede bir. `js` kare başına milisaniye, `q` gerçek nokta yoğunluğu |
| `{type:'fitted', part, phase}` | Parça oturdu |
| `{type:'snapshot', id, dataUrl}` | Resim hazır |
| `{type:'tap', scene, x, y}` | Sürükleme olmadan dokunuldu. Çift dokunuşun ikincisi gelmez: araba eve döner |
| `{type:'error', message}` | Model yüklenemedi |

## Bilinmesi gerekenler

- **Duvar rengi** takımın birincil rengiyle birebir aynıdır; ton eşlemesinden geçmez. Zemin ve numara tonu `web/src/paint.js` içinde parlaklığa göre hesaplanır.
- **Garaj kadrajı** 1,0 ile 2,3 arası her en boy oranında çözülür: araba eni doldurur, ufuk %66'da durur. Kamera yüksekliği buna göre bulunur (`garage.js`, `_solve`). 4. ve 5. seviyede araba tekerlekli alçak sehpalarda durur.
- **İnsanlar** arabaya göre sabit yerlerde durur (`garage.js`, `PLACE`), arabaya, birbirine ve bazen kameraya bakar (`folk.js`). Ayak gölgeleri kemikten hesaplanır.
- **Ölçüler** 2026 kurallarına göredir: dingil 3360 mm, en 1900, lastik çapı 725, kask eni 262. Gövde taslak eksende çizilir, `lib/dims.py` ve `web/src/dims.js` içindeki `XS` ile uzar. Kamber, burun eğimi ve lastiğin yere basan yüzü `web/src/car.js` ve `materials.js` içindedir.
- **Hız.** Araba üç çizimdir: boya, geri kalan her şey, reklamlar. Hareketli parçalar nokta gölgelendiricisinde kemikle oynar. Gölge ve temas yalnız araba değişince yenilenir. Ayna ve temas için 9.000 üçgenlik sade model kullanılır.
- **Döndürme.** Parmağın yakaladığı nokta parmağın altında kalır, bırakınca zamana bağlı süzülür. Kod: `web/src/orbit.js`.
- **Pil.** Stüdyo durunca çizim durur. Garajda yalnız insanlar kıpırdıyorsa saniyede 30 kare çizilir. Açılış ve yarış süreklidir, gerekmediğinde `pause` yollayın.
- **Çözünürlük** kareler yavaşsa bir basamak iner, o da hareket bitince ya da açılışta araba değişirken. Kareler hızlanmazsa (örneğin düşük güç modu) eski netliğe döner ve bir daha denemez; işe yararsa cihazda üç gün hatırlanır. Üst sınır 2,5 nokta yoğunluğu ve 1,6 milyon pikseldir.
- **Açılış** çalışırken gelen `car` mesajı saklanır, sahneden çıkınca oyuncunun arabası geri gelir. Takım listesi `web/teams.mjs` içindedir; oyundaki renkler değişirse orası da değişmeli.
- **Livery** resim değil hesaptır; kenarlar her yakınlıkta keskindir. Yeni desen `web/src/livery.js` içine eklenir.
- **Düğüm adları:** `core`, `<parça>_<evre>`, `flapFront_<evre>`, `flapRear_<evre>`, `wheel_FL/FR/RL/RR`, `hub_*` (direksiyon), `brake_<evre>_*`, `cover_<evre>_*`.
- Araba en ağır hâliyle 90.000 üçgenin altındadır; `check.mjs` bunu, boyutları ve bütün mesajları ölçer.
- Bütün marka, takım ve desenler kurgudur.
