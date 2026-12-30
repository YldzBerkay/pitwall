# Pit Wall karakterleri

Berkay'ın kendi 3D karakter sistemi, yarış takımı giydirilmiş hâliyle. İki ürünü var: **resimler** (`mobile/assets/cast`) ve **canlı insanlar** (`mobile/assets/people`, aşağıda). Oyun bu klasörü çalıştırmaz, hazır dosyaları kullanır. Resimlerde takım rengi yoktur, rengi uygulama verir: on bir takım için tek dosya yeter.

![Kadro](proof/2_kadro.jpg)

## Resimler (`mobile/assets/cast`)

| Ad | Ne | Ölçü |
|---|---|---|
| `d01`…`d44`, `s01`…`s20`, `p1` `p2`, `e1`, `m1`…`m5` | yarım boy portre, dört katman | 384 × 448 |
| `d01_full`…`d44_full` | podyumda sevinen sürücü, tam boy, dört katman | 256 × 512 |
| `engineer_1` `_2` `_3` | Selin tam boy: anlatıyor, "aferin", endişeli, dört katman | 360 × 720 |
| `m1_full`…`m5_full` | oyuncunun karakteri, arabanın solunda, hafifçe sağa bakar, dört katman | 360 × 720 |
| `desk_neutral` `desk_excited` `desk_serious` | Defne ile Kerem masada, tek resim, renk verilmez | 1000 × 560 |
| `<ad>_blink` | 72 kişinin kapalı göz kapakları, başka her yer boş, renk verilmez. En üste 0,12 saniye konursa göz kırpar | 384 × 448 |
| `e1_talk` `p1_talk` `p2_talk` | açık ağız, başka her yer boş, renk verilmez. En üste konup kaldırılırsa konuşur | 384 × 448 |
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
node kirpma.mjs                             # göz kapakları (portreler değişirse yeniden)
python3 agiz.py                             # açık ağızlar; dudak çizgisi dosyanın başında yazılı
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

## Canlı insanlar

![Canlı insanlar](proof/6_canli.jpg)

72 kişinin hepsi, gerçek ölçüde, hareketli. three.js ile herhangi bir sahneye konur: garaj ve stüdyo (`tools/car/web`) arabanın yanına, `mobile/assets/stage/people.html` podyuma ve yayın masasına koyar.

| | |
|---|---|
| Dosyalar | `mobile/assets/people/*.bin`, liste ve boylar `people.json` içinde. Gövde, giysi, saç ve hareketler paylaşılır; bir kişi yaklaşık 0,5 MB okur |
| Bir kişi | en çok 14 000 üçgen, en çok 4 çizim |
| Boy | 1,63 ile 1,85 m arası, herkesin kendi boyu (`live/kadro.mjs`) |

### Kullanmak (`live/people.js`)

```js
import { CAST, needs, makePerson } from './people.js';            // three dışarıdan gelir (peer)
const kim = CAST.find((p) => p.id === 'e1');
const p = await makePerson(kim, (ad) => Promise<ArrayBuffer>);    // dosyayı sayfa verir, modül hiçbir şey indirmez
sahne.add(p.object);                                              // metre, taban y = 0, +z'ye bakar
p.dress({ primary, secondary, accent });
p.play('idle_a', { loop: true, fade: 0.3 });
p.look(nokta);                                                    // baş ve gözler izler; arada kaçar. null: serbest
p.mood({ smile, brow, tilt });                                    // her hareketin üstüne bir duygu
p.talk(true);                                                     // ağız oynar; null: hareket ne diyorsa
p.update(dt);                                                     // her karede; oynayan bir şey varsa true
p.stats; p.clips; p.stride; p.dispose();
```

`needs(kim)` gereken dosya adlarını verir. `p.stride`: `walk` hareketinin bir turunda gidilen yol, metre (`p.moves.walk.s` saniyede); ayaktan ölçülür, bu hızla yürürse ayak kaymaz.

### Hareketler

| Kim | Hareketler |
|---|---|
| sunucular dışında herkes | `idle_a` `idle_b` `arms_crossed` `walk` `wave` `good` `worry` `talk` |
| takım ceketliler (`ceket`) | ayrıca `idle_tablet` `kneel_work`; kulaklığı olan: `headset` |
| bomber ceketliler (`varsity`) | ayrıca `kneel_work` |
| sürücüler | ayrıca `cheer_1` `cheer_2` `cheer_3` |
| sunucular | `idle_a` `idle_b` `wave` `desk_talk_l` `desk_talk_r` `desk_listen` |

`idle_a` ile `idle_b` kendiliğinden karışır, kulaklığı olanın eli arada kulaklığa gider. Nefes, salınım, göz kırpma, kısa bakışlar, saçın gecikmesi ve ağız hareketin içinde değildir, her karede eklenir; iki kişi hiçbir zaman aynı anda aynı şeyi yapmaz. `kneel_work` tekerleğin ortasını 0,33 m yüksekte, 0,62 m önde bekler.

