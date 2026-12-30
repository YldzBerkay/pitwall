# Pit Wall uygulaması

Expo SDK 57, React Native 0.86, expo-router. iOS, Android ve tarayıcıda aynı kod çalışır.

Uygulama oyunun kuralını bilmez: sunucudan ligin görünümünü alır (`viewOf`), çizer, hamleyi yollar. Hesap göstermek gerektiğinde (beklenen puan, tahmini süre) sunucuyla aynı kodu, `@pitwall/shared`'i kullanır.

## Çalıştırmak

```bash
npm install && npx expo start --port 8090
```

Reklam, satın alma ve 3B sahne yerel modül ister, bu yüzden Expo Go yetmez. Simülatör için bir kez:

```bash
npx expo run:ios --port 8090
```

Sunucu adresi: `EXPO_PUBLIC_API` verilmişse o, yoksa Metro'nun çalıştığı bilgisayarın 8787 numaralı kapısı.

## Nerede ne var

| Yol | İçerik |
|---|---|
| `app/` | Sayfalar. `(tabs)` alt çubuktaki beş sayfa, ötekiler üstüne açılır |
| `src/theme` | Takımın renginden bütün temayı üretir, yazı tipleri |
| `src/ui` | Düğme, bant, grid yeri, kerb, pit tabelası, alttan açılan sayfa |
| `src/scene` | 3B sahne (`stage.tsx`, `web.tsx`), karakterler (`portrait.tsx`), podyum, masa |
| `src/screens` | Sayfaların büyük parçaları: strateji, pist haritası, sürücü, paketler |
| `src/store` | Oturum ve lig durumu (zustand) |
| `src/lib` | Reklam, satın alma, bildirim, ses, titreşim |
| `assets/cast` | Karakterler: her kişi dört kat, kıyafet uygulamada boyanır |
| `assets/stage` | 3B sayfa ve araba, parça, garaj resimleri |

`src/scene/assets.ts` elle yazılmaz. Resimler değişince:

```bash
node scripts/assets.mjs
```

## Sınamak

```bash
npm run typecheck && npm run lint
```
