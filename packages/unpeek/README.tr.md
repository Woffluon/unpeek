<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./assets/banner-light.svg">
    <img src="./assets/banner-light.svg" alt="unpeek - call-graph aware client-side javascript protection" width="100%">
  </picture>
</p>

# unpeek

Sıfır yapılandırma gerektiren, çağrı grafiği farkındalıklı, <%2 CPU ek yükü ve <%15 Gzip artışıyla çalışan istemci tarafı JavaScript koruma ve çalışma zamanı müdahale önleme aracı.

[![Lisans: MIT](https://img.shields.io/badge/Lisans-MIT-0B1017.svg?style=flat-square)](https://github.com/Woffluon/unpeek/blob/main/LICENSE)
[![Sıcak Yol CPU](https://img.shields.io/badge/S%C4%B1cak%20Yol%20CPU-%3C2%25-06748C.svg?style=flat-square)](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/benchmarks/overhead.bench.ts)
[![Gzip Artışı](https://img.shields.io/badge/Gzip%20Art%C4%B1%C5%9F%C4%B1-%3C15%25-0B1017.svg?style=flat-square)](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/benchmarks/overhead.bench.ts)
[![Canlı Demo](https://img.shields.io/badge/Showcase-Canl%C4%B1%20Demo-06748C.svg?style=flat-square)](https://woffluon.github.io/unpeek)
[![Dokümantasyon](https://img.shields.io/badge/Docs-Detayl%C4%B1%20Referans-0B1017.svg?style=flat-square)](https://woffluon.github.io/unpeek/docs)

[English](./README.md) | Türkçe · [İnteraktif Vitrin](https://woffluon.github.io/unpeek) · [Dokümantasyon](https://woffluon.github.io/unpeek/docs) · [Marka Kılavuzu](https://github.com/Woffluon/unpeek/blob/main/assets/brand/BRAND_GUIDELINES.md) · [Ajan Mimari Kılavuzu](https://github.com/Woffluon/unpeek/blob/main/AGENTS.md) · [Yapay Zeka Becerisi (SKILL.md)](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/SKILL.md)

---

## Neden unpeek?

Next.js, Vite veya Webpack ile derlenen web uygulamalarını yayına aldığınızda; istemci tarafındaki iş mantığı, iç API uç noktaları, özellik bayrakları ve özel rutinler tarayıcı geliştirici araçlarına ve `webcrack` ile `synchrony` gibi otomatik AST çözücülere açık kalır.

Mevcut araçlar keskin bir ödünleşim getirir:
- **Standart küçültücüler (`esbuild`, `SWC`, `Terser`):** Boşlukları kaldırır ve yerel tanımlayıcı adlarını kısaltır; ancak DevTools Pretty-Print (`{}`) düğmesine basıldığında metin sabitleri, API adresleri ve kontrol akışı okunabilir kalır.
- **Geleneksel AST karmaşıklaştırıcılar (`javascript-obfuscator`):** Paketteki her fonksiyona kontrol akışı düzleştirme, `eval` sarmalayıcıları ve başlangıçta dizi döndürme uygular. Bu işlem paket boyutunu %40 ile %300 oranında büyütür, 60fps UI döngülerinde V8 TurboFan JIT satır içi optimizasyonlarını bozar ve tarayıcıyı dondurabilir.

`unpeek`, statik çağrı grafiği analizini derleme zamanı polimorfik dönüşümleriyle birleştirerek bu ödünleşimi ortadan kaldırır:

| Yetenek | Standart Küçültücüler (`Terser` / `SWC`) | Geleneksel AST Karmaşıklaştırıcılar | `unpeek` |
| :--- | :--- | :--- | :--- |
| **Çalışma Zamanı CPU Ek Yükü** | ~%0 | %15 ile %85 (arayüz döngülerini yavaşlatır) | **< %2.0** (Çağrı grafiği sıcak yol muafiyeti) |
| **Gzip Paket Büyümesi** | %0 (Referans) | +%45 ile +%300 | **< %15** (O(1) `kConst` metin kasası) |
| **Metin ve Uç Nokta Şifreleme** | Pakette düz metin | Başlangıçta tam dizi çözme (yüksek CPU) | **92 karakterli involutory permütasyon + O(1) `kConst` / 64-bit tuzlu kasa** |
| **DevTools Pretty-Print (`{}`) Koruması** | Yok | `debugger` döngüleri (kolayca aşılır) | **`Function.prototype.toString()` FNV-1a bütünlük doğrulaması** |
| **Source Map Yalıtımı** | Manuel CI betikleri | Manuel yapılandırma | **Otomatik `.unpeek-maps/` kasası + yorum temizliği** |
| **Statik Deobfuscator Direnci** | Yok | Sabit şablonlar (çözücülerce tanınır) | **Derleme başına polimorfik AST tohumu** |
| **SSR / Next.js Uyumluluğu** | Doğal | Sunucu hidrasyonunu sıkça bozar | **Yalnızca istemci tespiti + SSR koruması** |

### Temel Mimari

```mermaid
flowchart TD
  A["İstemci Derleme Çıktısı (.next/static, dist/assets, build/static)"] --> B["Çatı Algılayıcı (detectTargetFramework)"]
  B --> C["Kaynak Haritası Taşıma (relocateSourceMaps, stripComments: false)"]
  C -->|Haritaları taşı| D[".unpeek-maps/ (Özel Kasa)"]
  C --> E["İstemci JS Paketleri (.js, .mjs, .cjs)"]
  E --> F["sourceMappingURL Yorumlarını Temizle (stripSourceMapComments)"]
  F --> G["AST Sıcak Yol Analizi (analyzeAstHotPaths)"]
  G -->|Döngüler, Dizi HOF'ları, rAF, UI Render| H["Sıcak Düğümler (hotExemptNodes: Kasa ve Akış Korumasından Muaf)"]
  G -->|Soğuk Fonksiyonlar| I["Opsiyonel Soğuk Akış MBA Korumaları (applyColdFlowGuard) ve Tier 3 Micro-VM (applyMicroVm, 44 Komut)"]
  H --> J["Polimorfik Tanımlayıcı Maskeleme (applyPolymorphicMangler)"]
  I --> J
  J -->|Yalnızca soğuk düğümler; hotExemptNodes atlanır| K["Metin Kasası (applyStringVault / applySaltedStringVault)"]
  K --> L["Çalışma Zamanı Bütünlük Kalkanı (generateRuntimeShield) ve Çok Geçişli Harita Zinciri"]
  L --> M["Korumalı Üretim Paketleri"]
```

1. **Çağrı Grafiği Hot-Path Muafiyeti (`<%2` CPU Bütçesi)**
   [`analyzeAstHotPaths`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/ast/hot-path-detector.ts), AST düğümlerini değiştirmeden önce dosyanın çağrı grafiğini çift yönlü tarar. Döngü içeren fonksiyonlar (`for`, `while`, `do-while`, `for-of`), dizi yüksek mertebe geri çağrıları (`.map`, `.filter`, `.reduce`, `.forEach`), `requestAnimationFrame` zamanlayıcıları, React/UI render bileşenleri (JSX `createElement`/`_jsx` veya `use*` kanca/HOC UI sinyali taşıyan PascalCase bileşenler) ve sıcak döngülerden çağrılan yardımcılar `hotExemptNodes` kümesine alınır. `unpeek` sıcak yolları hem opak akış korumalarından hem metin kasası kodlamasından muaf tutarken soğuk fonksiyonları (lisans denetimleri, istek imzalayıcılar, yetki doğrulayıcılar) korur. Source Map v3 `sourcesContent`/`names` ve VLQ eşlemeleri ([`sourcemap-critical.ts`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/ast/sourcemap-critical.ts)), paketleyiciler yorumları temizlediğinde veya sembolleri yeniden adlandırdığında bile `/*! @unpeek-critical */` ve `critical.include` hedeflemesini korur.
2. **O(1) Sabit-Dizi ve 64-Bit Tuzlu Metin Kasaları (`<%15` Gzip Bütçesi)**
   Soğuk metin sabitleri (`minStringLength >= 4`), enterpolasyonlu `TemplateLiteral` statik parçaları (`ToPrimitive("string")` sırası korunarak; etiketli şablonlar, dinamik `import()`, varlık URL'leri ve ES2022 modül belirteçleri muaf tutulur), hesaplanmamış sır taşıyan nesne anahtarları ve `new RegExp(vault(...), flags)` biçimindeki sır taşıyan `RegExp` değişmezleri; Tier 2'de tohumla karıştırılmış 92 karakterli involutory ASCII permütasyonu (`P[P[c]] = c`) ile, Tier 3'te ise `<1.2 KB` konak-bağlı WASM KDF (bit-özdeş JS yedeğiyle) destekli 64-bit çağrı-noktası tuzlu çözücülerle (`computeCallSiteSalt64`) kodlanır ve yerinde yeniden şifrelenen `Uint8Array` + `TextDecoder` Shader Kasası uygulanır. İkili/Base64 WASM yükleri (`AGFzbQE`), ikili `data:` URI'ları ve büyük saf Base64 blokları çift kodlamadan muaf tutulur.
3. **Sıra-Bağımsız `globalThis` Kalkanı, Non-Lineer MBA ve 44-Komutlu Tier 3 Micro-VM v2**
   Giriş paketleri (paketleyici manifestleri veya sınırlı HTML `<script>`, görece içe aktarım ve `Worker`/`SharedWorker` giriş-grafiği taramasıyla belirlenir), `WorkerGlobalScope` uyumlu bir bütünlük IIFE'i ([`verifyCodeIntegrity`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/runtime/integrity-guard.ts)) enjekte eder; `Function.prototype.toString()`, `Reflect.apply`, `Error.prepareStackTrace` ve `Error.prototype.stack` `Proxy` tuzaklarını yakalar ve etkinleştirildiğinde `detectHeadless` denetimlerini çalıştırır. Soğuk yollar (`coldFlow: true`) yarı-lineer ve derece-3 Rivest $\mathbb{Z}_{2^{32}}$ QNR koşulları (`MAX_COLD_GUARDS_PER_CHUNK = 12`) alır. Tier 3 / `--aggressive`, soğuk yoldaki `^`/`|`/`&` bit düzeyinde işlemleri afin MBA ile değiştirir (parça başına en fazla 8) ve `@unpeek-critical` ile kritik doğrulama işleyicilerini sıfır `eval()` kullanan 44-komutlu direct-threaded Micro-VM v2 motoruna (`OPCODE_COUNT = 44`) taşır. Kurcalama tepkisi `deterrentMode` ile belirlenir:
   - `passive` (CLI `protect` ve `unplugin` varsayılanı): Konsol susturmadan ve görünür bozulma yaratmadan `self`/`globalThis` üzerine `unpeek:tamper` olayı yayınlar.
   - `gradual` (`--gradual` veya `deterrentMode: 'gradual'`): Kurcalama tespitinde iç çalışma zamanı aramalarını kademeli bozar ve `console` çıktılarını susturur.
4. **Çok Geçişli Source Map Kasası (`.unpeek-maps/`) ve Otomatik SHA-256 `debugId`**
   [`protectProject`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/core/protect.ts), ECMA-426 `.sections` indeks haritalarını düzleştirir, çok geçişli $M_1 \circ M_2$ VLQ bileşimini (`chainSourceMaps`) hesaplar, `keepPrivateMaps: true` iken JS paketleri ile kasadaki `.map` dosyalarına eşleşen deterministik SHA-256 `debugId` damgası basar, `.map` dosyalarını `.unpeek-maps/` klasörüne taşır ve `//# sourceMappingURL=` yorumlarını temizler.

WASM ABI türetimi, soğuk mandal bağlantısı, afin ters MBA biçimleri ve Micro-VM v2 komut yürütmesi için [`skills/unpeek/references/architecture.md`](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/references/architecture.md) belgesine bakın.

---

## Hızlı Başlangıç

### 1. Proje Kurulumu (`npx unpeek init`)

Proje kök dizininizde (Next.js, Vite, Webpack veya yalın JS) başlatıcıyı çalıştırın:

```bash
npx unpeek init
```

Bu komut üç kurulum adımını yürütür:
1. `package.json` ve yapılandırma dosyalarından çatıyı (`nextjs`, `vite`, `webpack` veya `vanilla`) tespit eder.
2. **Next.js >= 16.2** projelerinde `next.config.*` dosyasına `unpeek/next` içinden `withUnpeek` Build Adapter sarmalayıcısını bağlar (koruma `postbuild` betiği olmadan `onBuildComplete` içinde çalışır); diğer tüm çatılarda (Next.js < 16.2 dahil) `package.json` betiklerine `"postbuild": "unpeek protect"` ekler.
3. Çıkarılan kaynak haritalarının git geçmişine girmemesi için `.gitignore` dosyasına `.unpeek-maps/` kaydını ekler.

### 2. CLI Kullanımı (`unpeek protect`)

`unpeek` paketini geliştirme bağımlılığı olarak kurup CI/CD süreçlerinde veya yerel derlemelerde çalıştırın:

```bash
npm install -D unpeek
npx unpeek protect
```

`unpeek` argümansız çalıştırıldığında yardım çıktısı basar. Alt komut verilmeden yalnızca bayrak iletildiğinde (örneğin `npx unpeek --dry-run`) `protect` varsayılır.

#### CLI Komutları ve Seçenekleri

| Komut / Bayrak | Açıklama | Varsayılan |
| :--- | :--- | :--- |
| `init [--dry-run] [--profile <ad>]` | Proje çatısını algılar, `withUnpeek` veya `postbuild` bağlar ve `.unpeek-maps/` kaydını ekler | |
| `protect` | Üretim istemci paketlerini yerinde korur (alt komutsuz yalnızca bayrak verildiğinde varsayılır) | |
| `check` | Sızan `.map` dosyaları, `sourceMappingURL` yorumları, yoksayma kuralları, Gzip bütçesi, `eval()`, `debugId` bütünlüğü ve Acorn AST `'plaintext-secret'` uyarıları için salt okunur CI kapısı (`CheckOptions.failOnPlaintextSecrets: true` bulguları hataya yükseltir) | |
| `symbolicate` | `.unpeek-maps/` kullanarak üretim yığın izlerini yerelde çözümler (`--maps-dir`, `--trace`, `--file`) | |
| `--profile <ad>` | Hazır koruma profili: `minimal`, `recommended` veya `strict` | `recommended` (Tier 2) |
| `--dry-run` | Dosyalara yazmadan bellek içinde dönüşüm ve Gzip farkını hesaplar (`init` / `protect`) | Kapalı |
| `--max-gzip-delta <sayı>` | Gzip artışı belirtilen yüzdeyi aşarsa hata verir (`protect` / `check`) | `15` (`check` için) |
| `--require-zero-eval` | Atfedilemeyen veya koruma sonrası eklenen `eval()` / `new Function()` çağrılarında `check` komutunu başarısız kılar | Kapalı |
| `--strict-csp` | `check` içinde sıfır-eval CSP denetimini etkinleştirir (`eval()` / `new Function()` kontrolünü zorunlu kılar) | Kapalı |
| `--json` | Makine tarafından okunabilir JSON çıktısı üretir (`check`) | Kapalı |
| `--out-dir <yol>` | İstemci çıktı klasörünü açıkça belirtir (ör. `dist/assets`, `.next/static/chunks`) | Otomatik tespit |
| `--seed <sayı>` | Deterministik 32-bit polimorfik derleme tohumu | Derleme başına rastgele |
| `--aggressive` | Tier 3 katı korumayı etkinleştirir (44-komutlu Micro-VM v2, WASM KDF, tuzlu kasa, Shader Kasası) | Kapalı |
| `--passive` | Pasif caydırıcı mod (konsol susturmadan `unpeek:tamper` olayı) | Varsayılan (`passive`) |
| `--gradual` | Kademeli caydırıcı mod (kurcalamada `console` çıktılarını susturur ve çalışma zamanını bozar) | Kapalı |
| `--detect-headless` | `navigator.webdriver`, `HeadlessChrome`, `__playwright`, `__puppeteer_evaluation_script__`, `__nightmare`, `frida` ve `_frida_` işaretçilerini kurcalama sayar | Kapalı |
| `--no-maps` | `.map` dosyalarını `.unpeek-maps/` klasörüne taşımak yerine kalıcı olarak siler | `.unpeek-maps/` içine taşır |
| `--min-string-length <sayı>` | Metin kasasına alınacak minimum metin uzunluğu | `4` |
| `--private-maps-dir <dizin>` | Kaynak haritalarının taşınacağı özel kasa klasörü | `.unpeek-maps` |
| `--no-shield` | Çalışma zamanı anti-tamper kalkanı enjeksiyonunu atlar | Giriş paketlerine eklenir |
| `-h, --help` | CLI yardım iletisini gösterir | |
| `-v, --version` | CLI sürüm numarasını gösterir | |

> [!NOTE]
> **Koruma Katmanları ve Profiller:**
> - **Tier 1 (`--profile minimal`):** Çağrı grafiği sıcak yol muafiyeti (`coldFlow: false`), `mangler.minLength: 1` ve sıra-bağımsız `globalThis` çalışma zamanı kalkanı (`<%2` CPU ek yükü, `<%15` Gzip bütçesi).
> - **Tier 2 (`--profile recommended` / Varsayılan):** 92 karakterli involutory metin kasası (enterpolasyonlu `TemplateLiteral` statik parçaları ve sır taşıyan `RegExp` değişmezleri dahil), yarı-lineer MBA + derece-3 Rivest QNR ve işaretsiz/afin ters MBA koruyucuları ile yerinde `Uint8Array` Shader Kasası ekler.
> - **Tier 3 (`--profile strict` / `--aggressive`):** `@unpeek-critical` fonksiyonlarını ve `critical.include` desenlerini 44-komutlu direct-threaded Micro-VM v2, paylaşımlı `<1.2 KB` konak-bağlı WASM KDF (bit-özdeş JS yedeğiyle), 64-bit çağrı-noktası tuzlu kasa, soğuk-yol `^`/`|`/`&` afin bit düzeyinde MBA ve CWE-540 yol temizliği ile korur.
>
> Paketleyici eklentileri küçültme sonrası kancalarda çalışır (Vite `enforce: 'post'` `generateBundle` + `worker.plugins`, Webpack/Rspack `processAssets`, esbuild `onEnd`, Rollup `renderChunk`, Next.js `.next/build-manifest.json`); Service Worker ve Web Worker dosyaları (`sw.js`, `*.worker.js`) `target: 'worker'` belirtilmedikçe varsayılan olarak ayrı tutulur.

> [!IMPORTANT]
> **Yerel CommonJS & ESM Çift-Paket Desteği:**
> `unpeek` ve tüm alt yolları (`unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/unplugin`, `unpeek/next`, `unpeek/next/adapter`, `unpeek/config`, `unpeek/browser`, `unpeek/package.json`) hem ESM `import` hem CommonJS `require(...)` sözdizimini yerel olarak destekler. Paketleyici alt yolları CJS içinde `default` dışa aktarımını sunar:
> ```javascript
> const unpeek = require('unpeek/vite');
> const { withUnpeek } = require('unpeek/next');
> const { protectProject, transformJavaScript } = require('unpeek');
> ```

### 3. Evrensel Paketleyici Eklentisi (`unpeek/unplugin`)

Derleme sonrası CLI adımı yerine paketleyici yaşam döngüsü sırasında bellek içi dönüşüm için [`unpeek/unplugin`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/plugins/unplugin.ts) veya çatıya özgü alt yolları (`unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`) kullanın:

#### Vite (`vite.config.ts`)

```ts
import { defineConfig } from 'vite';
import unpeek from 'unpeek/vite';

export default defineConfig({
  plugins: [
    unpeek({
      deterrentMode: 'passive',
    }),
  ],
});
```

#### Next.js (`next.config.mjs`)

**Next.js >= 16.2** için `unpeek/next` alt yolundan `withUnpeek` kullanın (`npx unpeek init` tarafından otomatik eklenir); bu yardımcı `adapterPath` üzerine `unpeek/next/adapter` yolunu kaydeder. `withUnpeek` / `createUnpeekNextAdapter` üretim derlemelerinde Vercel değişmez chunk hash çakışmalarını önlemek için deterministik `outputHashSalt` enjekte eder, `TURBOPACK.push` başlıklarını muaf tutarken modül fabrika gövdelerini şifreler ve `.next/static` boş olduğunda `.vercel/output/static/_next/static` dizinine düşer:

```js
import { withUnpeek } from 'unpeek/next';

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default withUnpeek(nextConfig);
```

> [!WARNING]
> **Yalnızca Güvenilir Bağlamlar (`upstreamAdapterPath`):**
> `withUnpeek` / `createUnpeekNextAdapter`, `upstreamAdapterPath` veya `UNPEEK_UPSTREAM_ADAPTER_PATH` üzerinden mevcut bir adaptörü zincirler ve belirtilen modülü derleme sırasında dinamik olarak içe aktarır. Bu seçeneği yalnızca güvenilir proje bağlamlarında ayarlayın.

Next.js < 16.2 Webpack derlemelerinde Node.js sunucu paketlerinin özgün yığın izlerini koruması için eklentiyi istemci paketleriyle (`!isServer`) sınırlayın:

```js
import unpeek from 'unpeek/webpack';

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack(config, { dev, isServer }) {
    if (!dev && !isServer) {
      config.plugins.push(
        unpeek({
          deterrentMode: 'passive',
        })
      );
    }
    return config;
  },
};

export default nextConfig;
```

#### Programatik API ve Paket Dışa Aktarımları

Kök `unpeek` girişi `protectProject`, `transformJavaScript`, `initProject`, `checkProject`, `symbolicateStackTrace`, `PRESETS`, `defineConfig`, `loadUnpeekConfig`, `UnpeekError`, `isUnpeekError`, `UnpeekErrorCode` ve genel TypeScript tiplerini (`UnpeekProfile`, `UnpeekDiagnostic`, `TransformResult`) sunar; paketleyici bağdaştırıcıları ve yapılandırma yardımcıları özel alt yollarda (`unpeek/config`, `unpeek/browser`, `unpeek/next`, `unpeek/next/adapter`, `unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/unplugin`, `unpeek/package.json`) yer alır. v2.x geçiş notları için [Geçiş Kılavuzu (v3.0.0)](https://github.com/Woffluon/unpeek/blob/main/docs/MIGRATION_V3.md), tam API referansı için [`skills/unpeek/references/api.md`](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/references/api.md) belgelerine bakın.

```ts
import {
  PRESETS,
  transformJavaScript,
  protectProject,
  checkProject,
  symbolicateStackTrace,
  isUnpeekError,
} from 'unpeek';

try {
  const result = transformJavaScript(sourceCode, {
    seed: 0x7f3a91,
    minStringLength: 4,
    injectRuntimeShield: true,
    deterrentMode: 'passive',
    scrubPaths: true,
  });

  if (result.skippedReason) {
    console.log('Atlandı:', result.skippedReason);
  }
  console.log(result.hotPathReport);

  const summary = await protectProject({
    cwd: process.cwd(),
    profile: 'recommended',
    keepPrivateMaps: true,
    privateMapsDir: '.unpeek-maps',
  });
  console.log(summary.processedFiles);
} catch (err) {
  if (isUnpeekError(err)) {
    console.error(err.code, err.message);
  }
  throw err;
}
```

---

## Yapılandırma (`unpeek.config.js` / `.mjs` / `.cjs` / `.json`)

Hem CLI hem paketleyici eklentileri proje kök dizinindeki yapılandırma dosyalarını şu öncelik sırasıyla arar:
1. `unpeek.config.js`
2. `unpeek.config.mjs`
3. `unpeek.config.cjs`
4. `unpeek.config.json`

### Tip Güvenli Yapılandırma (`defineConfig`)

`'unpeek/config'` üzerinden (ayrıca `'unpeek'` kökünden dışa aktarılır) `defineConfig` yardımcısını içe aktarın. Hatalı biçimlendirilmiş veya nesne olmayan yapılandırma dosyaları `UnpeekError` (`ERR_CONFIG_INVALID` veya `ERR_CONFIG_LOAD`) fırlatır.

```javascript
// unpeek.config.mjs ('recommended' varsayılanları gösterilir; 'strict' profiline özgü seçenekler not edilmiştir)
import { defineConfig } from 'unpeek/config';

export default defineConfig({
  framework: 'nextjs',
  target: 'browser',
  profile: 'recommended',
  tier: 'Tier 2',
  seed: 0x42f00d,
  coldFlow: true,

  critical: {
    annotation: '@unpeek-critical',
    maxFunctionsPerChunk: 12,
  },

  outDir: '.next/static/chunks',

  // DEFAULT_CONFIG.extensions paketleyici/unplugin dönüşümleri için ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'] değerini alır;
  // CLI scanClientBundles, extensions belirtilmediğinde SUPPORTED_EXTENSIONS (['.js', '.mjs', '.cjs']) kümesini kullanır.
  extensions: ['.js', '.mjs', '.cjs'],

  publicDirs: ['public', 'static'],

  filter: {
    include: [],
    exclude: ['node_modules/**', '**/*.test.*', '**/*.spec.*'],
  },

  hotPath: {
    customAnimationCalls: ['requestAnimationFrame', 'ticker', 'renderLoop'],
    customHooks: ['useAnimation', 'useCanvas'],
    arrayHofMethods: ['map', 'filter', 'reduce', 'forEach'],
    maxPipelineCallers: 2,
    excludeComponents: ['VirtualTable', 'DataGrid'],
  },

  vault: {
    minStringLength: 4,
    cssFramework: 'tailwind',
    semanticAnchors: {
      excludeUiClasses: true,
    },
    polymorphicDecoys: true,
    // 'strict' profil varsayılanları ('recommended' içinde kapalı/tanımsız):
    // fragmented: true,
    // fragmentCount: 4,
  },

  // 'strict' profilinde varsayılan olarak true ('recommended' içinde false)
  scrubPaths: false,

  mangler: {
    minLength: 1,
    reservedIdentifiers: ['__NEXT_DATA__', '__PRELOADED_STATE__'],
    excludePrefixes: ['data-', 'aria-'],
    excludePatterns: [/^on[A-Z]/],
  },

  shield: {
    deterrentMode: 'passive',
    detectHeadless: false,
  },

  sourcemaps: {
    keepPrivate: true,
    vaultDir: '.unpeek-maps',
    stripComments: true,
  },

  next: {
    distDir: '.next',
  },

  vite: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
```

JSON formatındaki yapılandırmalar için (`unpeek.config.json`):

```json
{
  "framework": "nextjs",
  "target": "browser",
  "vault": {
    "minStringLength": 4,
    "cssFramework": "tailwind"
  },
  "sourcemaps": {
    "keepPrivate": true,
    "vaultDir": ".unpeek-maps"
  },
  "next": {
    "distDir": ".next"
  }
}
```

---

## `.unpeek-maps/` Source Map Kasası ve Sentry İş Akışı

`keepPrivateMaps` etkinleştirildiğinde (varsayılan), `unpeek` genel çıktı dizininizdeki tüm `.js.map` dosyalarını göreli dosya adlarını koruyarak `.unpeek-maps/` dizinine taşır, korumalı `.js` paketi ile kasadaki `.map` dosyasına eşleşen deterministik SHA-256 `debugId` damgası basar, paketleyiciler yorumları temizlediğinde `/*! @unpeek-critical */` hedeflerini Source Map v3 üzerinden çözümler ve genel `.js` dosyalarından `//# sourceMappingURL=` yönergelerini temizler.

> [!CAUTION]
> **Konteyner Güvenliği Uyarısı (`.dockerignore`):**
> Web uygulamalarınızı Docker ile paketlerken `.dockerignore` dosyasına `.unpeek-maps/` ekleyin. Aksi halde `COPY . .` özel kaynak haritalarını konteyner imaj katmanına kopyalar. `unpeek` derleme sırasında `.dockerignore` dosyasını denetler ve kayıt eksikse uyarı görüntüler.

```bash
# 1. Uygulamanızı derleyin ve unpeek'i çalıştırın (postbuild ile otomatik tetiklenir)
npm run build

# 2. .unpeek-maps/ klasöründeki gizli kaynak haritalarını Sentry veya Datadog'a yükleyin
npx @sentry/cli sourcemaps upload .unpeek-maps --release="$GIT_COMMIT_SHA"

# 3. Genel derleme klasörünüzü (.next/, dist/ veya build/) dağıtın
```

---

## Yapay Zeka Kodlama Ajanı Entegrasyonu

`unpeek`, [`skills/unpeek/SKILL.md`](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/SKILL.md) adresinde `agents/openai.yaml` ve `skills/unpeek/references/` altındaki 6 modüler rehberle (`quickstart.md`, `frameworks.md`, `architecture.md`, `sourcemaps.md`, `api.md`, `recipes.md`) birlikte bir Ajan Becerisi (Skill) sunar.

### Beceri (Skill) Kurulumu

```bash
# Vercel Agent Skills CLI ile standart kurulum
npx skills add Woffluon/unpeek

# Yerel depo kurulumu
npx skills add .

# Belirli ajanlara onay istemeden global kurulum
npx skills add Woffluon/unpeek --agent claude-code codex cursor gemini-cli github-copilot opencode --global --yes
```

`npx skills` olmadan manuel kurulum için `SKILL.md`, `agents/openai.yaml` ve tüm `references/*.md` dosyalarını kopyalayın:

```bash
mkdir -p .agents/skills/unpeek/references .agents/skills/unpeek/agents
curl -fsSL https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/SKILL.md -o .agents/skills/unpeek/SKILL.md
curl -fsSL https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/agents/openai.yaml -o .agents/skills/unpeek/agents/openai.yaml
for ref in quickstart frameworks architecture sourcemaps api recipes; do
  curl -fsSL "https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/references/${ref}.md" \
    -o ".agents/skills/unpeek/references/${ref}.md"
done
```

Kurulumdan sonra bir ajan oturumunda `$unpeek` ile çağırın:

```text
$unpeek Protect this build with passive telemetry and seed 0x7f4a2c.
```

---

## Doğrulama, Testler ve Benchmarklar

```bash
pnpm install
pnpm run typecheck
pnpm --filter unpeek run test
pnpm --filter unpeek run test:coverage
pnpm --filter unpeek run bench
pnpm run build
```

Benchmark çıktı hedefleri ([`packages/unpeek/benchmarks/overhead.bench.ts`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/benchmarks/overhead.bench.ts)):
- **Derleme / Dönüşüm Süresi:** `< 3000 ms`
- **Gzip Boyut Artışı:** Tier 1 ve Tier 2 üretim uygulama paketlerinde `< %15`
- **Çalışma Zamanı CPU Ek Yükü:** Tier 1 ve Tier 2 sıcak yollarında `< %2.00`
- **Düz Metin Sızıntı Oranı:** `minStringLength` kuralını karşılayan soğuk metin sabitlerinde `%0`

## Lisans

[MIT Lisansı](https://github.com/Woffluon/unpeek/blob/main/LICENSE) kapsamında yayınlanmıştır.
