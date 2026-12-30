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

Gerçek iPhone'a yayın sürümü kurmak (telefon kabloyla bağlı ve kilidi açık, sunucu aynı ağdaki bu bilgisayarda):

```bash
cd ios && EXPO_PUBLIC_API=http://$(scutil --get LocalHostName).local:8787 xcodebuild -workspace PitWall.xcworkspace -scheme PitWall -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath build DEVELOPMENT_TEAM=<takım> build
```

```bash
xcrun devicectl device install app --device <telefon> ios/build/Build/Products/Release-iphoneos/PitWall.app
```

`plugins/with-scene.js` Xcode 27 ile derlenen uygulamanın telefonda açılabilmesi için şart; Expo 58'e geçince silinir. Simülatör eski iOS'ta bu hatayı göstermez.

Sunucu adresi: `EXPO_PUBLIC_API` verilmişse o, yoksa Metro'nun çalıştığı bilgisayarın 8787 numaralı kapısı.

## Nerede ne var

| Yol | İçerik |
|---|---|
| `app/` | Sayfalar. `(tabs)` alt çubuktaki beş sayfa, ötekiler üstüne açılır |
| `src/theme` | Takımın renginden bütün temayı üretir, yazı tipleri |
| `src/ui/layout.ts` | Dikey ve yatay düzen: bir sayfa pencereyi değil kendi sütununu ölçer |
| `src/ui` | Düğme, bant, grid yeri, kerb, pit tabelası, alttan açılan sayfa |
| `src/scene` | 3B sahne (`stage.tsx`, `web.tsx`), giriş (`title.tsx`), canlı sunucular ve podyum (`cast.tsx`), küçük portreler (`portrait.tsx`) |
| `src/screens` | Sayfaların büyük parçaları: strateji, pist haritası, sürücü, paketler |
| `src/store` | Oturum ve lig durumu (zustand) |
| `src/lib` | Reklam, satın alma, bildirim, ses, titreşim |
| `assets/cast` | Karakterler: her kişi dört kat, kıyafet uygulamada boyanır |
| `assets/people` | Canlı 3B karakterlerin parçaları; sayfa ister, uygulama yollar |
| `assets/stage` | 3B sayfalar (`stage.html`, `people.html`) ve araba, parça, garaj, giriş resimleri |

`src/scene/assets.ts` elle yazılmaz. Resimler değişince:

```bash
node scripts/assets.mjs
```

## Sınamak

```bash
npm run typecheck && npm run lint
```
