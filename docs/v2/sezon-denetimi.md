# Sezon denetimi ve yapay rakipler (30.12.2026)

18 lig üçer sezon baştan sona oynatıldı, saat her ilerlediğinde kurallar denetlendi. 12 ligde de rastgele hamleler denendi. Bir sezon ayrıca ekranda tek tek yarışılarak bitirildi, kışa ve ikinci sezona geçildi. "Oyuncular" yazılmış davranışlardır, gerçek insan değildir.

## Bulunan ve düzeltilen hatalar

Her birinin tekrarını `shared/test/audit.test.ts` ve `market.test.ts` yakalar.

1. Pazar ikinci sezonda donuyordu: geçen yılın isimleri kalıyor, günde 7 yerine 1 yeni isim geliyordu.
2. Uydurma bir takım adı içeren istek ("constructor") bir ligi kalıcı olarak durdurabiliyordu. Uygulama bunu göndermez, kötü niyetli biri gönderebilirdi.
3. Yarıştan hemen önce başlatılan ucuz onarım, yarıştaki kazayı siliyordu. Artık onarım durur, parası geri gelir.
4. Para bekleyen sıradaki iş, para gelince başlamıyordu. En üst seviyeye varan parça da sıranın geri kalanını tıkıyordu.
5. Ana düğme yapılamayacak iş öneriyordu: parasızken motor ve antrenman, sakatken antrenman.
6. Son yarıştan sonra ödemeyen reklam öneriliyordu.
7. Sıralama ile bayrak arasında satılan sürücü o yarışın puanını kaybediyordu.
8. Takımsız sakat sürücü kışa kadar iyileşmiyordu.
9. Kışın pazar, alınamayan sürücüleri gösteriyordu.
10. Beyaz ikinci renkli takımlarda cevap düğmeleri görünmüyordu.
11. Ufaklar: ayar bilgisi veren cevaplar ayar aralığını daraltmıyordu, günün sorusu bir haftada geri geliyordu, geri sayım 18 saniye erken bitiyordu, "McCready'in" gibi ekler yanlıştı, eşit puanda "0 puan var" yazıyordu, akşam açılan sezon ilk yarışı atlıyordu.

## Rakipler

Bir oyunculu 18 lig, üç sezon, 18 yarışlık takvim:

| | Önce | Şimdi |
|---|---|---|
| Sana gelen meydan okuma (sezon başına) | 0 | 5 |
| Sana gelen sürücü teklifi | 0,2 | ilk sezon 8, sonra 4 ve 2 |
| Sana söylenen söz | 2 | 22 |
| Favorinin şampiyon olması | %65, %18, %20 | %56, %17, %6 |
| Boş duran tezgâh | %46-66 | %50 |

- Her takımın adı, yüzü ve huyu olan bir patronu var; her oyuncunun bir rakibi olur.
- Her takımın iyi ve kötü yılları var. Liderin arkasındakiler, yetişme şansı varken daha çok çalışır.
- Rakipler insanla aynı kapıdan hamle yapar, gizli avantajları yok, hiç batmadılar.
- Motorları artık sezona yayıyorlar.

En kötü takımda (Jaguaré) günde üç kez girip yalnızca ana düğmeye basan biri: önce 10,5. sıra ve on sezonda sıfır hedef. Şimdi 8,6. sıra, sekiz sezonun beşinde hedef tuttu. Fark, düğmenin reklam almayı, sıraya iş koymayı ve sıradaki pistlere yarayan parçayı önermesinden geliyor.

## Hâlâ zayıf

- Tezgâhlarının yarısı boş duruyor. Doldurmak onları güçlendirir ve acemiyi ezer; önce gerçek oyuncuyla denenmeli.
- Aynı 44 sürücü her sezon bir yaş alıyor. Beşinci sezonda 21 yaşında kimse kalmıyor. Kışın emeklilik ve yeni genç sürücüler gerekiyor (yeni yüzler de).
- Yalnızca düğmeye basan kişinin ikinci sezonu zor: hedefi sekizde iki tuttu.
