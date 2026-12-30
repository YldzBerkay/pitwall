# Taze bakış: Pit Wall'u yeniden tasarla

Bu metin tek başına yeter. Kendin denemek istersen Claude Design'a (claude.ai, yeni tasarım) aynen yapıştır ve yanına `docs/v2/ekranlar/telefon.jpg` ile `docs/v2/ekranlar/iki-oyuncu.jpg` resimlerini ekle.

## Oyunun sahibi ne diyor

> "Seninki gayet güzel olmuş. Ama biraz AI slop hissettiriyor hâlâ. Bu AI slopluktan nasıl kurtuluruz, ona bir baktırt. Daha animasyonlu ekranlar, eğlenceli ekranlar da yapabiliriz gibi hissediyorum. Sonuçta böyle bir oyun."

Daha önce söyledikleri: karakterler dümdüz durmasın. Siyah üstüne sarı klişe, kullanma. Giriş ekranı boş durmasın. Şaşırt beni.

## Oyun

Arkadaşlarla oynanan yarış takımı menajerliği. Bir takımın patronusun. Günde üç dört kez birer dakika garaja uğrar, işleri başlatır, bitenleri açar, küçük kararlar verirsin. Her akşam 21.00'de bütün lig aynı anda beş dakikalık canlı yarışı izler; sen pite çağırır, tempo verirsin, arkadaşına telsizden laf atarsın. Boş takımları botlar yönetir. En zayıf takım bile sezon ilerledikçe büyükleri yakalayabilir.

Duygusu: akşamı beklemek, yeni parçayı açarken merak, arkadaşını geçince keyif, son turda yağmur başlayınca panik.

## Şimdiki hâli neden yapay zekâ işi gibi duruyor

Ekranlara dürüstçe bakınca:

1. **Tek kalıp.** Her ekran aynı: üstte takım renginde düz bir blok, altta beyaz kâğıt, kalın başlık, ince çizgili satırlar, altta köşesi yuvarlak tek düğme ve ok işareti. Garaj da pazar da ayarlar da aynı ritimde.
2. **Her şey aynı seste.** Bölümlerin hepsi eşit ağırlıkta. Göz bir yere kilitlenmiyor, unutulmayan tek bir an yok.
3. **Fazla temiz.** Düz renk, düz duvar, lekesiz zemin, çiziksiz araba. Kir, bant, el yazısı, aşınma, yanlış basılmış renk yok. Kimsenin eli değmemiş.
4. **Uygulama gibi, oyun gibi değil.** Hareket yalnız kayma ve belirme. Basınca bir şey ezilmiyor, sıçramıyor, tutukluk yapıp fırlamıyor. Parça bitince kuru bir pencere açılıyor.
5. **Karakterler tanıdık.** Pürüzsüz, iri gözlü, hepsi aynı oranda 3B çizgi film insanları. Siluetlerinden kim olduğu anlaşılmıyor.
6. **Yazı güvenli.** Tek aile, geniş kalın başlık. Spor uygulamalarının varsayılanı.
7. **Bilgi yazıyla anlatılıyor.** Oyuncunun görüp anlayacağı yerde cümle okutuyoruz.

Bir uyarı da öbür yandan: rastgele süs, parıltı, cam efekti, her kaydırmada beliren kart, zıplayan düğme de aynı derecede yapay durur. Aradığımız daha çok süs değil, **başka birinin yapamayacağı bir karar**.

## Ne istiyoruz

1. **Üç yön.** Aynı ekranı (garaj) gerçekten farklı üç dünyada kur. Beş ton aynı fikir sayılmaz. Her birinin adı, tek cümlelik fikri ve bedeli olsun.
2. **En güçlü olanı seç ve beş ekranı bitir.** Hepsi hareketli, dokununca tepki veren çalışan ekranlar:
   - **Giriş:** Uygulama ilk açıldığında. Takımını almaya can attırsın.
   - **Garaj:** Ana ekran. Sıralamaya kalan süre, Selin'in sözü, ana iş, biten işler, tezgâhlar.
   - **Parça açılışı:** Üç buçuk saatlik iş bitti, yeni taban çıktı. Beklenen 310, gelen 384 gelişim puanı, bir seviye atladı. Oyunun en keyifli beş saniyesi olmalı.
   - **Canlı yarış, yatay:** 22 araç, pist, anlatım, iki aracının komutları, telsiz, düello. Son 8 tur, yağmur başlıyor.
   - **Yarış sonu:** 8. ve 13. bitirdin, hedef ilk 9 idi, düelloyu kazandın, kasaya 5,4 M girdi.
3. **Karakterlere ne yapmalı?** Elimizdeki 72 kişiyi baştan modellemeden siluet, çizgi, ışık, renk ya da kurguyla nasıl kendine özgü yaparız? En az bir ekranda göster.

## Elimizdekiler

- On bir kurgu takım. Örnek: Albion Works (koyu yeşil `#0F6B46`, fosfor `#D6F05A`). Rakip: Erguvan Racing (`#8C2F7B`, `#F5C6DD`). Bütün takımlar `shared/src/teams.ts`.
- Araba resimleri `mobile/assets/stage/cars`, garajlar `mobile/assets/stage/garage_*.webp`, parçalar `mobile/assets/stage/parts`, saydam karakter resimleri `mobile/assets/cast`.
- Kişiler: Selin Duru (yarış mühendisi, kulaklıklı, kuru esprili), Defne Karaca ve Kerem Aslan (yarışı anlatanlar), sürücülerin Omar Benali ve Valentina Cordero.
- Telsiz sözleri hazır: "Lastikler bitti, dişimizi sıkıyoruz.", "O geçişi gördünüz mü?", "Çaylar bizden, gelin konuşalım."

## Sınırlar

- Telefon: dikey 390 x 844, yatay 844 x 390. Dokunma alanı en az 44. Yazı her zeminde okunur.
- Türkçe. Uydurma özellik yok; yukarıda yazmayan bir şey gerekiyorsa çizme.
- Gerçek takım, sürücü, marka ya da başka bir oyunun ekranı yok. "F1", "Formula 1", "Grand Prix" yazmaz.
- Siyah üstüne sarı yok. Takım değişince ekran da o takımın olur; fikir on bir renkte de ayakta kalmalı.
- React Native ile yapılabilir olmalı: vektör çizim, resim, dönüşüm ve saydamlık hareketi serbest; 3B araba ayrı bir sahnedir ve ekranda bir dikdörtgene yerleşir.
- "Hareketi azalt" açıkken ekran hareketsiz de tamam görünür.
- Oyuncu buraya günde dört kez gelir. İlk seferde eğlenceli olan, kırkıncı seferde bekletmemeli.
