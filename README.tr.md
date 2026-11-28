<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg">
    <img src="assets/banner-light.svg" alt="unpeek - call-graph aware client-side javascript protection" width="100%">
  </picture>
</p>

# unpeek

Sıfır yapılandırma gerektiren, çağrı grafiği farkındalıklı, <%2 CPU ek yükü ve <%15 Gzip artışıyla çalışan istemci tarafı JavaScript koruma ve çalışma zamanı müdahale önleme aracı.

[![Lisans: MIT](https://img.shields.io/badge/Lisans-MIT-0B1017.svg?style=flat-square)](LICENSE)
[![Sıcak Yol CPU](https://img.shields.io/badge/S%C4%B1cak%20Yol%20CPU-%3C2%25-06748C.svg?style=flat-square)](packages/unpeek/benchmarks/overhead.bench.ts)
[![Gzip Artışı](https://img.shields.io/badge/Gzip%20Art%C4%B1%C5%9F%C4%B1-%3C15%25-0B1017.svg?style=flat-square)](packages/unpeek/benchmarks/overhead.bench.ts)
[![Canlı Demo](https://img.shields.io/badge/Showcase-Canl%C4%B1%20Demo-06748C.svg?style=flat-square)](https://woffluon.github.io/unpeek)
[![Dokümantasyon](https://img.shields.io/badge/Docs-Detayl%C4%B1%20Referans-0B1017.svg?style=flat-square)](https://woffluon.github.io/unpeek/docs)

[English](./README.md) | Türkçe · [İnteraktif Vitrin](https://woffluon.github.io/unpeek) · [Dokümantasyon](https://woffluon.github.io/unpeek/docs) · [Paket Referansı](./packages/unpeek/README.tr.md) · [Marka Kılavuzu](./assets/brand/BRAND_GUIDELINES.md) · [Ajan Mimari Kılavuzu](./AGENTS.md) · [Yapay Zeka Becerisi (SKILL.md)](./skills/unpeek/SKILL.md)

---

## Neden unpeek?

Next.js, Vite veya Webpack ile derlenen web uygulamalarını yayına aldığınızda; istemci tarafındaki iş mantığı, iç API uç noktaları, özellik bayrakları ve özel rutinler tarayıcı geliştirici araçlarına ve `webcrack` ya da `synchrony` gibi otomatik AST çözücülere açık hale gelir.

Mevcut araçlarda iki uç vardır:
- **Standart küçültücüler (`esbuild`, `SWC`, `Terser`):** Boşlukları kaldırır ve yerel değişken adlarını kısaltır; ancak DevTools Pretty-Print (`{}`) düğmesine basıldığında metin sabitleri, API adresleri ve kontrol akışı okunabilir kalır.
- **Geleneksel AST karmaşıklaştırıcılar (`javascript-obfuscator`):** Paketteki her fonksiyona ayrım yapmadan kontrol akışı düzleştirme, `eval` sarmalayıcıları ve dizi döndürme uygular. Bu işlem paket boyutunu %40 ile %300 arasında büyütür ve 60fps UI döngülerinde V8 TurboFan JIT satır içi optimizasyonlarını bozar.

`unpeek`, statik çağrı grafiği analizini derleme zamanı polimorfik dönüşümleriyle birleştirir:

| Yetenek | Standart Küçültücüler (`Terser` / `SWC`) | Geleneksel AST Karmaşıklaştırıcılar | `unpeek` |
| :--- | :--- | :--- | :--- |
| **Çalışma Zamanı CPU Ek Yükü** | ~%0 | %15 ile %85 (arayüz döngülerini yavaşlatır) | **< %2.0** (Çağrı grafiği sıcak yol muafiyeti) |
| **Gzip Paket Büyümesi** | %0 (Referans) | +%45 ile +%300 | **< %15** (O(1) `kConst` metin kasası) |
| **Metin ve Uç Nokta Koruması** | Pakette düz metin | Başlangıçta dizi döndürme (yüksek CPU) | **92 karakterli involutory permütasyon + O(1) `kConst` / 64-bit tuzlu kasa** |
| **DevTools Pretty-Print (`{}`) Koruması** | Yok | `debugger` döngüleri (kolayca aşılır) | **`Function.prototype.toString()` FNV-1a bütünlük denetimi** |
| **Source Map Yalıtımı** | Manuel CI betikleri | Manuel yapılandırma | **Otomatik `.unpeek-maps/` kasası + yorum temizliği** |
| **Statik Deobfuscator Direnci** | Yok | Sabit şablonlar (çözücülerce tanınır) | **Derleme başına polimorfik AST tohumu** |
| **SSR / Next.js Uyumluluğu** | Doğal | Sunucu hidrasyonunu sıkça bozar | **Yalnızca istemci tespiti + SSR koruması** |

### Koruma Hattı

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

1. **Çağrı Grafiği Sıcak Yol Muafiyeti (`<%2` CPU Bütçesi):** [`analyzeAstHotPaths`](packages/unpeek/src/ast/hot-path-detector.ts) AST dönüşümünden önce dosya çağrı grafiğini çift yönlü tarar. Döngü içeren fonksiyonlar (`for`, `while`, `do-while`, `for-of`), dizi yüksek mertebe geri çağrıları (`.map`, `.filter`, `.reduce`, `.forEach`), `requestAnimationFrame` zamanlayıcıları, UI render bileşenleri ve sıcak döngülerden çağrılan yardımcılar `hotExemptNodes` kümesine alınır. Sıcak yollar hem opak akış korumalarından hem metin kasası kodlamasından muaf tutulur; V8 JIT döngüleri doğal hızında çalışır.
2. **O(1) Sabit-Dizi ve 64-Bit Tuzlu Metin Kasaları (`<%15` Gzip Bütçesi):** Soğuk metin sabitleri (`minStringLength >= 4`), şablon dizgisi statik parçaları, sır taşıyan nesne anahtarları ve sır taşıyan `RegExp` değişmezleri Tier 2'de tohumla karıştırılmış 92 karakterli involutory ASCII permütasyonu (`P[P[c]] = c`) ile, Tier 3'te ise `<1.2 KB` konak-bağlı WASM KDF (bit-özdeş JS yedeğiyle) destekli 64-bit çağrı-noktası tuzlu çözücülerle kodlanır ve yerinde çözülen `Uint8Array` Shader Kasası uygulanır.
3. **Sıra-Bağımsız `globalThis` Kalkanı, MBA Korumaları ve 44-Komutlu Micro-VM v2:** Giriş paketleri, `Function.prototype.toString()`, `Reflect.apply`, `Error.prepareStackTrace` ve `Proxy` yığın tuzaklarını yakalayan, `WorkerGlobalScope` uyumlu bir bütünlük IIFE'i (`verifyCodeIntegrity`) ve isteğe bağlı başsız tarayıcı denetimleri (`--detect-headless`) enjekte eder. Soğuk yollar (`coldFlow: true`) yarı-lineer ve Rivest $\mathbb{Z}_{2^{32}}$ opak koruyucuları alır; Tier 3 (`strict` / `--aggressive`) ise soğuk yollara bit düzeyinde MBA ekler ve `@unpeek-critical` işleyicilerini sıfır `eval()` kullanan 44-komutlu direct-threaded Micro-VM v2 motoruna (`OPCODE_COUNT = 44`) taşır. Kurcalamada `passive` mod konsolu susturmadan `unpeek:tamper` olayı yayınlar; `gradual` mod `console` çıktılarını susturur ve iç aramaları bozar.
4. **Çok Geçişli Source Map Kasası (`.unpeek-maps/`) ve Deterministik `debugId`:** [`protectProject`](packages/unpeek/src/core/protect.ts) `.sections` indeks haritalarını düzleştirir, $M_1 \circ M_2$ VLQ eşlemelerini birleştirir (`chainSourceMaps`), JS paketleri ile kasadaki `.map` dosyalarına eşleşen deterministik SHA-256 `debugId` damgası basar, `.map` dosyalarını `.unpeek-maps/` klasörüne taşır ve `//# sourceMappingURL=` yorumlarını temizler.

Alt seviye iç ayrıntılar (WASM ABI türetimi, soğuk mandal bağlantısı, afin ters MBA özdeşlikleri ve Micro-VM v2 komutları) için [`skills/unpeek/references/architecture.md`](skills/unpeek/references/architecture.md) ve [`packages/unpeek/README.tr.md`](packages/unpeek/README.tr.md) belgelerine bakın.

---

## Hızlı Başlangıç

### 1. Proje Kurulumu (`npx unpeek init`)

Proje kök dizininizde (Next.js, Vite, Webpack veya yalın JS) başlatıcıyı çalıştırın:

```bash
npx unpeek init
```

Bu komut üç kurulum adımını yürütür:
1. `package.json` ve yapılandırma dosyalarından çatıyı (`nextjs`, `vite`, `webpack` veya `vanilla`) tespit eder.
2. **Next.js >= 16.2** projelerinde `next.config.*` dosyasına `unpeek/next` içinden `withUnpeek` Build Adapter sarmalayıcısını bağlar (koruma `postbuild` betiği olmadan `onBuildComplete` içinde çalışır); diğer tüm projelerde (Next.js < 16.2 dahil) `package.json` içine `"postbuild": "unpeek protect"` ekler.
3. `.gitignore` dosyasına `.unpeek-maps/` kaydını ekler.

### 2. CLI Kullanımı (`unpeek protect`)

`unpeek` paketini geliştirme bağımlılığı olarak kurup CI/CD süreçlerinde veya yerel derlemelerde çalıştırın:

```bash
npm install -D unpeek
npx unpeek protect
```

`unpeek` komutu argümansız çalıştırıldığında yardım çıktısı basar. Alt komut verilmeden yalnızca bayrak iletildiğinde (örneğin `npx unpeek --dry-run`) `protect` varsayılır.

#### CLI Komutları ve Seçenekleri

| Komut / Bayrak | Açıklama | Varsayılan |
| :--- | :--- | :--- |
| `init [--dry-run] [--profile <ad>]` | Proje çatısını algılar, `withUnpeek` veya `postbuild` bağlar ve `.unpeek-maps/` kaydını ekler | |
| `protect` | Üretim istemci paketlerini yerinde korur (alt komutsuz yalnızca bayrak verildiğinde varsayılır) | |
| `check` | Sızan `.map` dosyaları, `sourceMappingURL` yorumları, yoksayma kuralları, Gzip bütçesi, `eval()`, `debugId` bütünlüğü ve `'plaintext-secret'` AST uyarıları için salt okunur CI kapısı | |
| `symbolicate` | `.unpeek-maps/` kullanarak üretim yığın izlerini yerelde çözümler (`--maps-dir`, `--trace`, `--file`) | |
| `--profile <ad>` | Hazır profil: `minimal`, `recommended` veya `strict` | `recommended` (Tier 2) |
| `--dry-run` | Dosyalara yazmadan bellek içinde dönüşüm ve Gzip farkını hesaplar (`init` / `protect`) | Kapalı |
| `--max-gzip-delta <sayı>` | Gzip artışı belirtilen yüzdeyi aşarsa hata verir (`protect` / `check`) | `15` (`check` için) |
| `--require-zero-eval` | Atfedilemeyen veya koruma sonrası eklenen `eval()` / `new Function()` çağrılarında `check` komutunu başarısız kılar | Kapalı |
| `--strict-csp` | `check` içinde sıfır-eval CSP denetimini etkinleştirir (`eval()` / `new Function()` kontrolünü zorunlu kılar) | Kapalı |
| `--json` | Makine tarafından okunabilir JSON çıktısı üretir (`check`) | Kapalı |
| `--out-dir <yol>` | İstemci çıktı klasörünü açıkça belirtir (ör. `dist/assets`, `.next/static/chunks`) | Otomatik tespit |
| `--seed <sayı>` | Deterministik 32-bit polimorfik derleme tohumu | Derleme başına rastgele |
| `--aggressive` | Tier 3 katı korumayı etkinleştirir (44-komutlu Micro-VM v2, WASM KDF, tuzlu kasa, Shader Kasası) | Kapalı |
| `--passive` | Pasif caydırıcı mod (konsol susturmadan `unpeek:tamper` olayı) | Varsayılan (`passive`) |
| `--gradual` | Kademeli caydırıcı mod (kurcalamada `console` çıktılarını susturur ve iç aramaları bozar) | Kapalı |
| `--detect-headless` | `navigator.webdriver`, `HeadlessChrome`, `__playwright`, `__puppeteer_evaluation_script__`, `__nightmare`, `frida` ve `_frida_` işaretçilerini kurcalama sayar | Kapalı |
| `--no-maps` | `.map` dosyalarını `.unpeek-maps/` klasörüne taşımak yerine kalıcı olarak siler | `.unpeek-maps/` içine taşır |
| `--min-string-length <sayı>` | Metin kasasına alınacak minimum metin uzunluğu | `4` |
| `--private-maps-dir <dizin>` | Özel kaynak haritası kasa klasörü | `.unpeek-maps` |
| `--no-shield` | Çalışma zamanı anti-tamper kalkanı enjeksiyonunu atlar | Giriş paketlerine eklenir |
| `-h, --help` | CLI yardım iletisini gösterir | |
| `-v, --version` | CLI sürüm numarasını gösterir | |

> [!NOTE]
> **Koruma Katmanları ve Profiller:**
> - **Tier 1 (`--profile minimal`):** Çağrı grafiği sıcak yol muafiyeti (`coldFlow: false`), `mangler.minLength: 1` ve `globalThis` çalışma zamanı kalkanı (`<%2` CPU ek yükü, `<%15` Gzip bütçesi).
> - **Tier 2 (`--profile recommended`, varsayılan):** 92 karakterli involutory metin kasası, yarı-lineer ve Rivest $\mathbb{Z}_{2^{32}}$ soğuk akış koruyucuları ile yerinde şifrelenen `Uint8Array` Shader Kasası ekler.
> - **Tier 3 (`--profile strict` / `--aggressive`):** `@unpeek-critical` fonksiyonlarını ve `critical.include` desenlerini 44-komutlu direct-threaded Micro-VM v2, `<1.2 KB` konak-bağlı WASM KDF (bit-özdeş JS yedeğiyle), 64-bit çağrı-noktası tuzlu kasa, bit düzeyinde MBA ve CWE-540 yol temizliği ile korur.

> [!IMPORTANT]
> **Çift-Paket Desteği (ESM & CommonJS):**
> `unpeek` ve tüm alt yol dışa aktarımları (`unpeek/config`, `unpeek/browser`, `unpeek/unplugin`, `unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/next`, `unpeek/next/adapter`, `unpeek/package.json`) hem ESM `import` hem CommonJS `require(...)` ile çalışır.
> ```javascript
> const unpeek = require('unpeek/vite');
> const { withUnpeek } = require('unpeek/next');
> const { protectProject, transformJavaScript } = require('unpeek');
> ```

### 3. Paketleyici Eklentileri ve Programatik API

Derleme sonrası CLI adımı yerine derleme yaşam döngüsünde bellek içi dönüşüm için [`unpeek/unplugin`](packages/unpeek/src/plugins/unplugin.ts) veya çatıya özgü alt yolları (`unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/next`, `unpeek/next/adapter`) kullanın.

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

**Next.js >= 16.2** için yapılandırmanızı `unpeek/next` alt yolundan `withUnpeek` ile sarın (`npx unpeek init` tarafından otomatik eklenir); bu yardımcı `adapterPath` üzerine `unpeek/next/adapter` yolunu kaydeder:

```js
import { withUnpeek } from 'unpeek/next';

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default withUnpeek(nextConfig);
```

> [!WARNING]
> **Yalnızca Güvenilir Bağlamlar (`upstreamAdapterPath`):**
> `withUnpeek` ve `createUnpeekNextAdapter`, `upstreamAdapterPath` veya `UNPEEK_UPSTREAM_ADAPTER_PATH` üzerinden mevcut bir adaptörü zincirler ve belirtilen modülü derleme sırasında dinamik olarak içe aktarır. Bu seçeneği yalnızca güvenilir proje bağlamlarında ayarlayın.

Next.js < 16.2 Webpack derlemelerinde eklentiyi istemci paketleriyle (`!isServer`) sınırlayın:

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

#### Programatik API

Kök `unpeek` giriş noktası `protectProject`, `transformJavaScript`, `initProject`, `checkProject`, `symbolicateStackTrace`, `PRESETS`, `defineConfig`, `loadUnpeekConfig`, `UnpeekError`, `isUnpeekError` işlevlerini ve genel TypeScript tiplerini dışa aktarır. Tüm API ayrıntıları için [`skills/unpeek/references/api.md`](skills/unpeek/references/api.md), v2.x geçiş notları için [`docs/MIGRATION_V3.md`](docs/MIGRATION_V3.md) belgelerine bakın.

```ts
import {
  transformJavaScript,
  protectProject,
  isUnpeekError,
} from 'unpeek';

try {
  const result = transformJavaScript(sourceCode, {
    seed: 0x7f3a91,
    minStringLength: 4,
    injectRuntimeShield: true,
    deterrentMode: 'passive',
  });
  console.log(result.hotPathReport);

  const summary = await protectProject({
    cwd: process.cwd(),
    profile: 'recommended',
    keepPrivateMaps: true,
    privateMapsDir: '.unpeek-maps',
  });
  console.log(summary.processedFiles, summary.gzipDeltaPercent);
} catch (err) {
  if (isUnpeekError(err)) {
    console.error(err.code, err.message);
  }
  throw err;
}
```

---

## Yapılandırma (`unpeek.config.*`)

Hem CLI hem paketleyici eklentileri proje kök dizininde şu öncelik sırasıyla yapılandırma dosyası arar:
1. `unpeek.config.js`
2. `unpeek.config.mjs`
3. `unpeek.config.cjs`
4. `unpeek.config.json`

`'unpeek/config'` (veya `'unpeek'`) içinden `defineConfig` yardımcısını içe aktarın. Geçersiz yapılandırma dosyaları `UnpeekError` (`ERR_CONFIG_INVALID` veya `ERR_CONFIG_LOAD`) fırlatır.

```javascript
// unpeek.config.mjs
import { defineConfig } from 'unpeek/config';

export default defineConfig({
  profile: 'recommended',
  target: 'browser',
  vault: {
    minStringLength: 4,
    cssFramework: 'tailwind',
    // fragmented: true ve fragmentCount: 4 yalnızca 'strict' profilinde otomatik etkindir
  },
  // scrubPaths: true yalnızca 'strict' profilinde otomatik etkindir ('recommended' içinde false)
  shield: {
    deterrentMode: 'passive',
    detectHeadless: false,
  },
  sourcemaps: {
    keepPrivate: true,
    vaultDir: '.unpeek-maps',
    stripComments: true,
  },
});
```

`extensions` notu: `DEFAULT_CONFIG.extensions` (`['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']`) paketleyici ve `unplugin` dönüşümleri için kullanılırken, CLI `protect` ve `check` içindeki `scanClientBundles` `extensions` belirtilmediğinde `SUPPORTED_EXTENSIONS` (`['.js', '.mjs', '.cjs']`) kümesini kullanır. Tüm `UnpeekConfig` alanları için [`packages/unpeek/README.tr.md`](packages/unpeek/README.tr.md) ve [`skills/unpeek/references/api.md`](skills/unpeek/references/api.md) belgelerine bakın.

---

## `.unpeek-maps/` Source Map Kasası ve Hata İzleme

`keepPrivateMaps` etkinleştirildiğinde (varsayılan), `unpeek` `.js.map` dosyalarını `.unpeek-maps/` dizinine taşır, korumalı JS paketleri ile kasadaki haritalara eşleşen deterministik SHA-256 `debugId` damgası basar ve genel paketlerden `//# sourceMappingURL=` yorumlarını temizler.

> [!CAUTION]
> **Konteyner Güvenliği Uyarısı (`.dockerignore`):**
> Konteyner imajı oluşturmadan önce `.dockerignore` dosyasına `.unpeek-maps/` ekleyin. Aksi halde `COPY . .` özel kaynak haritalarını imaj katmanına kopyalar. `unpeek`, `.dockerignore` mevcut olup `.unpeek-maps/` içermediğinde derleme sırasında uyarı basar.

```bash
# 1. Uygulamayı derleyin ve istemci paketlerini koruyun
npm run build

# 2. .unpeek-maps/ altındaki gizli haritaları Sentry veya Datadog'a yükleyin
npx @sentry/cli sourcemaps upload .unpeek-maps --release="$GIT_COMMIT_SHA"

# 3. Genel derleme çıktısını (.next/, dist/ veya build/) dağıtın
```

---

## Yapay Zeka Kodlama Ajanı Entegrasyonu

`unpeek`, [`skills/unpeek/SKILL.md`](skills/unpeek/SKILL.md) adresinde `skills/unpeek/references/` (`quickstart.md`, `frameworks.md`, `architecture.md`, `sourcemaps.md`, `api.md`, `recipes.md`) ve `skills/unpeek/agents/openai.yaml` dosyalarıyla birlikte bir Ajan Becerisi (Skill) içerir.

### Beceri Kurulumu

```bash
# Vercel Agent Skills CLI ile kurulum (SKILL.md, agents/openai.yaml ve references/ dosyalarını indirir)
npx skills add Woffluon/unpeek

# Veya bu deponun yerel klonundan kurulum
npx skills add .

# Belirli ajanlara onay istemeden global kurulum
npx skills add Woffluon/unpeek --agent claude-code codex cursor gemini-cli github-copilot opencode --global --yes
```

`npx skills` olmadan manuel kurulumda yalnızca `SKILL.md` değil, `agents/openai.yaml` ve tüm `references/*.md` dosyaları birlikte kopyalanmalıdır:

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

Sürüm ve dokümantasyon doğrulama betikleri (macOS/Linux üzerinde `pwsh` kullanın):

```powershell
powershell -File scripts/verify-docs.ps1
powershell -File scripts/test-versioning.ps1
powershell -File scripts/validate-version.ps1 -Message "fix: description"
powershell -File scripts/stage-release.ps1
```

[`packages/unpeek/benchmarks/overhead.bench.ts`](packages/unpeek/benchmarks/overhead.bench.ts) içindeki benchmark hedefleri:
- **Derleme / Dönüşüm Süresi:** `< 3000 ms`
- **Gzip Boyut Artışı:** Tier 1 ve Tier 2 paketlerde `< %15`
- **Çalışma Zamanı CPU Ek Yükü:** Tier 1 ve Tier 2 sıcak yollarda `< %2.00`
- **Düz Metin Sızıntı Oranı:** `minStringLength` koşulunu sağlayan soğuk metin sabitlerinde `%0`

## Lisans

[MIT Lisansı](./LICENSE) altında yayınlanmıştır.
