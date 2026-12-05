# BlockGo

Aynı tarayıcıda iki oyuncu için 9×9, 13×13 ve 19×19 Go tahtası. Oyun taş alma, intihar yasağı, pozisyonel superko, pas ve teslim kurallarını uygular.

İki ardışık pas skor sayımını başlatır. Oyuncular ölü grupları işaretleyip alan skorunu onaylayabilir veya oyuna dönebilir. Beyaz 7,5 komi alır.

## Yerelde çalıştırma

Node.js 22.12 veya daha yeni bir sürüm kullanın.

```sh
npm ci
npm run dev
```

`npm run build` statik üretim dosyalarını `dist/` klasörüne yazar. Bu sürüm yerel iki oyunculu oyun sunar. Monad entegrasyonu henüz eklenmedi.
