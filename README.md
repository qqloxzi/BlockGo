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

## Kontrat bağlantısı

```sh
cp .env.example .env.local
```

`VITE_GO_ADDRESS` alanına dağıtılmış kontrat adresini, `VITE_GO_DEPLOYMENT_BLOCK` alanına dağıtım bloğunu girin. Örnek ayarlar Monad Testnet içindir. Ağ değişirse RPC, chain ID ve gezgin adresini birlikte değiştirin. Vite ortam değerleri tarayıcıya açıktır. Bu dosyayı özel anahtar veya gizli RPC kimlik bilgisi saklamak için kullanmayın.

[goContract.js](src/lib/goContract.js) dosyasındaki ABI örnek bir kontrat arayüzüdür. Gerçek Solidity ABI'sini buraya aktarın. İmzalar farklıysa `readMatchId`, `readMatch`, `sendAction` ve `decodeActivity` içindeki eşlemeleri güncelleyin. JSON ABI kullanıyorsanız `parseAbi` çağrısı yerine ABI dizisini dışa aktarın.

| Uyarlama noktası | Varsayılan biçim |
| --- | --- |
| Aktif maç | `activeMatchOf(address)` maç kimliği döndürür. `0` aktif maç yok anlamına gelir. |
| Maç okuma | `getMatch(id)` sırasıyla siyah ve beyaz adresi, boyut, tahta sözcükleri, sıra, durum, hamle sayacı ve kazananı döndürür. |
| Tahta | `uint256[]` içinde satır sırasıyla nokta başına iki bit. Alt bitlerden başlanır ve her sözcük 128 nokta taşır. `0` boş, `1` siyah, `2` beyaz. Tek `uint256` dönen 9×9 kontrat için `decodeBoard([word], size)` kullanın. |
| Durum | `0` bulunamadı, `1` oynanıyor, `2` bitti. Sıra ve kazanan aynı renk kodlarını kullanır. Biten maçta kazanan `0` ise sonuç beraberedir. |
| İşlemler | `findMatch`, `cancelSearch`, `play`, `pass`, `resign`. Hamle ve pas son okunan hamle sayacını gönderir. |
| Grafik | `MatchCreated`, `MovePlayed`, `Passed`, `MatchEnded`. Her olay `matchId` içerir. |

**Zincir ve maç akışı** sekmesinde cüzdan bağlanmadan maçlar okunabilir. İşlem göndermek için tarayıcıda bir EVM cüzdanı gerekir. Maç durumu ve olaylar yaklaşık dört saniyede bir RPC üzerinden yenilenir. Grafik 50 blokluk 12 sütun gösterir. Listedeki bir maç numarası tahtayı, blok bağlantısı ilgili işlemi açar.
