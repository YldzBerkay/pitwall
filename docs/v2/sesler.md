# Sesler ve titreşim

Bütün sesler ElevenLabs ile üretildi, 40 kısa dosya, toplam 1 MB (`mobile/assets/sfx`). Sessiz modda çalmaz. Ayarlarda "Sesler" ve "Titreşim" ayrı ayrı kapanır; yarıştaki hoparlör düğmesi bütün sesleri açar kapatır.

| An | Ses | Titreşim |
|---|---|---|
| Garaj | Hafif garaj uğultusu; mekanik çalışırken cırcır, anahtar, hava tabancası | yok |
| İş başlatma | Hava tabancası ve kriko | orta |
| Yeni motor | Motor çalışır, gaz verilir | güçlü |
| Kalkış | Beş ışık için beş bip, sonra kalkış | her ışıkta kısa, kalkışta güçlü |
| Yarış | Pist uğultusu, geçişlerde araba sesi, yağmurda yağmur | sıra kazanınca ve kaybedince |
| Pit | Lastik sökme takma | dört kısa vuruş |
| Telsiz | Açılış cızırtısı ve anlaşılmayan, çizgi film gibi mırıltı; yazıyı oyuncu okur | hafif |
| Hata, kaza, bayrak | Kendi sesi | uyarı ya da başarı |

Telsiz neden mırıltı: her cümleyi gerçek sesle okutmak pahalı, tekrarda sıkıcı ve çeviriye bağlı. Mırıltı karakter veriyor, yazının önüne geçmiyor. Tam sesli anlatım isteyen Ayarlar'dan "Sesli anlatım"ı açar.

Yeniden üretmek: `tools/audio/uret.mjs` (sesler), `miril.mjs` (telsiz), sonra `sec.mjs` (seçer, kırpar, seviyeyi eşitler). `ELEVENLABS_API_KEY` ister.

Sesler kulakla değil, ses çizimlerine bakılarak seçildi. Beğenilmeyen olursa `uret.mjs <ad>` ile yenisi üretilebilir.
