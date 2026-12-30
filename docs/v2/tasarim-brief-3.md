# Tabela, ikinci tur: bizim karakterlerin dünyasında

Bu metin, `tasarim-brief-2.md` ile seçilen "Tabela" yönünün revizesidir. Uygulamaya geçmeden önce tasarım düzeltilir.

## Oyunun sahibi ne diyor

> "Bu tema güzel ama tam olarak böyle olmasın. Biraz bizim şeylerle uyumlu olsun bu. Karakterlerle."

Daha önce söyledikleri de geçerli: karakterler dümdüz durmasın, daha küçük ve arabayla gerçek ölçüde olsun. Siyah üstüne sarı yok. Giriş boş durmasın. Daha animasyonlu, eğlenceli ekranlar. Yapay zekâ işi gibi durmasın.

## Neyi yanlış yaptık

Karakterleri tabelaya uydurduk. Mürekkep filtresi yüzleri lekeledi, Selin'in gözlerini kapattı, saçları tek leke yaptı. Üstüne çizilen ağızlar başka bir çizerin eli gibi. Arabanın boyası, lastiği, yansıması gitti. Ham çizimleri (`raw/`) filtreli hâllerinin (`up/`) yanına koyunca ham olanlar açıkça daha güzel.

Doğrusu tersi: **karakterler ve araba oldukları gibi kalır, tabela onların dünyasından bir eşya olur.**

## Karakterlerin dünyası nasıl bir yer

Yumuşak, mat, üç boyutlu bir çizgi film. Işık üstten ve biraz soldan, geniş ve yumuşak. Kumaş, saç, kauçuk, boyalı metal ayrı ayrı belli olur. Kenarda siyah çizgi yoktur; biçimi ışık ve gölge ayırır. Renkler takımın rengi ama plastik gibi bağırmaz. Köşeler yuvarlatılmış, her şeyin kalınlığı var. Şimdiki uygulamanın garajı da bu dünyada (`simdi/garaj_dikey.jpg`).

## Kalan (fikir güzel, sahibi de beğendi)

- Oyunun dili pit tabelası: ekip sana tabelayla konuşur, sen sürücüye tabelayla.
- Her sayı raya itilen bir plaka. Plakayı bir el iter, tabela sarsılıp oturur.
- Ana iş lolipop tabela. Basınca döner, araba çıkar.
- Biten iş kancada sallanır, üstünde BİTTİ etiketi.
- Girişte takımlarını kaldıran ekip korosu, lobide garaj kapıları, yarış sonunda sürücülerin tuttuğu sıra levhaları.
- Tabelada şablon harf, birinin ağzından çıkan sözde el yazısı.

## Değişen

1. **Karakter ham çizimiyle durur.** Filtre yok, sonradan çizilmiş ağız yok, dış çizgi yok. İfade gerekiyorsa karakterin kendi yüzünden gelir: `people.mjs` içindeki `face` değerleri ve `tools/characters` pozları. Kahkaha, bağırma, üzülme oradan yeniden çizilir.
   **Gülümseme ölçülüdür.** Yüz sisteminde geniş bir gülümsemenin tamı 0,084'tür; üstü ağzı gözlere kadar çeker ve ürkütür. Sakin 0,036, sevinçli 0,050, en çok 0,064. Kaş en çok 0,010, ağız genişliği en çok 0,03. Kaynağı: film projesindeki `RIG/TASARIM-YUZ.md`. Uygulamadaki sevinç hareketleri ve yayın masasının heyecanlı hâli (0,085-0,100) da bu sınıra indirilir.
2. **Araba ve parçalar da ham çizimiyle durur.** Boya parlar, lastik mat, karbon karbon gibi.
3. **Tabela gerçek bir eşyadır.** Boyalı metal levha, yuvarlatılmış kenar, gözle görülür kalınlık, vida, plakanın oturduğu ray, köşede azıcık aşınma. Aynı ışığı alır: üstü aydınlık, altı gölgede. Yere, duvara, tutan kişinin üstüne yumuşak gölgesi düşer. 5 piksellik siyah çerçeve ve düz siyah gölge kalkar. En sağlam yol, tabelayı, plakayı, lolipopu, kancayı, garaj kapısını, sehpayı karakterlerle aynı ışıkta üç boyutlu çizip saydam resim almak (Blender ya da `tools/car/web` altındaki three.js hazır); yazılar canlı metin olarak üstüne gelir. CSS geçişi ancak o resmin yanında sırıtmıyorsa yeter.
4. **Eller gerçekten tutar.** Sopa parmakların arkasından, avucun önünden geçer. Yumruğun yanında duran bir çubuk olmaz.
5. **Ölçü doğru.** Yan yana duran insan ile araba gerçek ölçüsündedir. Biri büyük görünecekse kameraya yakın durduğu bellidir: beldan kesilir, önde durur, arkası hafif küçülür. Baş, tekerlek kadar büyük olmaz.
6. **Duvar takımın mat rengi**, zemin onun koyusu, yerde beyaz yol boyası. Düz neon dolgu yok. Albion'da duvar koyu yeşil, fosfor yalnız vurgudur: plaka, lolipop, yelek. On bir takımın hepsinde duvar takımın ana rengidir.
7. **Fazlalık atılır.** Noktalı zemin, çizik dokusu, konfeti gibi yalnız süs olan ne varsa çıkar. Kalan her nesnenin bir işi olsun.

## İlk turda kapanmayan kullanım açıkları

- Garajda şunlara yol olsun: jeton, ayarlar, günün kararı, kaza onarımı, bugünün işleri, bülten. Ekranı doldurmadan: aşağı kaydırınca gelen ikinci kat kabul.
- Çalışan iş, boş tezgâh ve kasa dokunulur.
- Yarışta telsiz sözü sıralamanın üstünü kapatmaz.
- "Pite gel" yanlışlıkla basılacak yerde durmaz ve lastik seçtirir: basınca üç lastik açılır, lastiğe basmak onaydır. İki dokunuş.
- Lolipopta söz kısa, fiyat ve süre için yer var (ör. "İŞİ BAŞLAT", 0,56 M).
- Alt sekmelerde ad var; yanına küçük simge de olsun.

## Teslim

Aynı tuvalde yeni bir sayfa: **Revize**, açılışta bu görünsün. Eski sayfa "İlk hâl" adıyla kalsın ki yan yana bakılabilsin.

- Giriş, Lobi, Garaj, Parça açılışı, Yarış sonu (dikey 390 x 844)
- Garaj ve Canlı yarış (yatay 844 x 390)
- Garajın iki takım çeşidi daha: Erguvan ve Vespera
- Hepsi hareketli ve dokununca tepki veren çalışan ekranlar

**Önce yalnız dikey Garaj bitirilir ve gösterilir.** Ekrandaki tabela, Selin ve araba aynı fotoğrafta duruyor gibi görünmüyorsa ötekilere geçilmez.

## Sınırlar

`tasarim-brief-2.md` sonundaki sınırların hepsi geçerli. Dokunma alanı en az 44, yazı en az 13 ve okunur. "Hareketi azalt" açıkken ekran tamam görünür. React Native ile yapılabilir: resim, metin, dönüşüm, saydamlık. Film karakter projesi yalnız okunur.