### `people.html`

Uygulamayla konuşması `stage.html` gibidir (JSON mesaj). Arka plan saydamdır, dik ve yatay ekrana kendini sığdırır, gizlenince durur.

| Uygulamadan | Ne yapar |
|---|---|
| `{type:'scene', scene:'desk', mood}` | sunucular masada. `mood`: `neutral` `excited` `serious`. İsteğe bağlı `colors` (masa), `clothes:{p1:{…},p2:{…}}` |
| `{type:'speaker', who:'p1'\|'p2'\|null}` | o konuşur, öbürü dinler; null: ikisi de susar |
| `{type:'mood', mood}` | masadakilerin duygusu |
| `{type:'scene', scene:'podium', drivers:[{id, colors}×3]}` | birinci, ikinci, üçüncü. `calm:true`: konfeti yok |
| `{type:'confetti'}` | bir daha konfeti |
| `{type:'scene', scene:'person', id, colors, clip, frame}` | tek kişi. `frame`: `bust` `half` `full`. Aynı kişi yeniden yollanırsa yalnız renk ve hareket değişir |
| `{type:'clip', id, clip, loop, fade}` | sahnedeki birine hareket |
| `{type:'part', name, data}` | istenen dosya, base64. `data` yoksa: dosya yok |
| `{type:'pause'}` `{type:'play'}` `{type:'perf', on}` | durdur, sürdür, saniyede bir ölçüm |

Sahne mesajlarında `anchor:'bottom'` (varsayılan: boşluk üstte kalır) ya da `'center'`.

| Sayfadan | Ne zaman |
|---|---|
| `{type:'ready'}` | sayfa mesaj almaya hazır |
| `{type:'need', names}` | bu dosyalar gerekli |
| `{type:'shown', scene, ids}` | sahne ilk kez çizildi: yerine duran resim kalkabilir |
| `{type:'error', message}` | olmadı |

### Yeniden yapmak

```bash
cd tools/characters/live; KEEP=/tmp/yalin
node gerek.mjs $KEEP                                              # kadronun istediği parçaların listesi
python3 yalin.py kes $KEEP                                        # tam parçaları okur
blender -b -P yalin_blender.py -- $KEEP                           # azaltır, yeniden açar (saçlar yaklaşık on dakika)
python3 yalin.py doku $KEEP                                       # renk, kıvrım, kemik, yüz: mobile/assets/people
node pisir.mjs                                                    # hareketler
node derle.mjs                                                    # people.html ve people.json
```

`yalin.py` ve `pisir.mjs` sonuna bir ad parçası alır (`kiyafet_ceket`, `sac_kulaklik`), yalnız onu yapar. `derle.mjs` esbuild ve three'yi `tools/car/web/node_modules` içinden alır.

Bakmak ve ölçmek: `node serve.mjs 4519`, sonra `http://127.0.0.1:4519/live/dene.html?id=e1,m1&clip=idle_tablet` ya da `/live/konak.html?m={"type":"scene","scene":"desk"}`. `live/bak.mjs` ve `live/sayfa.mjs` resim, `live/serit.mjs` hareket şeridi çizer, `live/olc.mjs` hızı, ayak kaymasını ve sıçramaları ölçer.

| Dosya | Ne |
|---|---|
| `live/people.js` `malzeme.js` `esya.js` | kişi, kumaş ve ten, eşyalar (tablet, somun tabancası, mikrofon) |
| `live/hareketler.mjs` | hareketlerin yazılı hâli |
| `live/kadro.mjs` | kim hangi parçayı giyer, boylar |
| `live/sahne.js` | `people.html` içindeki üç sahne |

## Yapılmayanlar ve bilinen eksikler

- Canlı insanların tek ayrıntı düzeyi var (en çok 14 000 üçgen). Yüz ekranı dolduracak kadar yakından bakılırsa saç uçları köşeli görünür; portre için resimler durur.
- Hız bu bilgisayarda ölçüldü, telefonda ölçülmedi (`live/olc.mjs`, işlemci altı kat yavaşlatılarak).
- Podyumda kupa ve şampanya yok; yarıya indirilmiş tulum yok.
- Canlı insanlardaki sırt yazısı ve kol düzeltmesi takım ceketinin resimlerine de yazıldı, ama eski resimler yeniden çizilmedi: önden fark görünmez.
- Kollar yukarıdayken `varsity` montun koltuk altı yakından tırtıklı; o yüzden o montla kol açık duruş kullanılmadı.
- `ceket`te omuz çizgisi kol ağzında küçük bir basamak yapar.
- Portrelerde ağız kapalıdır; açık ağız yalnız üç kişinin `_talk` katmanında ve canlı insanlarda var.

Kaynak ve haklar: `film-track/character-system/PROVENANCE.md` (baş, saç ve iki ceket Meshy ile başladı; tulum, sunucu ceketi, bot, sakal, mikrofon, masa ve tablet burada kuralla yapıldı). three.js ve fflate: MIT.
