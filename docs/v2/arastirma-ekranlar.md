# Ekran araştırması: giriş, yatay kullanım, sıralama

30 Aralık 2026. Dört soruya cevap arar: giriş ekranı neden boş duruyor, oyun yatayda nasıl oynanır, sıralama neden sıradan görünüyor, benzer oyunlara göre hangi ekranımız eksik.

## Kısa cevap

1. **Giriş boş, çünkü ekranda bir sahne yok, üç araba resmi var.** İyi örneklerde üç katman bulunur: arkada yer, ortada insanlar, önde kahraman. Üstünde logo, altında tek büyük düğme durur. Ayrıca ekranda canlı bir şey olur.
2. **Yatay, menajer oyunlarının ana biçimi.** Baktığım dokuz menajer oyununun altısı telefonda yalnız yatay görsel gösteriyor. Düzenleri de birbirine benziyor: solda ince menü, ortada sahne, sağda iş, ana düğme sağda.
3. **Siyah-sarı, pit tabelasından yayılmış.** Zaman, tur, etiket ve orta lastik aynı sarıyı kullanıyor. Çözüm: koyu zemini de takımın renginden üretmek, sarıyı yalnız bayrağa, orta lastiğe ve jetona bırakmak.
4. **En önemli eksik ekran deneme yarışı.** Öğlen yükleyen oyuncu ilk yarışını akşam görüyor. En acil eksik ise hesap silme: Apple bunu şart koşuyor.

## Nasıl baktım

- **Görerek:** App Store'daki güncel ekran görüntüleri. Yönü tahmin etmedim, her görüntünün gerçek en-boy oranını ölçtüm. Bunlar mağaza için seçilmiş görüntüler; oyunun her ekranını göstermez.
- **Görerek:** Interface In Game arşivinde Brawl Stars ve Clash Royale ekranları.
- **Okuyarak:** Apple, Google, Expo ve React Navigation belgeleri, yayın grafikleri haberleri, oyuncu forumları.
- **Bizde:** `docs/v2/ekranlar/iphone.jpg` ve `mobile/` kodu. Araştırma sırasında yatay altyapı (`src/ui/layout.ts`, `Page`, sol menü) yazılmaya başlanmıştı; öneriler ona uyuyor.

