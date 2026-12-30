# F1 2026 araştırması: araç, geliştirme, yarış modeli

Tarih: 30 Aralık 2026. Sezon bitti (23 yarış, 6 sprint).
**Bu dosyadaki gerçek isimler yalnızca iç referanstır. Oyuna girmeyecek (bkz. §9).**

Etiketler: **[D]** kaynaktan doğrulandı · **[H]** ham veriden bu araştırmada hesaplandı ([Jolpica/Ergast API](https://api.jolpi.ca/ergast/f1/2026/): sonuç, sıralama, pit, tur süreleri) · **[Z]** zayıf/tek kaynak veya kaynaklar çelişiyor · **[T]** tasarım önerisi/tahmin, gerçek veri değil.

---

## 1. 2026 aracı

### 1.1 Boyut, ağırlık, lastik

| Özellik | 2025 | 2026 | Not |
|---|---|---|---|
| Dingil mesafesi (azami) | 3600 mm | **3400 mm** | [D] [F1](https://www.formula1.com/en/latest/article/from-smaller-cars-to-a-bigger-budget-cap-12-rule-changes-you-need-to-know-about-in.56uUTFhB0z5j3iZfhC0rGP) |
| Genişlik | 2000 mm | **1900 mm** | [D] [Wiki](https://en.wikipedia.org/wiki/2026_Formula_One_World_Championship) |
| Taban genişliği | | -100 mm (F1.com) / -150 mm (The Race) | [Z] [The Race](https://www.the-race.com/formula-1/f1-2026-new-car-rules-explained/) |
| Ön kanat genişliği | | -100 mm | [D] aynı |
| Asgari ağırlık | 800 kg | **768 kg** (722 araç+pilot + 46 lastik) | [D] [F1](https://www.formula1.com/en/latest/article/2026-regulations-explained-all-you-need-to-know-about-f1s-new-aerodynamics.7IAt0auc32UkCEFE5ypkTB.7IAt0auc32UkCEFE5ypkTB); The Race 770 yazıyor [Z] |
| Jant | 18" | 18" | [D] [MotorSport](https://www.motorsportmagazine.com/articles/single-seaters/f1/how-the-f1-chassis-is-changing-under-2026-regulations) |
| Ön lastik (genişlik / çap) | 305 / 720 | **280 / 705 mm** | [D] [Mercedes](https://www.mercedesamgf1.com/news/what-are-the-tyre-options-for-the-2026-british-gp) |
| Arka lastik (genişlik / çap) | 405 / 720 | **375 / 710 mm** | [D] aynı |
| Kuru hamurlar | C1–C6 | **C1–C5** | [D] [Pirelli](https://press.pirelli.com/the-range-of-compounds-for-the-2026-season-has-been-set/) |
| Downforce / sürükleme | | yaklaşık -%30 / -%55 | [D] hedef değer, [MotorSport](https://www.motorsportmagazine.com/articles/single-seaters/f1/how-the-f1-chassis-is-changing-under-2026-regulations) |

Uzunluk ve yükseklik doğrulanamadı. 3D için öneri: uzunluk ~5,4 m, roll hoop yüksekliği ~0,95 m [T].

### 1.2 Aktif aero ve güç modları

Kaynak: [F1 terimler](https://www.formula1.com/en/latest/article/explained-the-new-key-terms-for-formula-1s-new-for-2026-rules.3T5BU6TC9quGcIpGzoWkY0), [12 kural](https://www.formula1.com/en/latest/article/from-smaller-cars-to-a-bigger-budget-cap-12-rule-changes-you-need-to-know-about-in.56uUTFhB0z5j3iZfhC0rGP), [The Race PU](https://www.the-race.com/formula-1/f1-2026-new-power-unit-engine-rules-explained/).

| Mod | Ne yapar | Ne zaman |
|---|---|---|
| **Corner Mode** | Ön+arka kanat kapalı, yüksek downforce | Virajlarda (varsayılan) |
| **Straight Mode** | Ön üst flaplar iner, arka üst eleman açılır | Her tur, herkes, işaretli "SM" bölgelerinde |
| **Kısmi Straight Mode** | Yalnız ön kanat açılır, bölge daha geç başlar | Race control "düşük tutuş" derse |
| **Overtake Mode** | Ek +0,5 MJ geri kazanım + ek güç profili; DRS'in yerine | Tespit noktasında (nominal son viraj) öndekine <1 sn ise, **sonraki tur boyunca** |
| **Boost** | Direksiyon tuşu; bataryayı hücum/savunma için harcar | İstenen yerde, batarya varsa |
| **Recharge** | Frenaj, kısmi gaz, lift-off, "super clipping" (tam gazda şarj) | Çoğu otomatik. Lift-off recharge aktif aeroyu kapatır |

### 1.3 Güç ünitesi ve yakıt

| Kalem | Değer |
|---|---|
| Motor | 1.6 V6 turbo hibrit, MGU-H kaldırıldı [D] |
| ICE / MGU-K | **~400 kW / 350 kW** (yaklaşık 53:47) [D] [Wiki](https://en.wikipedia.org/wiki/2026_Formula_One_World_Championship) |
| Tur başı geri kazanım | 2025'teki 4 MJ'ün iki katından fazla [D]. Sıralama limiti Miami'den itibaren 8→7 MJ [D] (Wiki) |
| Sezon içi düzeltme (Miami) | Super clipping limiti 250→350 kW, amaç tur başı 2–4 sn'ye indirmek [D] (Wiki) |
| Yakıt | %100 sürdürülebilir; akış enerjiyle sınırlı: **3000 MJ/sa** (~70 kg/sa) [D] [F1Chronicle](https://f1chronicle.com/f1-fuel-flow-2026-explained) |
| Yarışta yakıt | hedef **~70 kg** [Z] [F1](https://www.formula1.com/en/latest/article/more-efficient-less-fuel-and-carbon-net-zero-7-things-you-need-to-know-about.ZhtzvU3cPCv8QO7jtFxQR) |

**Sezonluk parça hakkı, pilot başına, 2026** ([F1](https://www.formula1.com/en/latest/article/the-beginners-guide-to-f1-power-unit-penalties.2TSy7BFgEvdNLojGLWS3F1), [RN365](https://racingnews365.com/f1-2026-engine-rules-and-penalties-explained)):

| ICE | Turbo | Egzoz | MGU-K | Enerji deposu | Kontrol elektroniği | Yardımcılar (ANC) |
|---|---|---|---|---|---|---|
| 4 | 4 | 4 | 3 | 3 | 3 | 5 veya 6 [Z] |

Aşım cezası: ilk fazla parça 10 grid, sonrakiler +5 [D].

### 1.4 3D model parça listesi (önden arkaya)

1. **Ön kanat:** sade, daha az elemanlı; ana düzlem sabit, üst flaplar hareketli; detaylı endplate + footplate [D].
2. **Burun:** dar, iki aşamalı darbe yapısı, kanada pilonlarla bağlı [D].
3. **Ön lastikler + jant kapakları:** 280 mm. Lastik üstü "kaş" kanatçıkları **YOK** [D].
4. **Fren kanalları, ön süspansiyon** (çubuk kollar; push/pull-rod takıma göre) [T].
5. **Ön teker arkasında kontrol panoları ("bargeboard", in-wash):** 2026'nın imza parçası; hava içeri yönlenir [D] [F1 rehber](https://www.formula1.com/en/latest/article/the-beginners-guide-to-the-2026-regulations.6j0tS0hrHG2T01tpmK6XYz.).
6. **Monokok, kokpit, halo, aynalar, direksiyon, kask.**
7. **Yan durum ışıkları** (ERS durumu) [Z] [F1](https://www.formula1.com/en/latest/article/explained-what-do-the-new-lights-on-f1-cars-mean.2W9KyVqIpHgZAvKqJXxAEM).
8. **Sidepod:** giriş ağzı, alttan oyuk, üstte "su kaydırağı" kanalı; taban desteği (floor stay) aero parçası gibi şekillendirilebiliyor [D] [The Race](https://www.the-race.com/formula-1/what-ferrari-is-changing-biggest-f1-2026-upgrade/).
9. **Taban:** düz tabana yakın, Venturi tünelleri yok; belirgin taban kenarı [D].
10. **Airbox / roll hoop** (20G yük) ve kamera; motor kapağı (shark fin opsiyonel [T]).
11. **Arka süspansiyon, tek egzoz, büyük difüzör** [D].
12. **Arka darbe yapısı + yağmur ışığı.**
13. **Arka kanat:** hareketli üst eleman, endplate ışıkları; **beam wing YOK** [D]. Takıma özel: Ferrari/Red Bull'un açılınca ters dönen "Macarena" kanadı [D] [Wiki SF-26](https://en.wikipedia.org/wiki/Ferrari_SF-26).
14. **Arka lastikler:** 375 mm.

---

## 2. Geliştirme: gerçek 2026

### 2.1 Para ve rüzgar tüneli

- Takım maliyet tavanı **$215M** (2025: $135M + enflasyon), PU üreticisi tavanı **$130M** [D] [F1](https://www.formula1.com/en/latest/article/from-smaller-cars-to-a-bigger-budget-cap-12-rule-changes-you-need-to-know-about-in.56uUTFhB0z5j3iZfhC0rGP). Pilot maaşı, en yüksek 3 maaş, pazarlama, seyahat tavan dışı.
- **ATR** (aero test kısıtı): sezon ikiye bölünür. İlk yarı önceki yılın sıralamasına, ikinci yarı 30 Haziran'daki sıralamaya göre ([FIA Section F](https://api.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_f_operational_-_iss_09_-_2026-06-25.pdf), [RN365](https://racingnews365.com/f1-2026-teams-wind-tunnel-time)).

| Sıra | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 | P9 | P10+ / yeni |
|---|---|---|---|---|---|---|---|---|---|---|
| % | 70 | 75 | 80 | 85 | 90 | 95 | **100** | 105 | 110 | 115 |
| Tünel koşusu | 224 | 240 | 256 | 272 | 288 | 304 | 320 | 336 | 352 | 368 |
| CFD | 1400 | 1500 | 1600 | 1700 | 1800 | 1900 | 2000 | 2100 | 2200 | 2300 |

### 2.2 ADUO: motor telafi sistemi (oyun için ideal "catch-up")

[FIA](https://www.fia.com/news/power-ups-how-f1s-additional-development-upgrade-opportunities-will-be-applied-and-whats), [F1](https://www.formula1.com/en/latest/article/explained-what-is-f1s-aduo-engine-upgrade-system-and-how-will-it-work.2A67N47ntcdQbKhHOd7GdD)

- Sezonda 3 ölçüm dönemi (2026: yarış 1–5, 6–11, 12–18). FIA her üreticinin ICE performans endeksini ölçer.
- En iyinin %2–4 gerisinde: bu yıl 1 + seneye 1 upgrade. %4+: bu yıl 2 + seneye 2. Upgrade sonraki yarıştan takılabilir.
- 2026 sonucu: en iyi ICE **Red Bull Powertrains** (hak yok); Mercedes %2–4 bandında; Ferrari, Honda, Audi de hak kazandı. Kullanım: Audi Barcelona, Ferrari Avusturya ([sönük debut](https://the-race.com/formula-1/ferrari-weaknesses-exposed-f1-engine-upgrade-debut-race/)), Honda Zandvoort [Z] (Ferrari ve Honda 2 hakkı da kullandı, bandları kesin değil).

### 2.3 Gelen paketler (kronoloji)

| Aşama | Yarış | Takım | Paket | Kazanç / sonuç |
|---|---|---|---|---|
| Test | Bahreyn | Ferrari | Egzoz arkası kanatçık, dönen arka kanat | A-spec'ten geçiş ([Wiki](https://en.wikipedia.org/wiki/Ferrari_SF-26)) |
| Erken (Nisan arası sonrası) | Miami (R4) | Ferrari | 11 parça: taban, taban kenarı, difüzör, arka kanat, endplate, süspansiyon kaplamaları | ölçüm yayınlanmadı |
| | Miami | McLaren | ~7 parça, yeni taban (1. kısım) | sprint pole + galibiyet ([Wiki](https://en.wikipedia.org/wiki/McLaren_MCL40)) |
| | Miami | Red Bull | büyük paket | "altı onda" iddiası [Z] |
| | Kanada (R5) | Mercedes | ilk büyük paket; McLaren 2. kısım | **~0,3 sn** söylentisi [Z] ([GPFans](https://www.gpfans.com/en/f1-news/1083670/f1-mercedes-upgrades-2026-canadian-grand-prix-ferrari-race-starts/)) |
| Orta | Barcelona (R7) | Ferrari; Audi (ICE+turbo) | büyük aero | lansmanda ~0,2, yarış sonrası tahmin ~0,6 [Z] ([ScuderiaFans](https://scuderiafans.com/how-ferrari-unlocked-six-tenths-of-pace-with-a-major-sf-26-upgrade-package/)) |
| | Avusturya (R8) | Red Bull; Ferrari (motor) | Miami'den büyük paket | motor beklentinin altında ([F1](https://www.formula1.com/en/latest/article/why-the-2026-development-race-shows-f1-teams-are-operating-at-a-level-never-seen-before.3z4PkgtUazOWrJ8ESuzsmo)) |
| | Britanya (R9) | Ferrari | eski taban konseptine **geri dönüş** [Z] | |
| Yaz büyük paketi | Macaristan (R11) | Aston Martin | **B-spec:** yeni şasi, burun, ön kanat, taban, difüzör, kaporta ([liste](https://www.motorsportweek.com/2026/07/24/aston-martin-f1-upgrades/)) | sıralama farkı %4,3→%3,1 [H] |
| | Macaristan | McLaren; Red Bull | 5 parça; Macarena kanat geri, yeni difüzör | McLaren pole + 15 sn farkla galibiyet |
| | Hollanda (R12) | Honda | motor upgrade | |
| Geç | Bakü (R15) | Red Bull (son büyük), Williams (yeni taban+şasi), Audi | [The Race](https://www.the-race.com/formula-1/f1-2026-upgrade-spend-tier-list-revealed-surprise-leader/), [Autosport](https://www.autosport.com/f1/news/red-bull-wont-deliver-any-more-major-f1-car-upgrades-in-2026/10858535/) | Red Bull sonraki 9 yarışta 8 podyum, 5 galibiyet ([kaynak](https://blog.f1livepulse.com/red-bull-baku-upgrade-chassis-turnaround-2026)) |
| | Sepang/Singapur (R16–17) | Mercedes | büyük fabrika paketi | **tutmadı**; iki araç farklı spec, eski spec hızlı ([Yahoo](https://sports.yahoo.com/articles/mercedes-boss-admits-team-baffled-082904045.html)) |
| | ABD (R18) | Ferrari | sezonun en büyük taban paketi | ([The Race](https://www.the-race.com/formula-1/ferrari-f1-2026-us-gp-biggest-upgrade-revealed/)) |
| Kapanış | R19–23 | | yalnız küçük/pist özel; bütçe 2027'ye | |

Yarış yarış tam parça listesi: [formula1dashboard](https://app.formula1dashboard.com/tech-updates/) (burada taranmadı).

### 2.4 Sayılarla geliştirme

[The Race analizi](https://grandepremio.com/en/f1/f1-2026-upgrades-ranking-ferrari-leads-while-mercedes-falls-to-last/) (Eylül başı itibarıyla, sezon sonu değil):

| Takım | Performans parçası | Tahmini harcama (lider=100) |
|---|---|---|
| Ferrari | 36 (toplam 40) | ~90 |
| Aston Martin | 33 | 100 |
| McLaren | 30 | ~85 |
| Alpine | 29 | ~70 |
| Cadillac / Haas | 27 / 27 | ~50 |
| Red Bull / Racing Bulls | 25 / 25 | ~90 / ~60 |
| Mercedes | 19 | ~55 |
| Audi | 19 | ~70 |
| Williams | 16 | ~50 |

- Mercedes farkını kapatma (ilk→son yarış): McLaren 0,59 sn, Red Bull 0,53 sn, Ferrari 0,00 (40 parçaya rağmen) [Z] ([analiz](https://scuderiafans.com/2026-f1-development-analysis-why-ferrari-fell-behind-as-red-bull-closed-the-gap-to-mercedes/)).
- **Tutmayan paket:** yayınlanmış bir oran yok. Belgeli örnekler: McLaren ve Williams ön kanatları hemen kazanç vermedi (korelasyon sorunu, [The Race](https://www.the-race.com/formula-1/why-f1s-upgrade-war-is-so-unusual-in-2026/)); Mercedes Sepang; Ferrari taban geri dönüşü; Red Bull Macarena kanadını güvenlik yüzünden söküp geri taktı.

### 2.5 Oyun için "upgrade fazları" [T]

| Faz | Gerçek karşılığı | Paket başı tur kazancı | Tutmama / kısmi olasılığı |
|---|---|---|---|
| 0 Lansman speci (R1–3) | fark en büyük, güvenilirlik kötü | | |
| 1 Erken paket (R4–6) | 1 büyük + ufaklar | 0,15–0,35 sn | %20 |
| 2 Orta (R7–9) | motor telafisi açılır | 0,10–0,25 sn | %20 |
| 3 Yaz büyük paketi (R10–12) | B-spec: bütçe sakla, büyük sıçra | 0,3–0,8 sn | %30 |
| 4 Geç (R15–18) | son büyük paket vs gelecek yıl | 0,15–0,4 sn | %20 |
| 5 Kapanış (R19+) | küçük parçalar, kaynak seneye | 0–0,1 sn | %10 |

Parça grupları: ön kanat, ön süspansiyon/fren kanalı, taban, difüzör, sidepod/kaporta, arka kanat, ağırlık azaltma (şasi), motor (telafi hakkı ile), güvenilirlik.

---

## 3. Sezon sonu ve güç dengesi

### 3.1 Takımlar [H] (puanlar ve galibiyet Jolpica; sıralama farkı = takımın en iyi aracının pole'a % farkı, medyan)

| P | Takım (motor) | Puan | Galibiyet | Sezon | R1–3 | R4–8 | R9–13 | R14–18 | R19–23 | Tamamlayamama |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Mercedes | 736 | 13 | 0,00 | 0,00 | 0,00 | 0,07 | 0,01 | 0,00 | %9 |
| 2 | Ferrari | 545 | 2 | 0,36 | 0,59 | 0,36 | 0,27 | 0,21 | 1,22 | %9 |
| 3 | Red Bull | 485 | 5 | 0,45 | 1,02 | 0,45 | 0,64 | 0,15 | 0,27 | %13 |
| 4 | McLaren (Merc) | 484 | 3 | 0,43 | 0,53 | 0,44 | 0,22 | 0,54 | 0,37 | %15 |
| 5 | Racing Bulls | 116 | 0 | 1,33 | 1,85 | 1,27 | 1,35 | 1,33 | 0,83 | %13 |
| 6 | Alpine (Merc) | 89 | 0 | 1,48 | 1,03 | 1,63 | 2,04 | 1,18 | 1,44 | %11 |
| 7 | Haas (Ferrari) | 32 | 0 | 2,19 | 1,72 | 2,29 | 2,71 | 2,12 | 2,05 | %15 |
| 8 | Audi | 29 | 0 | 1,54 | 1,40 | 1,80 | 1,29 | 1,54 | 1,67 | %15 |
| 9 | Williams (Merc) | 16 | 0 | 2,51 | 2,45 | 2,41 | 2,78 | 2,52 | 2,51 | %24 |
| 10 | Aston Martin (Honda) | 7 | 0 | 3,74 | 4,36 | 4,58 | 4,11 | 3,12 | 3,13 | %50 |
| 11 | Cadillac (Ferrari) | 0 | 0 | 3,86 | 3,86 | 3,93 | 3,54 | 4,03 | 3,72 | %39 |

90 sn'lik turda %1 = 0,9 sn. Sezonun yapısı: 4 üst takım (0–0,5%), orta grup (1,3–2,5%), 2 arka takım (~3,8%).

### 3.2 Pilotlar

| P | Pilot | Puan | G | P | Pilot | Puan | G |
|---|---|---|---|---|---|---|---|
| 1 | Antonelli | 442 | 10 | 6 | Leclerc | 262 | 1 |
| 2 | Verstappen | 341 | 5 | 7 | Piastri | 200 | 0 |
| 3 | Russell | 294 | 3 | 8 | Hadjar | 130 | 0 |
| 4 | Norris | 284 | 3 | 9 | Lawson | 91 | 0 |
| 5 | Hamilton | 283 | 1 | 10 | Gasly | 54 | 0 |

- **6 farklı galip.** 23 yarışta 15'i pole'dan kazanıldı [H].
- En büyük geri dönüşler: Monza'da Antonelli **19. sıradan** galibiyet; Avustralya'da Verstappen 20.→6.; Red Bull ilk 4 yarışta podyumsuz başlayıp 5 galibiyet ve pilotlarda 2.'lik [H][D].
- Yükselen zayıflar: Alpine (2025 sonuncusu → 6.), Racing Bulls (5., sonda farkı %0,8). Cadillac 27 performans parçası getirdi ama puansız.
- Detay: [resmi puan durumu](https://www.formula1.com/en/results/2026/drivers), [sezon özeti](https://www.racingstatisticsf1.com/f1-2026-season-review).

---

## 4. Takvim 2026

23 GP; sprint: Çin, Miami, Kanada, Britanya, Hollanda, Singapur. Suudi iptal, Bahreyn Sepang'a taşındı [D] [Wiki](https://en.wikipedia.org/wiki/2026_Formula_One_World_Championship).

Tip/geçiş/aşınma sütunları **[T]**. Geçiş = o yarışta sayılan pist üstü geçiş ([kaynak](https://www.racingstatisticsf1.com/f1-overtakes)). Stop = bitirenlerin medyanı [H] (cezalar dahil). Pit kaybı = tur sürelerinden tahmin, ±2 sn [H]; "–" = veri yetersiz.

| R | Pist | Tur | Tip | Geçişme | Aşınma | Geçiş | Stop | Pit kaybı | Not |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Melbourne | 58 | denge/yarı sokak | orta | orta | 61 | 2 | 28* | VSC stratejiyi belirledi |
| 2 | Şanghay S | 56 | denge | kolay-orta | orta-yüksek | 101 | 1 | – | |
| 3 | Suzuka | 53 | downforce | zor | yüksek | 88 | 1 | 21–23 | |
| 4 | Miami S | 57 | denge/sokak | orta | orta | 104 | 1 | 19 | yağış tehdidi, saat öne alındı |
| 5 | Montreal S | 68 | güç/fren | orta | düşük-orta | 72 | 2 | 18–27 [Z] | startta yağmur |
| 6 | Monaco | 78 | sokak, maks. downforce | çok zor | düşük | 33 | 5 (anomali) | 21 | kırmızı bayrak |
| 7 | Barcelona | 66 | downforce | orta | yüksek | 127 | 3 | 22 | |
| 8 | Spielberg | 71 | güç | kolay | orta | 101 | 2 | 21 | |
| 9 | Silverstone S | 52 | downforce/hızlı | orta | yüksek | 108 | 2 | 21 | |
| 10 | Spa | 44 | güç | kolay | orta-yüksek | 94 | 1 | 21 | |
| 11 | Budapeşte | 70 | downforce | zor | orta | 118 | 2 | 22 | |
| 12 | Zandvoort S | 72 | downforce | zor | orta-yüksek | 129 | 3 | 19 | nemli start, kırmızı bayrak |
| 13 | Monza | 53 | maks. güç | kolay | düşük | 164 | 1 | 23 (Pirelli) | kırmızı bayrak |
| 14 | Madrid | 57 | denge/yarı sokak | zor | orta | 56 | 1 | 26 | yeni pist |
| 15 | Bakü | 51 | sokak/güç | orta | düşük | 60 | 2 | – | SC yüksek |
| 16 | Sepang | 55 | denge | kolay | yüksek (sıcak) | 165 | 3 | 25 | şiddetli yağmur, start gecikti |
| 17 | Singapur S | 62 | sokak, downforce | çok zor | orta | 63 | 1 | 22–23 | nemli sprint |
| 18 | Austin | 56 | denge | orta | yüksek | 117 | 1 | 21 | |
| 19 | Meksiko | 71 | yüksek irtifa | orta | düşük-orta | 104 | 3 | 23 | kırmızı bayrak |
| 20 | Interlagos | 71 | denge | kolay | orta-yüksek | 143 | 3 | 25 | yağmur |
| 21 | Las Vegas | 50 | sokak/güç | çok kolay | düşük (soğuk) | 223 | 1 | – | |
| 22 | Lusail | 57 | downforce/hızlı | orta | çok yüksek | 125 | 2 | 27* | |
| 23 | Yas Marina | 58 | denge | orta | orta | 118 | 2 | 22 | SC'de ~15 sn |

\* yarış koşulu kaynaklı şişmiş olabilir. S = sprint. Pist bazlı SC olasılığı: [racingstatistics pist sayfası](https://www.racingstatisticsf1.com/f1-circuits) (tabloya alınmadı).

---

## 5. Simülasyon istatistikleri

| Metrik | Değer | Kaynak |
|---|---|---|
| Pit: duran süre (en hızlılar) | 2,0–2,3 sn; tipik model 2,0–3,5 | [F1 DHL](https://www.formula1.com/en/results/2026/awards/fastest-pit-stops); aralık [T] |
| Pit: pit yolu giriş-çıkış süresi | yarış medyanları 18–31 sn | [H] |
| Pit: toplam zaman kaybı | 18–28 sn, tipik **~22** | [H] |
| SC altında pit kaybı | ~%65–70'i (21,8→15) | [Z] [kaynak](https://coffeecornermotorsport.com/abu-dhabi-grand-prix-2026-tyre-strategy/) |
| Stop sayısı (bitirenler, 408 araç-yarış) | 1: %36 · 2: %38 · 3: %17 · 4+: %9 | [H] |
| **Yarışı tamamlayamama** (DNS dahil) | **%19,4** (98/506); DNS 9 | [H] |
| DNF trendi (6'şar yarışlık dilim) | 23,5 → 19,7 → 18,2 → 15,5 % | [H] |
| Safety Car / VSC | 22 yarışta 16 SC + 26 VSC (yarış başı 0,73 / 1,18); SC çıkan yarış 11/22; temiz yarış 1 | [GridRaces](https://gridraces.com/blog/f1-safety-car-2026-42-neutralisations-only-brazil-had-none) |
| Kırmızı bayrak (yarışta) | en az 4/23 (~%17) | [H] yarış sayfaları, [Z] |
| Yağmur etkili GP | ~4–5/23 (~%20): Kanada, Hollanda, Sepang, Brezilya | [H][Z] |
| Geçiş (GP başı) | 107,6 (33 Monaco – 223 Vegas); toplam 2474 | [kaynak](https://www.racingstatisticsf1.com/f1-overtakes) |
| Geçiş, net tur-tur sıra değişimi (pit hariç) | ~44/yarış (farklı yöntem) | [H] |
| İlk tur sonu, gride göre ort. sıra değişimi | ~2,0 | [H] |
| Grid→bitiş ort. mutlak değişim | 2,9 | [H] |
| Sıralama medyan farkı | P1–P2 **0,17 sn** · P1–P10 **1,19 sn** · P1–P16 **2,20 sn** | [H] |
| Lastik aşınması (yaş başına sn/tur) | soft 0,063 · medium 0,065 · hard 0,071; başka analiz 0,045/0,037/0,039 | [Z] [F1Chronicle](https://f1chronicle.com/2026-f1-tyre-degradation-data/), [repo](https://github.com/d3nnyyy/f1-2026-analysis) |
| Aşınma pist farkı | hamur farkından ~2,9 kat büyük; yüksek uç ~0,1 sn/tur | [Z] aynı |
| Hamur hız farkı (tur) | hard→medium ~0,2 sn, medium→soft ~0,5–0,6 (Monza); C4→C5 0,8–0,9 (Singapur) | [Z] [kaynak](https://scuderiafans.com/2026-f1-italian-gp-tyre-strategy-pirelli-expects-one-stop-race-with-all-compounds-viable/) |
| Yakıt etkisi | tur başı 0,04–0,06 sn hızlanma; ~0,03 sn/kg | [Z] [repo](https://github.com/pyyroo-a/f1-strategy-lab) |

Oyun önerisi [T]: aşınmayı soft 0,09 / medium 0,06 / hard 0,04 sn/tur × pist katsayısı (0,6–1,6) yap; gerçek veri hamurları ayırmıyor ama oyunda ayrışmalı. DNF'yi %12 taban + zayıf güvenilirlik cezası yap (%19 oyuncuyu yorar).

---

## 6. Puan sistemi 2026

| | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| GP | 25 | 18 | 15 | 12 | 10 | 8 | 6 | 4 | 2 | 1 |
| Sprint | 8 | 7 | 6 | 5 | 4 | 3 | 2 | 1 | | |

**En hızlı tur puanı yok** (2025'ten beri). Eşitlikte galibiyet sayısı, sonra ikincilik sayısı [D] [Wiki](https://en.wikipedia.org/wiki/2026_Formula_One_World_Championship).

---

## 7. 2027 için bilinenler

| Konu | Değişiklik | Kaynak |
|---|---|---|
| Güç | ICE 400→420 kW, MGU-K normal 350→300 kW (Overtake'te 350 kalır), geri kazanım 350→375; oran 58:42, 2028'de 60:40 | [Wiki 2027](https://en.wikipedia.org/wiki/2027_Formula_One_World_Championship), [Autosport](https://www.autosport.com/f1/news/f1-revisits-wet-weather-boost-mode-as-fia-ratifies-rule-changes/10832646/) |
| Yakıt / mesafe | akış +%5; azami yarış mesafesi 305→290 km | aynı, [TSN](https://www.tsn.ca/motorsports/formula-1/article/f1-races-to-be-15-km-shorter-from-2027-after-fia-agrees-reduction-n1-49999414/) |
| Şanzıman | homologasyon kalkıyor, sezon içi değişebilir | Wiki 2027 |
| Takvim | 24 GP, **10 sprint** (ilk kez Monaco); Portekiz ve Türkiye dönüyor, Hollanda çıkıyor; açılış Bahreyn 12–14 Mart | [F1](https://www.formula1.com/en/latest/article/formula1-reveals-calendar-for-2027-season-with-10-sprint-events.5J8ePLyjRuMyWEIDNUKgY4) |
| Islak lastik | değişecek | [The Race](https://the-race.com/formula-1/f1-divisive-wet-weather-tyres-to-change-in-2027-what-we-know/) |
| PU parça hakkı | kaynaklar çelişiyor (3/2'ye iniyor vs 2026 ile aynı) | [Z] |
| 2030 | 2.1 L V8 onaylandı; kurallar Haziran 2027'de | [haber](https://www.motorbiscuit.com/fia-wmsc-approves-v8-for-2030-and-sets-timeline-to-draw-up-power-unit-and-chassis-regulations/) |

---

## 8. Oyunlaştırılabilecek gerçek mekanikler [T]

- **ADUO = lastik bant dengesi:** dönemsel ölçüm; geride olana ek motor upgrade hakkı.
- **ATR = sıraya göre geliştirme hızı:** lider %70, son %115; sezon ortasında güncellenir.
- **Cost cap:** herkes aynı tavan; sakla-büyük-sıçra (Aston B-spec) vs erken yüklen (Ferrari).
- **Korelasyon riski:** paket tutmayabilir; antrenmanda eski/yeni spec'i iki araçta karşılaştır (Mercedes örneği).
- **Parça havuzu:** 4/3 adet motor parçası; aşınca grid cezası.
- **Enerji yönetimi:** yarış talimatı olarak Boost / Overtake / Recharge agresifliği.

---

## 9. Marka ve lisans

Hukuki görüş değildir; yayın öncesi bir avukata baktırılmalı.

**Kaynakların söylediği:** F1, FORMULA 1, FORMULA ONE, GRAND PRIX ve ilgili işaretler Formula One Licensing BV'ye ait; yazılı lisans olmadan kullanılamaz, yalnız editoryal/fan kullanımı için dar istisna var; logo kullanılamaz, resmiyet izlenimi verilemez ([F1 kılavuzu](https://www.formula1.com/en/toolbar/guidelines.html)). Takım adları, numaralar, livery'ler korumalı; pilotların isim/görünüm hakkı kendilerinde ([hukuk S&C](https://answers.justia.com/question/2025/10/16/can-i-use-f1-driver-photos-for-etsy-prod-1079761)) [Z].

| Kaçın | Yerine |
|---|---|
| "F1", "Formula 1/One", "Grand Prix"/"GP", "FIA", "Paddock Club" | "Formula sınıfı", "Büyük Ödül" yerine "Kupa/Yarış"; uydurma seri adı |
| Takım ve motorcu adları, logolar | Tamamen uydurma takımlar |
| Renk + desen + sponsor yerleşimiyle tanınan livery'ler | Özgün palet; "o takım" çağrışımı yapma |
| Pilot adı, yüzü, numara+kask deseni, bariz kelime oyunu ("Verstapen") | Prosedürel isim ve karakter |
| Gerçek sponsorlar, Pirelli adı | Uydurma marka |
| Pist adları ("Silverstone") ve birebir pist çizimi (lisansa konu ediliyor) | Uydurma ad + özgün çizim; yalnız karakter (hızlı, sokak, yokuş) esinli |
| "Macarena", "ADUO" gibi döneme özgü adlar (tedbiren) | Kendi terimlerin |
| Mağaza açıklamasında "F1 oyunu" | "formula yarış menajerlik oyunu" + "resmi bağlantısı yoktur" notu |

Overtake/Boost/Recharge genel İngilizce sözcükler; kullanımı düşük risk [T].

**Rakipler nasıl yapıyor:**
- **iGP Manager:** "formula racing" der, F1 demez; kendi sitesi resmi lisanslı olmadığını belirtir ([özellikler](https://igpmanager.com/features)). Oyuncu kendi takımını kurar; gerçek dünya pist konumlarından hava verisi kullanır.
- **Motorsport Manager:** lisanssız (iGP sayfasındaki nota göre, [Wiki](https://en.wikipedia.org/wiki/Motorsport_Manager)); uydurma seri, takım ve pilot kullandığı bilgisi bu araştırmada ayrıca doğrulanamadı [Z].
- **GPRO:** tarayıcı tabanlı "F1 menajerlik" tanıtımıyla yayında ([site](https://www.gpro.net/gb/gpro.asp)); bu ifade örnek alınmamalı. Pilot/pist adlandırma politikası doğrulanamadı.
- Resmi lisanslı karşıt örnek: F1 Manager serisi (Frontier).

---

## 10. Doğrulanamayanlar

- Araç boyu/yüksekliği; taban daralması (100 vs 150 mm); 768 vs 770 kg.
- Yarış içi tur başı geri kazanım tavanının kesin MJ değeri; hız-güç azaltma eğrisi.
- Upgrade paketlerinin ölçülmüş tur kazancı: takımlar yayınlamıyor; tablodaki ondalıklar paddock tahmini.
- ADUO'da Ferrari/Honda/Audi bantları.
- Pist bazlı tip/aşınma/geçiş zorluğu sütunları tahmindir; SC olasılıkları pist pist alınmadı.
- Resmi Pirelli hamur delta ve aşınma verisi.
