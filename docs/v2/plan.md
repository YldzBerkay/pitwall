# Plan haritası

30 Aralık 2026. Dayanakları: [geliştirme sistemleri](arastirma-gelistirme.md) (F1 Manager, Motorsport Manager, iGP, GPRO, F1 Clash, Top Eleven, OSM, Hattrick), [giriş ve yatay ekranlar](arastirma-ekranlar.md), [OSM](arastirma-osm.md), [2026 F1](arastirma-f1-2026.md), [gelir](arastirma-gelir.md).

## 1. Hangi oyundan ne aldık

| Sistem | Kaynak | Bizdeki hali | Durum |
|---|---|---|---|
| Parçaya yön verme | F1 Manager odak sürgüleri, Motorsport Manager | Her işte iki karakterden biri. Bir yanda kazanılan öteki yanda kaybedilir, önündeki beş pist cevabı söyler | Bitti |
| Yeni parçanın güveni | Motorsport Manager dayanıklılık | Yeni parça kolay bozulur, yarış ve parça denemesi güveni geri getirir | Bitti |
| Motor havuzu | Gerçek F1, F1 Manager, GPRO | Araç başına 3 motor. Fazlası 10 sıra ceza. Her sabahki "onar" düğmesi kalktı | Bitti |
| Gelecek sezona çalışmak | F1 Manager araştırması, Motorsport Manager devri | Bir tezgâh bu sezondan çalar, kışın seviye olur. Sezon ortasında hangi parçanın sıfırlanacağı açıklanır | Bitti |
| Gri alan ve itiraz | Motorsport Manager riskli parçaları | Çok getirir, üç yarış yakalanabilir. Rakip itiraz edebilir. Yarış sonucu asla geri alınmaz | Bitti |
| Rakip sisi | OSM casusu | Rakibin sayıları gizli, yalnız evre ve kelime görünür. Casus üç yarış açar, perde korur | Bitti |
| Tasarım şefinin imzası | iGP, Motorsport Manager | Her şefin iki güçlü, bir zayıf parçası | Bitti |
| Günün kararı | Motorsport Manager ikilemleri | On yedi küçük olay, iki cevap | Bitti |
| Düello | Dönem rakipleri | Oyundan çıkarıldı (30 Aralık 2026) | Kalktı |
| Teklif ve takas | Top Eleven pazarlığı | Rakibin sürücüsüne para ya da sürücü öner | Bitti |
| Kural oylaması | F1 Manager, gerçek F1 komisyonu | Sezonda üç oylama, sekiz kural. İnsanın oyu iki, botunki bir | Bitti |
| Telsiz | OSM hazır mesajları | Yirmi hazır söz. Serbest yazı yok, denetim gerekmez | Bitti |
| Pist kiti | F1 Manager, F1 Clash | Bir yarışlık küçük avantaj. Ölçümde sıralamayı değiştirmiyor | Sonra |
| Dürtme bildirimi, ortak seri | Top Eleven | Sunucudan anlık bildirim ister | Sonra |

**Bilerek almadıklarımız:** kasa ve kart, yarıştan sonra sıra silme, on iki sürgülü tasarım ekranı, oyuncunun oyuncuya parça satması. Gerekçeleri araştırmada.

## 2. Unity kararı: şimdi değil

| Soru | Bulgu |
|---|---|
| Unity'nin çok oyunculu paketleri işimize yarar mı? | Hayır. Onlar aynı anda çevrimiçi oyuncuların hareketini eşler. Bizde herkes günün başka saatinde girer, ligi sunucudaki tek saat yürütür. O sunucu hazır ve on bir hesapla test edildi |
| Performans için gerekir mi? | Kasmanın sebebi React Native değil, sahnenin kendisiydi. Araba her karede 198 parça halinde çiziliyordu, şimdi 7. Rakamlar aşağıda |
| Ne kaybederdik? | Yirmiden fazla ekran, reklam, satın alma, bildirim ve hesap kodu yeniden yazılırdı |
| Bu makinede hazır mı? | Unity 6000.7 kurulu, iPhone ve Android modülleri değil. Boş disk 8 GB civarında |

**Ne zaman yeniden konuşuruz:** yarışı kuş bakışı harita yerine gerçek zamanlı 3B izletmek istersek. O gün yalnız yarış sahnesi Unity ile yapılıp bu uygulamanın içine konabilir, geri kalanı taşımak gerekmez.

| Sahne, sürüklerken | Kare başına çizim | Üçgen |
|---|---|---|
| Stüdyo | 198 → 7 | 179 bin → 99 bin |
| Garaj | 256 → 10 | 213 bin → 121 bin |
| Yağmurlu pist | 263 → 16 | 820 bin → 134 bin |