**Göremediklerim:**
- Game UI Database'in giriş ekranı sayfası ve MobyGames robot denetimi açtı. Denetimi geçmeye çalışmadım, o arşivleri kullanmadım.
- F1 Clash, OSM, Top Eleven, CSR2 ve EA FC'nin ilk açılış ekranlarını kendim görmedim; yazılı kaynak da bulamadım. Bu oyunlar için "ilk ekranda şu var" demiyorum.
- F1 Manager'ın telefon sürümü yok; konsol düzenini ayrıntılı anlatan kaynak bulamadım.
- Real Racing 3 Aralık 2025'te mağazalardan kalktı, sunucusunun Mart 2026'da kapanacağı duyuruldu ([Traxion](https://traxion.gg/real-racing-3-to-be-delisted-after-12-years-servers-shutting-down-in-march-2026/)). F1 Mobile Racing 2024'te kapandı ([RacingGames](https://racinggames.gg/f1/f1-mobile-racing-will-shut-down-in-2024)).

---

## 1. Giriş ekranları

### Örneklerde ne var

| Oyun | Ekranda ne var | Bize dersi |
|---|---|---|
| Brawl Stars, yükleme ([arşiv](https://interfaceingame.com/games/brawl-stars/)) | Logo sol üstte. Resim ekranın tamamını dolduruyor: mekân, kalabalık, hareket. Yüzde ve çubuk alt ortada | Logo üstte, sahne tam ekran |
| Brawl Stars, ana ekran ([arşiv](https://interfaceingame.com/games/brawl-stars/)) | Karakter ortada ve büyük. Solda simge sütunu, üstte para, sağ altta büyük sarı düğme | Kahraman ortada, eylem sağ altta |
| Clash Royale, ana ekran, dikey ([arşiv](https://interfaceingame.com/games/clash-royale/)) | Ortada arena, hemen altında büyük savaş düğmesi, en altta beş sekme | Dikeyde sahne ortada, düğme altında |
| Pokémon TCG Pocket ([inceleme](https://m-s-y.com/en/app/review/pokepoke-review/)) | Logo, çevresinde bilinen karakterler, altta "dokun ve başla" | Logo ve karakter birlikte, altta tek eylem |
| iGP Manager ([App Store](https://apps.apple.com/us/app/igp-manager-26-formula-racing/id1214711127)) | İlk görüntü: gerçek bir garajda tek araba, ışık ve gölge | Araba bir mekânda durunca dolu görünüyor |
| Motorsport Manager 4 ([App Store](https://apps.apple.com/us/app/motorsport-manager-4/id6449251957)) | Takım renginde sahnede tek büyük araba, çevresinde az bilgi | Bir kahraman üç arabadan güçlü |

Yazılı kaynakların ortak noktası:

- Giriş ekranı oyunun kimliğini ve havasını kurar, seçenekleri açık gösterir ([Bugnet](https://bugnet.io/blog/how-to-design-a-games-title-screen)).
- İlk açılışta menü dolaştırma, oyuna sok ([GameAnalytics](https://www.gameanalytics.com/blog/create-immersive-game-intros)).
- Apple, oyuncunun kendi başına oynamaya olabildiğince erken başlamasını ister. Bildirim izni gibi şeyleri sonraya bırakır ([Oyunlar için ilk kullanım](https://developer.apple.com/app-store/onboarding-for-games/)).
- Apple, girişi olabildiğince geciktirmeyi önerir: zorunlu giriş insanı kaçırır ([Hesaplar](https://developer.apple.com/design/human-interface-guidelines/managing-accounts)).
- Açılış resminde (işletim sisteminin gösterdiği ilk kare) logo ve yazı olmamalı ([Açılış](https://developer.apple.com/design/human-interface-guidelines/launching)).
- Uygulama iki yönü destekliyorsa telefonun o anki yönünde açılmalı ([Açılış](https://developer.apple.com/design/human-interface-guidelines/launching)).
- Bekleme uzarsa ipucu ya da oyun bilgisi göster, süreyi dürüst söyle ([Yükleme](https://developer.apple.com/design/human-interface-guidelines/loading)).
- Google da uzun kurulum yerine hemen deneyimi önerir ([Android Developers](https://android-developers.googleblog.com/2016/03/find-success-on-google-play-what-app.html)).

"Kayıt istemeden başlatmak tutunmayı şu kadar artırır" diyen güvenilir bir ölçüm bulamadım. Kaynaklar görüş belirtiyor. Kararı Apple ve Google'ın önerisine dayandırıyorum.

### Bizim ekranın durumu (`mobile/app/basla.tsx`)

- Düz bordo zemin, sol üstte iki satır "Pit Wall", üç durağan araba, altta beyaz form.
- **Yer yok:** arabalar boşlukta duruyor. **İnsan yok:** oyunun en sevilen parçası olan karakterler burada görünmüyor. **Zaman yok:** her akşam yarış olduğunu yalnız bir cümle söylüyor. **Hareket yok.**
- İlk iş ad yazmak. Oyuncu daha takımı görmeden klavye açılıyor.
- **"Yazı niye altta" sorusu:** kodda logo üstte. Baktığım sürümle sahibinin gördüğü sürüm farklı olabilir. Her durumda yeni tasarımda yeri üst.
- Açılış simgesindeki araba sarı, beyaz ve siyah. Şikâyet edilen renk daha ilk karede başlıyor.

---

## 2. Yatay kullanım

### Oyunlar hangi yönde

App Store görüntülerinin ölçülmüş yönü, 30 Aralık 2026:

| Oyun | Telefon | iPad |
|---|---|---|
| Motorsport Manager 3 ve 4 | Yatay | Yatay |
| OSM | Yatay | Yatay |
| Top Eleven | Yatay | Yatay |
| Football Manager Mobile ve Touch | Yatay | Yatay |
| **iGP Manager, GT Manager** | **Dikey** | **Yatay** |
| F1 Clash | Dikey | Dikey |
| Brawl Stars, CSR2, Hot Wheels Unlimited, Sideswipe, EA FC Mobile | Yatay | Yatay |
| Clash Royale, Pokémon TCG Pocket | Dikey | Dikey |
| Chess.com | Dikey | Yatay |

Bize en yakın iki oyun (iGP ve GT Manager) telefonda dikey, tablette yatay görüntü veriyor. Telefonda iki yönü birden destekleyen büyük bir menajer oyunu görmedim. Bu hem fark yaratır hem de iş ister.

Yönü zorlamak kızdırıyor: iGP forumunda biri güncellemeden sonra [dikeyde kalmaktan](https://igpmanager.com/forum-thread/21319), bir başkası [yatayda kalmaktan](https://primary.igpmanager.com/forum-thread/61948) şikâyet ediyor. Erişilebilirlik rehberi de iki yönü önerir: kimi oyuncunun cihazı sabit bir kolda durur, kimi otobüste tek elle dikey, evde yatay oynar ([Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/allow-play-in-both-landscape-and-portrait/)).

### Yatay ekranda yerleşim

| Oyun | Sol | Orta | Sağ | Ana düğme |
|---|---|---|---|---|
| [Motorsport Manager 4](https://apps.apple.com/us/app/motorsport-manager-4/id6449251957), garaj | İnce simge sütunu | Büyük 3B araba, altta üç iş kutusu | Performans listesi | Sağ üst |
| [Motorsport Manager 3](https://apps.apple.com/us/app/motorsport-manager-mobile-3/id1346580540), yarış | Sıralama kulesi | 3B pist, altta tur ve hız | İki sürücü, üst üste | Her sürücünün altında "Pit" |
| [iGP](https://apps.apple.com/us/app/igp-manager-26-formula-racing/id1214711127), yarış, tablet | 1. sürücü, sol alt | 3B yarış | 2. sürücü sağ alt, kule sağ üst | Sürücünün altında |
| [Football Manager Mobile](https://apps.apple.com/us/app/football-manager-27-mobile/id6446123740) | Altı simgelik sütun | Saha ya da kart | Liste | Sağ üst "Devam", altta eylem şeridi |
| [Football Manager Touch](https://apps.apple.com/us/app/football-manager-27-touch/id1626267810) | Yok, menü üstte ve kulüp renginde | Kartlar | Bilgi | Sağ alt "Devam" |
| [OSM](https://apps.apple.com/us/app/online-soccer-manager-osm/id400201466) | Yuvarlak filtreler | Saha | Yedekler | Sağ üstte menü |
| [Sideswipe](https://apps.apple.com/us/app/rocket-league-sideswipe/id1549027048), garaj | Parça ızgarası | Boş | Dönen araba | Sahnede |

Ortak kalıp: **solda yol, ortada bakılacak şey, sağda yapılacak iş.** Üst şerit ince, çoğu yerde para ve menü taşıyor.

### Kurallar

- **Yönü değil, alanı ölç.** Apple açıkça söyler: yerleşimi cihaz türüne ya da yöne göre değil, eldeki alana göre belirle ([Layout](https://developer.apple.com/design/human-interface-guidelines/layout)).
- **iOS 27'de kilit garanti değil.** iPhone uygulamaları yeniden boyutlanabiliyor; `lockAsync` etkisiz kalabilir ([Expo](https://docs.expo.dev/versions/latest/sdk/screen-orientation/)). "Ekran yönü" ayarımız bir istek sayılmalı, hiçbir ekran kilide güvenmemeli.
- **Android'de** büyük ekranlarda (600 dp ve üstü) yön kilidi yok sayılıyor; "oyun" kategorisindeki uygulamalar şimdilik dışında ([Android](https://developer.android.com/develop/adaptive-apps/guides/app-orientation-aspect-ratio-resizability)). Play'de kategori "Oyun" seçilmeli.
- **Güvenli alan:** Dynamic Island yatayda yana geçer, alt çizgi altta kalır. Düğme bunlarla çakışmamalı. Sık kullanılan düğme başparmağın yanına, menü gibi ikinciller üste ([Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls)).
- **Boyut:** düğme varsayılan 44x44, en az 28x28 punto; yazı varsayılan 17, en az 11 punto ([Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games)).
- **Teknik:** `orientation: "default"` iki yönü açar ([Expo ayarı](https://docs.expo.dev/versions/latest/config/app/)). Menüyü sola almak desteklenen bir seçenek ([React Navigation, `tabBarPosition`](https://reactnavigation.org/docs/bottom-tab-navigator/)).
- "Yatayda başparmak en rahat sağ altta" diyen, oyunlar üstünde yapılmış bir ölçüm bulamadım. Sağ alt kararı, yukarıdaki oyunların ortak alışkanlığına ve Apple'ın genel önerisine dayanıyor. Gerçek elde denenmeli.

---

## 3. Sıralama tabloları

| Nerede | Nasıl gösteriyor |
|---|---|
| F1 yayını ([RaceFans](https://www.racefans.net/?p=478947)) | Solda sürekli kule: sıra, sürücü, takım logosu, lastik |
| WEC yayını ([RaceFans](https://www.racefans.net/?p=478947), [FIA WEC](https://www.fiawec.com/en/news/new-tv-graphics-to-revolutionise-fia-wec-viewing-experience/8398)) | Renk sınıfı anlatır, takımı değil. Yeni pakette marka rengi, büyük logo ve arabadaki numaranın aynısı var |
| MotoGP yayını ([RaceFans](https://www.racefans.net/?p=478947)) | O an ekranda çekişen sürücüler kulede de işaretlenir |
| F1, 2026 kulesi ([GPFans](https://www.gpfans.com/en/f1-news/1078428/f1-2026-tv-broadcast-new-timing-tower-graphic/)) | Farkı tek basamağa indirdi. İzleyici kızdı: 0,95 ile 1,04 arasındaki fark önemli |
| F1 uygulaması ([App Store](https://apps.apple.com/us/app/formula-1/id835022598)) | Canlı ekranda harita üstte, dar kule solda, ince takım çizgisi. Puan durumunda yüz var, takım rengi yok. "Sürücülerim" sayfasında satırın tamamı takım rengi |
| F1 uygulaması, 2018 ([RaceFans](https://www.racefans.net/2018/09/07/cut-down-live-timing-screen-on-new-f1-app-provoke-complaints/)) | Yirmi sürücü yerine daha azı göründü, şikâyet yağdı |
| Motorsport Manager 3 ([App Store](https://apps.apple.com/us/app/motorsport-manager-mobile-3/id1346580540)) | Kendi iki satırın dolu renk, ötekiler koyu |

**Çıkan dersler:** kendi satırın dolu renk olsun. Herkes aynı anda görünsün. Çekişme kulede gösterilsin. Yakın fark iki basamak yazılsın. Renk tek başına anlam taşımasın; ok, sayı ya da çizgi eşlik etsin ([Rutgers](https://it.rutgers.edu/digital-accessibility/accessible-web-content/non-color-indicators/)).

**Sıradanlıktan ne kurtarır?** Oyunun kendi eşyası. WEC araç numarasını, F1 uygulaması yüzü, Motorsport Manager takım rengini kullanıyor. Bizim eşyamız pist boyası ve yukarıdan görünen araba. Puan tablosu bir pist olabilir.

**Siyah-sarı nereden geliyor?** `C.board` (#111214) ile `C.boardInk` (#FFD21F). `Board` ve `Tag` bunları Garaj, Araç, Kadro, Lig kurma ve Canlı ekranlarında basıyor. Canlı kulede buna yirmi tane sarı orta lastik halkası ekleniyor. Lig sayfasının puan tablosu zaten beyaz.

---

# Şartname

Ölçüler ekranın yüzdesi. Örnek ekran dikeyde 393x852, yatayda 852x393 punto. "y" yukarıdan, "x" soldan.

## A. Yeni giriş akışı

Akış: **Açılış karesi → Işıklar → Takım seç → Sözleşme → Garaj → (ilk yarıştan sonra) Hesabı bağla.** Geri dönen oyuncu Işıklar'ı görmez, doğrudan garaj kapısı açılır.

### A0. Açılış karesi (işletim sistemi)

Bordo `#7E1226` zemin, ortada yukarıdan araba. Yazı yok. Araba sarı yerine marka renklerinde yeniden basılsın: gövde `#F3D9C9`, kanatlar `#7E1226`'nın açığı. Uygulama simgesindeki araba da aynı.

### A1. Işıklar (`basla.tsx`)

**Fikir.** Pit duvarının önündeyiz. Duvarın arkasında mühendis ve patron var, önünde bir araba kendi cebinde bekliyor. Üstte beş kırmızı ışık saniyede bir yanıyor; sönünce araba fırlıyor, sıradaki takım geliyor ve **bütün ekran o takımın rengine dönüyor.** On bir takım sırayla geçer. Oyunun ana fikri böylece ilk saniyede görünür.

**Dikey**

| Katman | Yer | İçerik | Hareket |
|---|---|---|---|
| Duvar | y 0-56, tam en | Takım rengi (`main`) | 600 ms'de yeni renge döner |
| Logo | y 8-17, x 4-92 | "Pit Wall" tek satır, Archivo geniş siyah, ızgara cebi içinde | Durur |
| Slogan | y 18-22 | "Takımını al. Her akşam 21.00'de yarış." | Durur |
| Işık köprüsü | y 25-32, tam en | Beş yuvarlak lamba, sağ altında geri sayım | Saniyede bir lamba yanar, 5'te hepsi söner |
| İnsanlar | y 34-54 | Selin x 8-34, patron x 66-92, belden yukarı, duvarın arkasında. Boy en çok %20 | Nefes, göz kırpma; ışık sönünce ikisi de arabaya bakar |
| Pit duvarı | y 52-58, tam en | Koyu takım rengi (`deep`), üstünde üç küçük monitör, dibinde kerb şeridi | Monitörlerde çubuklar kayar |
| Pist ve araba | y 56-77 | Asfalt, boyalı cep, tek kahraman araba, genişlik %96 | 450 ms'de sağdan çıkar, yenisi 650 ms'de soldan girer ve yere oturur |
| Takım adı | y 77-80 | "Erguvan Racing, İstanbul" | Arabayla değişir |
| Ana düğme | y 82-89, kenar 16 | "Takımını seç" | Basınca o an görünen takım seçili açılır |
| İkinciller | y 90-95 | "Kodum var" ve "Hesabım var" | Yok |

**Yatay**

| Katman | Yer | İçerik |
|---|---|---|
| Duvar | Tam ekran, y 0-62 | Takım rengi, iki uca kadar |
| Logo | x 8-42, y 8-28 | Tek satır, ızgara cebi içinde |
| Slogan | x 8-40, y 31-38 | Aynı cümle |
| Işık köprüsü | x 46-92, y 6-20 | Beş lamba, sağında geri sayım |
| İnsanlar | Selin x 60-72, patron x 76-88, y 24-60 | Duvarın arkasında, belden yukarı |
| Pit duvarı | Tam en, y 56-64 | Monitörler x 58-90 |
| Araba | x 8-62, y 40-94 | Cebinde, tek araba |
| Ana düğme | x 66-93, y 66-79 | "Takımını seç" |
| İkinciller | x 66-93, y 81-93 | "Kodum var", "Hesabım var" |

**Geri sayım metni.** Yarıştan önce "Bu akşamki yarışa 04:12:33". Yarış saatinde "Yarış şu an koşuluyor". Sonra "Yarınki yarışa". Açık liglerin varsayılan saati 21.00 olduğu için sunucuya sormadan hesaplanır.

**Canlı sayı.** "Bu akşam 214 takım sahibini bekliyor" gibi bir satır ancak gerçek sayıyla yazılır. `/league/open` şu an giriş istiyor; bunun için kimlik istemeyen küçük bir uç gerekir. O gelene kadar satır hiç görünmez.

**Kurallar**
- Arabaya dokunmak sıradaki takımı hemen getirir.
- "Hareketi azalt" açıksa döngü durur: tek araba, beş ışık yanık.
- Sahne hazır resimlerle kurulur (`CAR_STILL`, `Bust`, `Person`). 3B sayfa burada açılmaz, ilk kare gecikmez.
- Çevirince döngü sürer, baştan başlamaz.
- "Hesabım var": e-posta ve şifre, dikeyde alttan, yatayda sağdan açılan kâğıtta. "Şifremi unuttum" bağlantısı orada durur.
- "Kodum var": altı harf, sonra o ligin boş takımları.

### A2. Takım seç (`takim-sec.tsx`)

- Bugünkü ekran iyi, kalsın. Işıklar'da görünen takım seçili gelir.
- Zorluk sözünün yanına neden yaz: "Zor. Küçük bütçe, ama en çok jetonu bu takım getirir."
- **Yatay:** sol %54 takım rengi, araba ve ad; sağ %46 asfalt, 6+5 ızgara, altında sabit düğme.

### A3. Sözleşme (yeni, takım seçiminin üstünde kâğıt)

Akıştaki tek yazı alanı. Metin:

> **Sözleşme**
> Erguvan Racing, bu sezon patronun sensin.
> Patronun adı: [önerilen ad]
> Kayıt gerekmez, takımın bu telefonda durur.
> **[İmzala ve garaja gir]**

- Alan dolu gelir; sunucudaki ad havuzu (`identity/nicknamePool.ts`) bunun için uygun. Oyuncu isterse değiştirir.
- Basınca ad imza gibi çizilir (400 ms), misafir hesabı arkada açılır.
- **Yatay:** klavye ekranın yarısından çoğunu kapatır. Alan ile düğme aynı satırda, kâğıdın en üstünde durur.

### A4. Garaj kapısı (`index.tsx`)

"Garaj kapısı açılıyor" yazısı yerine kapının kendisi: takım renginde kepenk, altından ışık sızar, dibindeki kerb gerçek ilerlemeyi gösterir. Hazır olunca 500 ms'de kalkar. Üç saniyeyi geçerse Selin bir ipucu söyler. Hata metni bugünkü gibi kapının üstünde çıkar.

### A5. İlk dakika

1. Garajda tek iş: Selin "Ön kanat bekliyor. Tezgâha koyalım." der, düğme o işi açar.
2. İş başlayınca bildirim izni: "Bitince haber vereyim mi?" İlk açılışta sorulmaz.
3. **Deneme yarışı** önerilir (bkz. D). Akşamı beklemeden yarış hissi.
4. İlk gerçek sonuçtan sonra: "Takımın yalnız bu telefonda. Hesap aç, kaybolmasın." Kapatılabilir.

Hedefimiz (kaynaktan değil, kendi hedefimiz): uygulama açılışından garaja 45 saniye, ilk yarış hissine 2 dakika.

## B. Yatay kuralları

1. **Alan karar verir.** Kodda `wide = genişlik > yükseklik ve genişlik ≥ 560`. Buna tablet eklensin: genişlik 700 ve üstüyse dikeyde de iki sütun.
2. **Solda yol, ortada bakılacak, sağda yapılacak.** Sol menü 60 punto, ada tarafının boşluğu ayrıca.
3. **Tek ana düğme sağ altta, sabit.** 52 punto yüksek, kaydırmayla kaybolmaz (`Page` içindeki `foot`).
4. **Yükseklik bütçesi:** 393 puntodan alt çizgi (yaklaşık 21) ve düğme (64) çıkınca 300 kadar kalır. Tam en başlık şeridi yok; başlık sol duvarda.
5. **Genişliği doldurma, sütun ekle.** Satır uzamaz; yanına yeni bilgi gelir.
6. **Sahne kaybolmaz.** 3B sayfa çevirmede kapanmaz, yalnız boyutlanır. Kamera uzaklaşmak yerine kadrajı kaydırır.
7. **Durum korunur.** Çevirince sekme, kaydırma yeri, açık kâğıt, yazılan metin aynen kalır.
8. **Kâğıtlar sağdan** açılır: tam boy, en %46, en çok 400 punto. Sahne solda görünür kalır.
9. **Klavye:** yazı alanı üst %40'ta, düğme yanında.
10. **Yazı en az 11, metin en az 14 punto. Düğme en az 44.** Yalnız uzun tabloda satır 32'ye inebilir; aynı işin büyük bir yolu daha olmalı.
11. **Durum çubuğu** Canlı, Sonuç ve Işıklar'da gizli.
12. **Kısa mesajlar (toast)** yatayda sağ sütunun üstünde çıkar. Dikeyde de düzelsin: `iphone.jpg` içindeki Kadro ekranında mesaj "Çalıştır" düğmesini örtüyor.
13. **Deneme listesi:** ada solda, ada sağda, iPhone SE, en büyük Pro Max, iPad iki yön, Android üç düğmeli gezinme, iPad'de bölünmüş ekran.

### Ekran ekran yatay düzen

Yüzdeler menüden sonra kalan alanın payı.

| Dosya | Yatayda |
|---|---|
| `basla` | Tam ekran sahne; logo sol üst, araba sol alt, insanlar ve düğme sağda (A1) |
| `takim-sec` | Sol %54 araba ve ad, sağ %46 takım ızgarası, altında düğme |
| `avatar` | Sol %42 boydan karakter, sağda yüz seçenekleri dört sütun, düğme sağ altta |
| `ligler` | Sol %32 başlık ve boş yuva, sağda takımların iki sütun kart, altta "Kodla katıl" ve "Lig kur" yan yana |
| `lig-kur` | Sol %34 başlık ve canlı özet (saat, sezon, ücret), sağda alanlar iki sütun, ad en üstte |
| `garaj` | Sol %52 3B garaj ve insanlar, sağda geri sayım, Selin'in sözü, ana düğme, günün işleri |
| `arac` | Sol %52 3B araba, altında altı parça şeridi; sağda seçili parça, üç iş türü, "İşi başlat" sabit |
| `yaris` | Sol %42 pist çizgisi, hava ve geri sayım; sağda antrenman, ayar, strateji sekmeleri |
| `kadro` | Sol %48 iki yüz yan yana ve genel puanlar; sağda karşılıklı çubuklar, altta iki "Çalıştır" |
| `lig` | Sol %34 lig adı, sezon yolu, üç sekme alt alta; sağda 11 satır kaydırmasız (C) |
| `canli` | Sol 156 punto tam boy kule, ortada harita ve anlatım, sağ %30 iki sürücü üst üste, altlarında "Pite çağır" |
| `sonuc` | Sol %44 iki arabanın sonucu, sağda podyum, sonra nedenler ve para; "Bülteni oku" sağ altta |
| `bulten` | Sol %50 sunucular ve büyük haber, sağda öteki haberler |
| `pazar` | Sol %32 bütçe, süzgeç ve sekme; sağda liste, dokununca kâğıt sağdan açılır |
| `sponsor` | Sol %42 araba ve sekiz alan, sağda seçili alanın teklifleri |
| `tesis` | Sol %32 bütçe ve toplam gider, sağda tesisler iki sütun |
| `kasa` | Sol %36 büyük bakiye ve hafta grafiği, sağda gelir ve gider yan yana |
| `magaza` | Sol %50 jeton kuleleri ve fiyatlar, sağda bedava jeton, yuva, lig kurma |
| `kariyer` | Sol %42 karakter, düzey ve seri; sağda kupa dolabı, basamaklar |
| `ayarlar` | Sol %28 başlık, sağda ayarlar tek sütun, en çok 520 punto |
| `takim/[key]` | Sol %42 rakibin arabası kendi renginde; sağda parça karşılaştırması, casus düğmesi |

## C. Sıralama

### Renk: siyah-sarı yerine takımın gecesi

Koyu zeminler takım renginden üretilir. Sabit siyah kalkar.

| Ad | Formül | İş |
|---|---|---|
| `gece` | `blend(main, '#101116', 0.84)` | Canlı ekranın zemini |
| `gece2` | `blend(gece, '#FFFFFF', 0.06)` | Kule zemini |
| `levha` | `blend(main, '#0B0B0D', 0.62)` | Pit tabelası (eski `board`) |
| `plaka` | `blend(levha, '#FFFFFF', 0.08)` | Rakamın arkası |
| Rakam | `#FFFFFF` | Eski `#FFD21F` yerine |
| Takım çizgisi | `readable(primary, gece2, 3)` | Rakip renginin koyuda görünen hâli |
| Yükseldi, düştü (koyuda) | `#4FD08A`, `#FF8B7A` | Hep ▲ ▼ ve sayı ile |
| Yükseldi, düştü (açıkta) | `#0E7444`, `#C8321F` | Aynı |

Hesapladığım değerler. WCAG'de metin için en az 4,5, çizgi ve simge için en az 3 istenir:

| Takım | `gece2` | `levha` | Beyaz rakam / `plaka` | İkinci metin `#C3C6CC` / `gece2` | Kendi satır yazısı |
|---|---|---|---|---|---|
| Kestrel | #1D2B41 | #0B2B5B | 11,0 | 8,3 | 5,7 |
| Vespera | #312026 | #3D0F16 | 13,3 | 9,0 | 9,2 |
| Rheinwerk | #383A3E | #4D4F52 | 6,6 | 6,7 | 9,5 |
| Solaris | #413520 | #644508 | 7,1 | 7,0 | 8,6 |
| Nordlys | #1E353A | #0D4546 | 8,5 | 7,5 | 4,9 |
| Montclair | #2A3643 | #29475F | 7,7 | 7,2 | 6,2 |
| Albion | #1E2C2C | #0C2F22 | 11,4 | 8,5 | 6,5 |
| Kitsune | #402A25 | #632713 | 9,3 | 7,8 | 5,4 |
| Erguvan | #312433 | #3C1937 | 12,0 | 8,6 | 7,5 |
| Prairie | #202331 | #111731 | 14,2 | 9,1 | 13,1 |
| Jaguaré | #2E3A2B | #365022 | 7,2 | 7,0 | 6,0 |

- On biri de metinde 4,5'in üstünde. Oklar en kötü durumda 5,0.
- Rakip çizgisi ham renkle bazen görünmüyor (Prairie laciverdi koyuda 1,1). `readable` ile hepsi 3,0'a çıkıyor.
- Koyu takımlarda kendi satırın zemini kuleden zor ayrılıyor (Prairie 1,2). Bu yüzden kendi satırına ayrıca **beyaz ızgara cebi** çizilir.
- Kırmızı ve mavi lastik halkası beş takımda 3'ün biraz altında; halkaya da `readable(renk, gece2, 3)` uygulanır.

**Sarının kalan üç işi:** sarı bayrak ve güvenlik aracı, orta lastik, jeton. Başka yerde kullanılmaz. Solaris'in kendi rengi kehribar; o takımda sarı doğal olarak görünür.

### Puan durumu: "Puan pisti"

Her takım bir şerit. Araba, puanı kadar ileride durur; lider şeridin sonunda, puansızlar başlangıç çizgisinde. Tablo okunurken yarış görünür. Sezonun ilk günü herkes çizgide yan yana: bu da bir ızgara.

**Dikey** (satır 46, on bir satır 506 punto)

| Sıra | Değişim | Ad ve patron | Şerit | Puan |
|---|---|---|---|---|
| 26 | 26 | 104 | kalan | 44 |

- Şerit zemini rakibin renginin açığı (`blend('#FFFFFF', primary, 0.22)`), ucunda yukarıdan araba (genişlik 60).
- Araba yeri: `puan / liderin puanı × (şerit - 60)`. Lider sıfırsa hepsi başta.
- Değişim: son yarıştan önceki sırayla karşılaştırma. Veri var: `teams[].history` içindeki son yarışın puanı düşülüp yeniden sıralanır, sunucu işi yok.
- **Kendi satırın** 64 yüksek, dolu takım rengi, beyaz cep içinde.
- **Hedef çizgisi:** hedefin ilk 6 ise 6. ve 7. satır arasında boydan boya kerb çizgisi, sağında "Hedefin". Her satırdaki "Hedef 5" yazısı kalkar; başkasının hedefi takım sayfasında.
- Çizginin üstündeysen altta "Hedefte. 8 puan önde." Altındaysan "Hedefe 14 puan."
- İlk üç satırda sıra rakamı bir boy büyük. Altın, gümüş, bronz yok.
- Yeni sonuçla açılışta arabalar eski yerinden yeni yerine kayar (700 ms), sonra satırlar yer değiştirir. Yalnız bir kez.

**Yatay** (satır 32, on bir satır 352 punto, kaydırma yok)

- Sol %34 duvar: lig adı, sezon yolu, üç sekme alt alta, en altta "Arkadaşını çağır" ve kod.
- Sağ: sıra 26, değişim 26, ad 100 (patron adı aynı satırda, küçük), şerit yaklaşık 210, öndekine fark 42, puan 44.
- Satır 32 punto olduğu için takım sayfasına ikinci yol: satıra dokununca sağdan özet kâğıdı, içinde büyük "Takıma bak".

**Sürücüler sekmesi:** aynı şerit, araba yerine yüz (28) ve takım işareti. **Takvim:** dikeyde liste, yatayda üç sütun pist kartı; bugünün kartı cep içinde.

### Canlı kule (`canli.tsx`)

- Zemin `gece2`, tur sayacı `levha` üstünde beyaz.
- Yirmi iki satır hep görünür.
- Lastik: herkes için beyaz harf (Y, O, S, G, I). Renkli halka yalnız kendi iki arabanda, pitte olanda ve son iki turda lastik değiştirende. Sarı sütun böylece kaybolur, renk de haber olur.
- Fark: 1,00 saniyenin altında iki basamak, üstünde bir basamak.
- **Çekişme:** iki araç arası 1 saniyeden azsa satırların soluna köşeli bir bağ çizilir.
- Yer değiştiren satır 250 ms'de kayar, yanında ▲ ya da ▼ üç saniye kalır.
- Güvenlik aracı çıkınca yalnız üst bant sarı olur. Başka sarı olmadığı için uyarı gerçekten uyarır.

## D. Eksik ekranlar

Koddaki aramada bulamadıklarım, önem sırasıyla.

**Yayından önce şart**
1. **Hesabı sil.** Apple, hesap açtıran uygulamadan uygulama içinde silme ister; misafir hesapları da kapsar ([Apple 5.1.1(v)](https://developer.apple.com/support/offering-account-deletion-in-your-app/)). Ne ayarlarda ne sunucuda buldum.
2. **Gizlilik ve koşullar bağlantısı.** Ayarlarda yok.
3. **Şifremi unuttum.** Ne ekranda ne sunucuda var.
4. **Bağlantı yok, bakım, güncelleme gerekli.** Şimdi yalnız genel bir hata metni var.

**Oyunu tutan**
5. **Deneme yarışı.** Son beş tur, tek karar: pite gir ya da kal. Bir dakika, botlara karşı, ödülsüz. Yarış hesabı zaten `shared/src/race.ts` içinde.
6. **Hesabı bağla.** Misafir takımını telefonla birlikte kaybeder.
7. **Sen yokken.** Dönüşte tek ekran: yarışta ne oldu, hangi işler bitti, ne bekliyor.
8. **Sezon sonu töreni.** Şampiyon, jeton dökümü, "Kalıyorum". Şimdi "Sezon bitti" yazan kısa bir bölüm var.
9. **Lig duvarı.** Arkadaşlarla oynanan oyunda konuşacak yer yok. Serbest sohbet denetim ister; önce hazır sözler ve tepkiler.

**Derinlik**
10. **Boya atölyesi.** Motorsport Manager 3 ve 4 ile F1 Clash renk ve desen seçtiriyor. Jetonun "görünüm" harcaması belgede var, ekranı yok.
11. **Izgara yürüyüşü.** Sıralamadan yarışa kadar: kim nerede, rakibinin stratejisi.
12. **Yarış tekrarı.** Yarışı kaçıran beş dakikalık yayını sonradan izler.
13. **Açık ligler listesi.** Sunucuda `/league/open` var, uygulama kullanmıyor.
14. **Davet karşılama.** Paylaşılan kod bağlantı olsun, dokunan doğrudan o ligin takımlarına gelsin.
15. **Nasıl oynanır.** Beş kısa kart, ayarlardan açılır.

## Önerilen sıra

1. Renk belirteçleri (`gece`, `levha`, beyaz rakam). Küçük iş, bütün ekranları değiştirir.
2. Işıklar, iki yönde.
3. Puan pisti ve canlı kule.
4. Sözleşme ve garaj kapısı.
5. Hesap silme, gizlilik, şifre.
6. Deneme yarışı.
7. Kalan yatay düzenlerin gerçek telefonda denenmesi.

## Kaynaklar

**Apple:** [Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games), [Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls), [Layout](https://developer.apple.com/design/human-interface-guidelines/layout), [Launching](https://developer.apple.com/design/human-interface-guidelines/launching), [Loading](https://developer.apple.com/design/human-interface-guidelines/loading), [Managing accounts](https://developer.apple.com/design/human-interface-guidelines/managing-accounts), [Onboarding for Games](https://developer.apple.com/app-store/onboarding-for-games/), [Account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/)

**Android ve Google:** [Yön ve boyut](https://developer.android.com/develop/adaptive-apps/guides/app-orientation-aspect-ratio-resizability), [Oyunlarda büyük ekran](https://developer.android.com/games/develop/multiplatform/letterboxing), [İlk kullanım](https://android-developers.googleblog.com/2016/03/find-success-on-google-play-what-app.html)

**Expo ve React Native:** [ScreenOrientation](https://docs.expo.dev/versions/latest/sdk/screen-orientation/), [app.json](https://docs.expo.dev/versions/latest/config/app/), [Bottom tabs](https://reactnavigation.org/docs/bottom-tab-navigator/)

**Oyun görüntüleri:** [Brawl Stars](https://interfaceingame.com/games/brawl-stars/), [Clash Royale](https://interfaceingame.com/games/clash-royale/), [Motorsport Manager 3](https://apps.apple.com/us/app/motorsport-manager-mobile-3/id1346580540), [Motorsport Manager 4](https://apps.apple.com/us/app/motorsport-manager-4/id6449251957), [iGP Manager](https://apps.apple.com/us/app/igp-manager-26-formula-racing/id1214711127), [GT Manager](https://apps.apple.com/us/app/gt-manager/id1537951774), [F1 Clash](https://apps.apple.com/us/app/f1-clash/id1434561536), [OSM](https://apps.apple.com/us/app/online-soccer-manager-osm/id400201466), [Top Eleven](https://apps.apple.com/us/app/top-eleven-be-a-soccer-manager/id459035295), [Football Manager Mobile](https://apps.apple.com/us/app/football-manager-27-mobile/id6446123740), [Football Manager Touch](https://apps.apple.com/us/app/football-manager-27-touch/id1626267810), [Rocket League Sideswipe](https://apps.apple.com/us/app/rocket-league-sideswipe/id1549027048), [F1 uygulaması](https://apps.apple.com/us/app/formula-1/id835022598)

**Yazılar:** [Pokémon TCG Pocket incelemesi](https://m-s-y.com/en/app/review/pokepoke-review/), [Giriş ekranı tasarımı](https://bugnet.io/blog/how-to-design-a-games-title-screen), [Oyun girişleri](https://www.gameanalytics.com/blog/create-immersive-game-intros), [İki yönde oynatma](https://gameaccessibilityguidelines.com/allow-play-in-both-landscape-and-portrait/), [iGP forumu, dikey](https://igpmanager.com/forum-thread/21319), [iGP forumu, yatay](https://primary.igpmanager.com/forum-thread/61948), [Yayın grafikleri karşılaştırması](https://www.racefans.net/?p=478947), [F1 2026 kulesi](https://www.gpfans.com/en/f1-news/1078428/f1-2026-tv-broadcast-new-timing-tower-graphic/), [F1 uygulaması şikâyetleri](https://www.racefans.net/2018/09/07/cut-down-live-timing-screen-on-new-f1-app-provoke-complaints/), [WEC grafikleri](https://www.fiawec.com/en/news/new-tv-graphics-to-revolutionise-fia-wec-viewing-experience/8398), [Renksiz işaretler](https://it.rutgers.edu/digital-accessibility/accessible-web-content/non-color-indicators/), [Real Racing 3 kapanışı](https://traxion.gg/real-racing-3-to-be-delisted-after-12-years-servers-shutting-down-in-march-2026/), [F1 Mobile Racing kapanışı](https://racinggames.gg/f1/f1-mobile-racing-will-shut-down-in-2024)
