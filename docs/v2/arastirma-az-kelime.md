# Az kelime, net söz

Tarih: 30.12.2026. Şikâyet şu: ekranda çok yazı var ama neyin ne olduğu anlaşılmıyor. Satır numaraları bugünkü koddan. Kod aynı anda değiştiği için kayabilir; metni arayarak bulun.

## a) On kural

| # | Kural | Sayı | Kaynak |
|---|---|---|---|
| 1 | Bir anlatım kutusu en çok sekiz kelime olsun. Tasarımcının kendisi de bunu hedef sayıyor, ara sıra aşıyor. | 8 kelime | [George Fan, Plants vs. Zombies, GDC 2012 haberi](https://gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan), okudum |
| 2 | Okutma, yaptır. Oyuncu bir şeyi bir kez yapınca öğrenir. | 1 kez | [Aynı konuşmanın notları](https://notes.hamatti.org/sources/talks/how-i-got-my-mom-to-play-through-plants-vs.-zombies), okudum (ikinci el) |
| 3 | Açıklamayı gerektiği anda, tek tek ver. Üst üste verilen ipucu akılda kalmaz. | 1 ipucu | [NN/g, ipucu katmanları](https://www.nngroup.com/articles/mobile-instructional-overlay/), okudum |
| 4 | Yazının okunmayacağını varsay. Ortalama sayfada kelimelerin beşte biri okunuyor. Ölçüm 2005 verisi ve bilgisayar, telefon değil. | %20 ile %28 | [NN/g, ne kadar okunuyor](https://www.nngroup.com/articles/how-little-do-users-read/), okudum |
| 5 | Kelimeyi yarıya indir. Aynı bilgiyle kullanım ölçüsü belirgin arttı. Bu da web ölçümü. | yarı kelime, +%58 | [NN/g, nasıl okuyorlar](https://www.nngroup.com/articles/how-users-read-on-the-web/), okudum |
| 6 | Konuşan her kimse adı yazsın. Kaynak adı şart koşuyor. Görevini de yazmak bizim önerimiz. | her yeni konuşanda | [Xbox erişilebilirlik kuralı 104](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/104), okudum |
| 7 | Simge tek başına anlatmaz. Yanında görünür yazı olsun. Herkesin bildiği simge çok az (ev, yazıcı, büyüteç). | 5 saniyede simge bulunmuyorsa yazı kullan | [NN/g, simgeler](https://www.nngroup.com/articles/icon-usability/), okudum |
| 8 | İlk ekranda özet, dokununca ayrıntı. FM26 da ekranı böyle kutulara böldü. | 2 katman | [NN/g, aşamalı gösterim](https://www.nngroup.com/articles/progressive-disclosure/) ve [FM26 arayüzü](https://www.footballmanager.com/fm26/features/fm26s-reimagined-user-interface), ikisini de okudum |
| 9 | Anlatacağına göster. Into the Breach silahları hareketli önizlemeyle anlatıyor, çünkü yazıyla anlatmak zordu. | sayı yok | [Into the Breach röportajı](https://gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-), okudum |
| 10 | Karar kartı: kısa soru, kısa cevap, ağır sonuç. | 2 cevap | [Reigns yazarıyla röportaj](https://gamesradar.com/how-reigns-convinced-two-million-people-to-swipe-right-to-rule-their-kingdom-and-captured-the-game-of-thrones-license), okudum |

### Karar kartı nasıl dizilmeli

Yukarıdan aşağı: yüz. Yanında "Ad, görevi". Altında ne istediği (en çok sekiz kelime). Altında tek satır durum (en çok on dört). En altta iki düğme, her birinde bedeli simge ve sayıyla.

Bugün kartın üstünde "Günün kararı" yazıyor. Kimin sorduğu yazmıyor. Sürücü sorusunda sürücünün yüzü, takım sorusunda Selin'in yüzü adsız çıkıyor (`paddock.tsx:41`).

## b) Ekran tablosu

| # | Ekran | Dosya:satır | Şimdi yazan | Yerine |
|---|---|---|---|---|
| 1 | Karar kartı | mobile/src/screens/paddock.tsx:47 | Günün kararı | {Ad}, {görevi} soruyor |
| 2 | Garaj, tabela | mobile/src/screens/garaj-overlay.tsx:82 | `${ENGINEER_NAME}: ${step.brief}` | Selin, mühendisin: {brief} |
| 3 | Garaj, haber | mobile/app/(tabs)/garaj.tsx:151 | {by.name} | {by.name}, spiker (p2 ise yorumcu) |
| 4 | Bülten | mobile/app/bulten.tsx:54 | `${by.name}, ` | `${by.name}, spiker, ` (p2: yorumcu) |
| 5 | Yarış sonu | mobile/app/sonuc.tsx:152 | {by.name} | Kerem Aslan, yorumcu (p1 ise Defne, spiker) |
| 6 | Deneme yarışı | mobile/app/deneme.tsx:75 | {by.name} | {by.name}, {görevi} |
| 7 | Canlı, bekleme | mobile/app/canli.tsx:220 | Defne ve Kerem yerlerini aldı. Birazdan başlıyoruz. | Spiker Defne, yorumcu Kerem hazır. Yarış başlıyor. |
| 8 | Canlı, yayın yok | mobile/app/canli.tsx:185 | {ENGINEER_NAME} yarıştan beş dakika önce haber verir. | Mühendisin Selin yarıştan 5 dakika önce çağırır. |
| 9 | Lobi | mobile/app/lobi.tsx:160 | `${t.name} seni istiyor` | `${t.name} patronu seni istiyor` |
| 10 | Padok | mobile/src/screens/paddock.tsx:276 | {boss ?? short(w.from)} | {boss}, {takım} patronu |
| 11 | Padok, düello | mobile/src/screens/paddock.tsx:113 | sana soruyor | patronu meydan okuyor |
| 12 | Padok, düello | mobile/src/screens/paddock.tsx:120 | Birine meydan oku: iyi aracı önde bitiren kazanır. Para ligden gelir, kaybeden bir şey ödemez. Kimseye sormazsan sıralamada birini padok seçer. | En iyi aracın önde bitsin, ödülü al. Kaybeden ödemez. |
| 13 | Padok, oylama | mobile/src/screens/paddock.tsx:246 | Kazanan kural {…} yarış geçerli olur. Senin oyun iki, botunki bir sayılır. {voted.length} takım oyunu verdi. | {…} yarış sürer. Oyun 2 sayılır. {n} oy geldi. |
| 14 | Teklif | mobile/src/screens/paddock.tsx:225 | {x.manager} cevap verene kadar {BID_HOURS} saat bekler. İki patron arasında fiyat değere yakın olmak zorunda ve sezonda bir kez alışveriş yapabilirsiniz. | {Ad}, {takım} patronu: {saat} saatte cevaplar. Sezonda 1 takas. |
| 15 | Garaj, Bugün | mobile/app/(tabs)/garaj.tsx:62 | `Hepsi bitince ${money(pay)}` | `6 işi bitir: +${money(pay)}` |
| 16 | Garaj, kapılar | mobile/app/(tabs)/garaj.tsx:162 | `${teams} takım… Geç ya da yenisini al` | {n} takım. Lig değiştir. |
| 17 | Garaj, kapılar | mobile/app/(tabs)/garaj.tsx:163 | Kupa dolabı, rütbe ve sıralama | Kupaların ve seviyen |
| 18 | Araç | mobile/app/(tabs)/arac.tsx:68 | Güven | Sağlamlık {trust}/100 |
| 19 | Araç | mobile/app/(tabs)/arac.tsx:72 | Yeni parça yolda denenmeden kolay bozulur. Yarış ve parça denemesi güveni geri getirir. | Yeni parça bozulabilir. Antrenmanda dene. |
| 20 | Araç, yön | mobile/app/(tabs)/arac.tsx:103 | Tur başına saniye, önündeki beş pistte. Bu beş pist "…" istiyor. | Sıradaki 5 pist: {yön} |
| 21 | Araç, gelecek | mobile/app/(tabs)/arac.tsx:148 | Buraya giden tezgâh bu sezondan çalar, yeni sezona yukarıdan başlatır. | Bugünü yavaşlatır, gelecek sezona güçlü başlarsın. |
| 22 | Araç, test | mobile/app/(tabs)/arac.tsx:273 | Gizli test | Gizli test (bilet: {hak}) |
| 23 | Araç, test | mobile/app/(tabs)/arac.tsx:274 | Kimse görmeden pist kirala. Ayarı tam bulursun, bütün parçaların güveni artar, seçili parça 70 puan kazanır. Herkese sezonda üç kez. | Pist kirala: tam ayar, sağlam parçalar, +70 gelişim. |
| 24 | Yarış | mobile/app/(tabs)/yaris.tsx:78 | Yağmur ihtimali, kuru görünüyor. Pist {wear}, {pass}. Bu yarıştan beklenen: bir araç ilk {n}. | Hedef: ilk {n}. Lastik aşınması: {düzey}. |
| 25 | Yarış | mobile/app/(tabs)/yaris.tsx:126 | {ENGINEER_NAME}: | Selin, mühendisin: |
| 26 | Yarış, ayar | mobile/app/(tabs)/yaris.tsx:26 | Bu bir tahmin. İlk seanstan sonra doğrusunu söylerim. | Tahmin bu. Antrenmana çık, netleşsin. |
| 27 | Antrenman | mobile/src/screens/practice-sheet.tsx:14 | Mühendis doğru ayarı daha dar bir bantta söyler. | Selin doğru ayarı daha net gösterir. |
| 28 | Antrenman | mobile/src/screens/practice-sheet.tsx:15 | Lastiği öğrenirsin: yarışta daha geç biter, strateji hesabı tutar. | Lastiğin yarışta daha uzun dayanır. |
| 29 | Lig | mobile/app/(tabs)/lig.tsx:117 | Sezon sonunda hedefi tutturmak 40, beklentinin üstündeki her sıra 12 jeton getirir. | Sezon ödülü: hedef 40, fazladan her sıra 12 jeton |
| 30 | Sponsor | mobile/app/sponsor.tsx:78 | Teklifler her yarıştan sonra yenilenir ve şampiyonadaki yerine göre değişir. İmzaladığın alan, süresi dolana kadar o markanındır. | Her yarış yeni teklif. İmza süre bitene dek geçerli. |
| 31 | Sponsor | mobile/app/sponsor.tsx:55 | Araban bomboş. Her boş alan her akşam kaçan para demek. | Araban boş. Reklam al, para kazan. |
| 32 | Pazar | mobile/app/pazar.tsx:92 | Koyu şerit bugünkü gücü, açık şerit varabileceği yer. | Koyu: bugün. Açık: en fazla. |
| 33 | Kasa | mobile/app/kasa.tsx:34 | Bu para sezon sonunda sıfırlanır. Harcamaktan korkma. | Sezon bitince sıfırlanır. Harca. |
| 34 | Mağaza | mobile/app/magaza.tsx:100 | Jeton silinmez ve arabanı hızlandırmaz: yalnız zaman ve yer kazandırır. Sezon sonu, lider primi ve yedi günlük seri de jeton getirir. | Jeton hız vermez; süre kısaltır, garaj açar. |

## c) Adın yanında yazacak görevler

| Kim | Görev yazısı |
|---|---|
| Defne Karaca | spiker |
| Kerem Aslan | yorumcu |
| Selin Duru | yarış mühendisin |
| Sürücülerin | sürücün, yedek sürücün |
| Başka takımın sürücüsü | {takım} sürücüsü |
| Tuttuğun personel | tasarım şefin, sürücü koçun, baş mekaniğin |
| Başka oyuncu | {takım} patronu |
| Bot | {takım} patronu (bot) |
| Oyuncunun kendisi | takım patronu |

Çakışma: işe alınan personelde de "Yarış mühendisi" var (`shared/src/economy.ts:27`). Selin ile karışır. O koltuğun adı "Strateji şefi" olsun.

### Karar kartında soran

Sorular `shared/src/events.ts` içinde. Her soruya bir "soran" alanı eklenmeli.

| Soru | Üstte yazsın |
|---|---|
| foto | Sponsor, {d} için soruyor |
| aile, karting, maraton | {d}, sürücün |
| soylenti | Selin, mühendisin ({d} hakkında) |
| delege | Selin, mühendisin |
| gece | Tasarım ekibin |
| iddia | Pit ekibin |
| lastikci | Lastik tedarikçisi |
| karbon | Parça tedarikçisi |
| yayin | Yayın ekibi |
| bulut | Yerel balıkçı |
| zarf | İmzasız zarf (yüz yok, zarf resmi) |
| klima | Fabrikan |
| taraftar | Taraftarlar |
| kasa | Lojistik ekibi |
| akademi | Eski bir şampiyon |

Görevi olan ama portresi olmayan soranda başkasının yüzü kullanılmasın. Simge konsun.

## Adı ya da görevi eksik yerler

| Yer | Eksik |
|---|---|
| paddock.tsx:45 karar kartı | ad da görev de yok |
| garaj.tsx:151, bulten.tsx:54, sonuc.tsx:152, deneme.tsx:75 | görev yok |
| canli.tsx:183 ve 219 | yüz var, ad yok |
| canli.tsx:247 (geniş ekran) | Selin'in yüzü, ad yok |
| garaj-overlay.tsx:82, yaris.tsx:126, lobi.tsx:144, reveal.tsx:139, deneme.tsx:60 | "Selin:" var, görev yok |
| yaris.tsx:125, practice-sheet.tsx:27, canli.tsx:185 | "Selin" adı geçiyor, kim olduğu yok |
| lobi.tsx:160 | tırnaklı söz, söyleyen kişi belli değil |
| paddock.tsx:133 ve 276 | patron adı var, görevi yok |

## Hiç açıklanmayan sözler

İlk göründüğü yerde bir kez, tek satır yeter.

| Söz | Sorun | İlk görünüşte yazsın |
|---|---|---|
| jeton | yalnız mağazanın en altında anlatılıyor | Jeton: süre kısaltır, garaj açar. |
| güven | açıklama ancak 65 altında çıkıyor | Sağlamlık: parçan yarışta bozulur mu? |
| puan | dört ayrı anlamı var: gelişim, şampiyona, sürücü gücü, sponsor türü | gelişim / puan / güç diye ayır |
| evre, son evre | hiç anlatılmıyor | Parça paketi: her pakette yeni görünüş. |
| seviye, sv | "sv" kısaltması okunmuyor | "seviye" diye yaz |
| tezgâh | "boş tezgâh" ne demek | Tezgâh: aynı anda bir parça yapar. |
| padok | sekme adı, açıklaması yok | Padok: düello, oylama, telsiz. |
| bant | "bandı daraltır" | "aralık" de |
| mühürlenir | ayar neden kilitleniyor | "kilitlenir" de |
| güç (sürücü) | sayı yanında adı yok | {68} güç |
| test "hak" | neyin hakkı | Sezonda 3 test bileti. |
| rütbe | ne işe yaradığı yok | Seviyen: kariyer puanın. |
| enerji, moral, form | karar düğmelerinde geçiyor | üç simge, her birinin yanında adı |

## İlk ekranda kaç kelime

Kaba tahmin. Garaj, canlı yayın ve parça açılışı `ekranlar/uygulama-yeni.jpg` görüntüsünden sayıldı. Ötekiler koddan tahmin edildi, ekranda sayılmadı.

| Ekran | Yaklaşık | Nereden |
|---|---|---|
| Lobi | 45 | görüntü |
| Garaj | 30 | görüntü |
| Canlı yayın | 50 | görüntü |
| Parça açılışı | 35 | görüntü |
| Araç | 70 | kod |
| Yarış | 70 | kod |
| Kadro | 30 | kod |
| Lig | 55 | kod |
| Bülten | 80 | kod |
| Sponsor | 40 | kod |
| Tesis | 60 | kod |
| Pazar | 50 | kod |
| Kasa | 40 | kod |

## En çok gereksiz kelime olan on yer

Sırayla: transfer teklifi (`paddock.tsx:225`), düello daveti (`paddock.tsx:120`), gizli test (`arac.tsx:274`), gelecek sezonun aracı (`arac.tsx:148`), kural oylaması (`paddock.tsx:246`), sponsor "Bilmen gereken" (`sponsor.tsx:78`), mağaza jeton notu (`magaza.tsx:100`), pist cümlesi (`yaris.tsx:78`), parça yönü (`arac.tsx:103`), sezon jeton notu (`lig.tsx:117`).

## Doğrulayamadıklarım

- Reigns için bir karakter sınırı bulamadım.
- Hades'te konuşanın adının ve unvanının nasıl gösterildiğine dair bir kaynak bulamadım.
- Motorsport Manager, F1 Manager, F1 Clash ve OSM'de mesajın ya da karar kartının nasıl dizildiğini doğrulayamadım. [F1 Manager personel rehberini](https://www.f1manager.com/2023/news/f1r-manager-23-staff-guide) açtım; görev adları var, ekran düzeni yok.
- Football Manager gelen kutusu kılavuzu açılmadı (erişim reddi).
- Monument Valley, Mini Metro, Retro Bowl ve Clash Royale için birinci el, sayı veren bir kaynak okumadım.
- Telefona özel bir "şu kadar kelime" ölçümü bulamadım. [NN/g telefonda okuma](https://www.nngroup.com/articles/mobile-content/) kolay metinde anlamanın bilgisayarla aynı olduğunu, yine de kısalığın iyi olduğunu söylüyor (okudum).
- Tablodaki yeni metinler oyuncuyla denenmedi. Dar düğmelerde sığıp sığmadığı ekranda bakılmalı.