Parmakla döndürme de ayrıldı: yana kaydırmak yalnız döndürür, yukarı aşağı kaydırmak yalnız bakış yüksekliğini değiştirir. Eskiden düz bir yatay hareket kamerayı tepeye tırmandırıyordu.

iPhone simülatöründe, yayın derlemesiyle ölçüldü: araba dönerken ekran saniyede 60 kez değişiyor, atlanan kare yok. Garajda kimse dokunmazken pil için bilerek 30 kareye iner.

Bilinen sınır: iPhone'da web görünümü saniyede en çok 60 kare çizer, 120 Hz ekranda da. Gerçek telefonda ölçülmedi.

## 3. Denge

`sh shared/sim/all.sh 8` ile ölçülür. On bot, bir oyuncu, 18 yarış.

| Takım ve oyuncu | Sezon sonu |
|---|---|
| Jaguaré (en zayıf), günde dört giriş | 5,3. sıra, ilk galibiyet ortalama 7. yarış, hedef her sezon tuttu |
| Jaguaré, günde iki üç giriş | 7,0, hedef altı sezonun beşinde tuttu |
| Jaguaré, günde bir giriş | 10,5 |
| Kitsune (sondan ikinci), iki üç giriş | 5,0 |
| Jaguaré, ödeyen | Ödemeyenle arası yarım sıradan az |
| Montclair (orta), iki üç giriş | 2,0; bir giriş 7,3 |
| Kestrel (en güçlü), iki üç giriş | Şampiyon: bu koltuk kolay mod. Bir giriş 3,2 |

Botlar kendi aralarında sezonda ortalama 6,8 farklı kazanan çıkarır, yarış başına 2,8 araç yarış dışı kalır. Yağmur kararını her pit duvarı kendi verir: duruşlar üç beş tura yayılır.

Altı sezonluk ölçümler, yani bir iki onluk oynar. Aynı sıra zayıf takımda daha çok jeton eder: Kestrel'le şampiyonluk 139, Jaguaré'yle altıncılık 140.

## 4. Kötüye kullanmaya karşı

- İki arkadaş aynı sürücüyü ucuza alıp pahalıya satarak birinin kasasını dolduramaz: fiyat değerin %90-115'i, bir çift sezonda bir kez, giden sürücü geri dönmez.
- İtirazın ödülü para değil kariyer puanı.
- E-postayı bilen biri artık o e-postayla açılmış hesaba şifre ekleyip giremez.
- Aynı ağdan saatte en çok 60 misafir hesabı. Adres kaydedilmez, yalnız bellekte anahtarlı iz durur.

## 5. Nasıl sınandı

- Çekirdek: 53 test. Yarış, ekonomi, padok sistemleri, on bir kişinin rastgele oynadığı sezon, denge sınırları.
- Sunucu: 238 test. On bir gerçek hesap aynı ligde iki sezon oynar.
- Telefon (iPhone 16 simülatörü, dikey ve yatay): giriş, deneme yarışı, takım, sözleşme, garaj, araç, antrenman, canlı yarış, sonuç, sezon töreni, ikinci sezon, ayarlar, hesap silme.
- İki cihaz: telefondaki oyuncu lig koduyla girdi, tarayıcıdakine meydan okudu, o kabul etti, ikisi aynı yarışı aynı anda izledi ve telsizden konuştu. [Ekran](ekranlar/iki-oyuncu.jpg), [bütün ekranlar](ekranlar/telefon.jpg).

Denenmeyenler: gerçek iPhone, Android, gerçek satın alma ve reklam, sunucunun internetteki hâli.

## 6. Sırada ne var

**Yayından önce şart:** AdMob ve mağaza kimlikleri, sunucunun yayına alınması, gizlilik metninin web sayfası, şifremi unuttum (e-posta gönderimi ister), gerçek iPhone ve Android denemesi.

**Sonra:** pist kiti, anlık bildirim ve dürtme, boya atölyesi, yarış tekrarı, serbest karakter düzenleme.

## 7. 30 Aralık 2026 değişiklikleri

- [Ekonomi](arastirma-ekonomi.md): başlangıç parası, sponsor, sonraki sezonlar, boş kalan mekanikler.
- [16 oyuncuyla sezon denemesi ve taktiğin payı](sezon-denemesi-16.md).
- [Sesler ve titreşim](sesler.md), [yazı dili](yazi-dili.md).
- Motor: sürücü başına 2, 3 ya da 4 hak (10, 18, 24 yarış). Fazlası 10 sıra ceza, sonrakiler 5.
- [Sürücü tarzları ve gerçek F1 ile karşılaştırma](surucu-tarzlari.md).
- [Reklam denetimi ve yayın listesi](reklam.md).
- [Sunucu ve TestFlight](yayin.md).
- [İsim araştırması](isim.md).
