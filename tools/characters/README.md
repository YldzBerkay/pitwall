# Pit Wall karakterleri

Berkay'ın kendi 3D karakter sistemi, yarış takımı giydirilmiş hâliyle. Oyun bu klasörü çalıştırmaz; hazır resimler `mobile/assets/cast` içindedir. Resimlerde takım rengi yoktur, rengi uygulama verir: on bir takım için tek dosya yeter.

![Kadro](proof/2_kadro.jpg)

## Resimler (`mobile/assets/cast`)

| Ad | Ne | Ölçü |
|---|---|---|
| `d01`…`d44`, `s01`…`s20`, `p1` `p2`, `e1`, `m1`…`m5` | yarım boy portre, dört katman | 384 × 448 |
| `d01_full`…`d44_full` | podyumda sevinen sürücü, tam boy, dört katman | 256 × 512 |
| `engineer_1` `_2` `_3` | Selin tam boy: anlatıyor, "aferin", endişeli, dört katman | 360 × 720 |
| `m1_full`…`m5_full` | oyuncunun karakteri, arabanın solunda, hafifçe sağa bakar, dört katman | 360 × 720 |
| `desk_neutral` `desk_excited` `desk_serious` | Defne ile Kerem masada, tek resim, renk verilmez | 1000 × 560 |
| `cast.json` | portrelerin listesi: `id`, `role`, `sex`, `body`, `head` (başın kutusu: x, y, en, boy; 384 × 448 resimde piksel), `traits`; sunucularda `wear` (ceket ve kazak rengi) | |

### Dört katman ve sıra

Alttan üste, hepsi aynı kutuda:

1. `<ad>_a.webp`: birinci renk olan yerler. `tintColor: primary`
2. `<ad>_b.webp`: ikinci renk olan yerler. `tintColor: secondary`
3. `<ad>_s.webp`: kumaşın ışığı ve gölgesi (gri, saydam). Olduğu gibi
4. `<ad>.webp`: geri kalan her şey (ten, saç, kemer, armalar, beyaz biyeler). Olduğu gibi

Üçüncü takım rengi (accent) resimlerde yoktur; biyeler beyazdır. Sunucuların takımı yok: `cast.json` içindeki `wear` renkleri verilir.

`_s` nasıl bulunur: karakter on bir takımın renginde 3D çizilir; her nokta için düz rengi 3D'dekine çeviren en iyi doğru hesaplanır (`web/katman.js`). Bu yüzden katmanlı resim 3D'nin neredeyse aynısıdır: `proof/3_katman_3d.jpg` (solda 3D, sağda CSS ile üst üste konmuş katmanlar).

## Yeniden çizmek

```bash
cd tools/characters && npm install          # yalnız three.js
node cast.mjs                               # 72 portre
node cast.mjs d07 s                         # yalnız d07 ve bütün ekip
node cast.mjs --sheet /tmp/kadro.jpg        # bir de hepsi tek sayfada
node sahneler.mjs engineer manager podium desk
node karsilastir.mjs /tmp/k.jpg d01 kestrel,solaris   # 3D ile katmanlar yan yana
```

Google Chrome ve `cwebp` gerekir. Dosyalar başka yerde yazılıp tek adımda yerine konur; uygulama yarım dosya görmez. Sonra uygulamada: `cd mobile && node scripts/assets.mjs`.

## Yeni kişi eklemek

`insanlar.mjs` içinde bir satır (alanlar dosyanın başında yazılı), sonra `node cast.mjs <id>`. Ad ve ülke `shared/src/people.ts` içindedir; ikisi birbirini tutmalı. Duruşlar `pozlar.mjs`, masadaki duruşlar `masa.mjs`.

## Ne nerede

| Dosya | Ne |
|---|---|
| `web/player.js` | kaynaktaki oynatıcının kopyası; eklenenler: takım rengi (`takim.js`), sakal ve kazınmış saç, mikrofonlu telsiz kulaklık, küçük baş |
| `web/beden.js` | vücut tipleri. Karakterler büyük görünsün diye baş küçültüldü (`head`) |
| `web/boya.js` | saç renkleri (kumral, gri, kır… eklendi), sakal çeşitleri |
| `web/masa.js`, `web/props.js` | yayın masası, tablet |
| `scripts/giysi.py`, `kumas.py`, `hava.py`, `kalip.py` | tulum ve sunucu ceketi: kalıp, kumaşın kıvrılması, parçalar, boya |
| `scripts/takim.py` | iki eski ceketi ve şapkayı takım giysisine çevirir; film makarası ve kulaklıktaki yıldız silinir |
| `scripts/yetiskin.py` | yüzleri büyütür (küçük göz, uzun çene), sakalın yeri, gözlükler |
| `parca/` | hazır parçalar (27 MB) |

### Giysiyi değiştirmek

`CUTS` (bolluk, kemer, yaka) ya da `paint_tulum` (renk bölgeleri, armalar) değişir, sonra:

```bash
./giysi.sh tulum erkek        # baştan sona, yaklaşık bir dakika (Blender 5 ve python3: numpy scipy pillow)
./giysi.sh tulum erkek giy    # yalnız boya, birkaç saniye
```

Kumaş gerçekten kıvrılır: bedenden uzun kesilir, tenin içine giremez, fazlası kıvrım olur (`kumas.py`). Renk bölgeleri resme değil bedendeki yere göre yazılır; çizgi dikişten kesintisiz geçer.

`takim.py` ve `yetiskin.py` kaynak sistemin `RIG/parca` klasörünü ister: `python3 scripts/takim.py <film-track/character-system/RIG/parca>`. Oraya hiçbir şey yazılmaz.

## Yapılmayanlar ve bilinen eksikler

- **Canlı karakter (`mobile/assets/stage/char/player.html`) yok.** Oynatıcı ve bütün parçalar hazır; paketlenmedi, mesajları yazılmadı.
- Ekip sahnesi (iki tamirci), podyum kupası ve yarıya indirilmiş tulum yok.
- Kollar yukarıdayken `varsity` montun koltuk altı yakından tırtıklı; o yüzden o montla kol açık duruş kullanılmadı.
- `ceket`te omuz çizgisi kol ağzında küçük bir basamak yapar.
- Ağız kapalı modellendiği için dişli gülüş yok.

Kaynak ve haklar: `film-track/character-system/PROVENANCE.md` (baş, saç ve iki ceket Meshy ile başladı; tulum, sunucu ceketi, bot, sakal, mikrofon, masa ve tablet burada kuralla yapıldı). three.js ve fflate: MIT.
