<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./assets/banner-light.svg">
    <img src="./assets/banner-light.svg" alt="unpeek - call-graph aware client-side javascript protection" width="100%">
  </picture>
</p>

# unpeek

Zero-config, call-graph-aware client-side JavaScript protection and runtime anti-tamper toolkit with <2% CPU overhead and <15% Gzip delta.

[![License: MIT](https://img.shields.io/badge/License-MIT-0B1017.svg?style=flat-square)](https://github.com/Woffluon/unpeek/blob/main/LICENSE)
[![Hot-Path CPU](https://img.shields.io/badge/Hot--Path%20CPU-%3C2%25-06748C.svg?style=flat-square)](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/benchmarks/overhead.bench.ts)
[![Gzip Delta](https://img.shields.io/badge/Gzip%20Delta-%3C15%25-0B1017.svg?style=flat-square)](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/benchmarks/overhead.bench.ts)
[![Interactive Showcase](https://img.shields.io/badge/Showcase-Live%20Demo-06748C.svg?style=flat-square)](https://woffluon.github.io/unpeek)
[![Documentation](https://img.shields.io/badge/Docs-Dedicated%20Reference-0B1017.svg?style=flat-square)](https://woffluon.github.io/unpeek/docs)

English | [Türkçe](./README.tr.md) · [Interactive Showcase](https://woffluon.github.io/unpeek) · [Documentation](https://woffluon.github.io/unpeek/docs) · [Brand Guidelines](https://github.com/Woffluon/unpeek/blob/main/assets/brand/BRAND_GUIDELINES.md) · [Agent Architecture Guide](https://github.com/Woffluon/unpeek/blob/main/AGENTS.md) · [AI Skill](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/SKILL.md)

---

## Why unpeek?

Shipping a web application built with Next.js, Vite, or Webpack exposes client-side business logic, internal API endpoints, feature flags, and proprietary routines to browser developer tools and AST deobfuscators such as `webcrack` and `synchrony`.

Existing tools impose a steep trade-off:
- **Standard minifiers (`esbuild`, `SWC`, `Terser`):** Strip whitespace and shorten local identifiers, leaving string literals, endpoint URLs, and control flow readable after formatting with DevTools Pretty-Print (`{}`).
- **Traditional AST obfuscators (`javascript-obfuscator`):** Apply control-flow flattening, `eval` wrappers, and eager string-array rotation to every function in the bundle. This inflates bundle sizes by 40% to 300%, degrades V8 TurboFan JIT inlining in 60fps UI render loops, and can freeze the browser.

`unpeek` resolves this trade-off by pairing static call-graph analysis with compile-time polymorphic transforms:

| Capability | Standard Minifiers (`Terser` / `SWC`) | Traditional AST Obfuscators | `unpeek` |
| :--- | :--- | :--- | :--- |
| **Runtime CPU Overhead** | ~0% | 15% to 85% (throttles UI loops) | **< 2.0%** (Call-graph hot-path exemption) |
| **Gzip Bundle Growth** | 0% (Baseline) | +45% to +300% | **< 15%** (O(1) `kConst` string vault) |
| **String & Endpoint Encryption** | Plaintext in bundle | Eager array rotation (high CPU) | **92-char involutory permutation + O(1) `kConst` / 64-bit salted vault** |
| **DevTools Pretty-Print (`{}`) Defense** | None | `debugger` loops (easily bypassed) | **`Function.prototype.toString()` FNV-1a integrity** |
| **Source Map Isolation** | Manual CI scripts | Manual configuration | **Automatic `.unpeek-maps/` vault + comment strip** |
| **Static Deobfuscator Resistance** | None | Fixed templates (fingerprinted by deobfuscators) | **Per-build polymorphic AST seed** |
| **SSR / Next.js Compatibility** | Native | Often breaks server hydration | **Client-only detection + SSR guard** |

### Core Architecture

```mermaid
flowchart TD
  A["Client Build Output (.next/static, dist/assets, build/static)"] --> B["Framework Detector (detectTargetFramework)"]
  B --> C["Source Map Relocation (relocateSourceMaps, stripComments: false)"]
  C -->|Move .map files| D[".unpeek-maps/ (Private Vault)"]
  C --> E["Client JS Bundles (.js, .mjs, .cjs)"]
  E --> F["Strip sourceMappingURL Comments (stripSourceMapComments)"]
  F --> G["AST Hot-Path Analysis (analyzeAstHotPaths)"]
  G -->|Loops, Array HOFs, rAF, UI Renders| H["Hot Nodes (hotExemptNodes: Skipped by Vault and Flow Guard)"]
  G -->|Cold Functions| I["Optional Cold-Flow MBA Guards (applyColdFlowGuard) and Tier 3 Micro-VM (applyMicroVm, 44 Opcodes)"]
  H --> J["Polymorphic Identifier Mangler (applyPolymorphicMangler)"]
  I --> J
  J -->|Cold nodes only; hotExemptNodes skipped| K["String Vault (applyStringVault / applySaltedStringVault)"]
  K --> L["Runtime Integrity Shield (generateRuntimeShield) and Multi-Pass Source Map Chaining"]
  L --> M["Protected Production Bundles"]
```

1. **Call-Graph Hot-Path Exemption (`<2%` CPU Budget)**
   Before modifying an AST node, [`analyzeAstHotPaths`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/ast/hot-path-detector.ts) traverses the file call graph bidirectionally. Functions containing loops (`for`, `while`, `do-while`, `for-of`), array higher-order callbacks (`.map`, `.filter`, `.reduce`, `.forEach`), `requestAnimationFrame` tickers, React/UI render components (PascalCase components carrying JSX `createElement`/`_jsx` or `use*` hook/HOC UI signals), and callees invoked from hot loops are flagged in `hotExemptNodes`. `unpeek` exempts hot paths from both opaque control-flow guards and string vault encoding while protecting cold functions (such as license checks, request signers, and auth validators). Source Map v3 `sourcesContent`/`names` and VLQ mappings ([`sourcemap-critical.ts`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/ast/sourcemap-critical.ts)) preserve `/*! @unpeek-critical */` and `critical.include` targeting even after bundlers strip comments or rename symbols.
2. **O(1) Const-Array & 64-Bit Salted String Vaults (`<15%` Gzip Budget)**
   Cold string literals (`minStringLength >= 4`), static quasis inside interpolated `TemplateLiteral` nodes (`ToPrimitive("string")` evaluation order preserved; tagged templates, dynamic `import()`, asset URLs, and ES2022 string module specifiers exempted), non-computed secret-bearing object keys, and secret-bearing `RegExp` literals wrapped as `new RegExp(vault(...), flags)` are encoded with a seed-shuffled 92-character involutory ASCII permutation (`P[P[c]] = c`) in Tier 2, or 64-bit call-site salted decoders (`computeCallSiteSalt64`) backed by a `<1.2 KB` host-coupled WASM KDF (with bit-identical JS fallback) in Tier 3, alongside an in-place re-encrypting `Uint8Array` + `TextDecoder` Shader Vault. Binary/Base64 WASM payloads (`AGFzbQE`), binary `data:` URIs, and large pure Base64 blobs are exempted from double-encoding.
3. **Order-Independent `globalThis` Shield, Non-Linear MBA & 44-Opcode Tier 3 Micro-VM v2**
   Entry chunks (discovered via bundler manifests or bounded HTML `<script>`, relative-import, and `Worker`/`SharedWorker` entry-graph traversal) inject an order-independent, `WorkerGlobalScope`-safe integrity IIFE ([`verifyCodeIntegrity`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/runtime/integrity-guard.ts)) checking `Function.prototype.toString()`, `Reflect.apply`, `Error.prepareStackTrace`, and `Error.prototype.stack` `Proxy` traps, plus synchronous `detectHeadless` checks when enabled. Cold paths (`coldFlow: true`) receive semi-linear and degree-3 Rivest $\mathbb{Z}_{2^{32}}$ QNR predicates (`MAX_COLD_GUARDS_PER_CHUNK = 12`). Tier 3 / `--aggressive` adds cold-path `^`/`|`/`&` bitwise affine MBA substitution (up to 8 sites per chunk) and routes `@unpeek-critical` and sensitive validation handlers into a 44-opcode direct-threaded Micro-VM v2 (`OPCODE_COUNT = 44`, zero `eval()`). Tamper response is governed by `deterrentMode`:
   - `passive` (default for CLI `protect` and `unplugin`): Dispatches an `unpeek:tamper` event on `self`/`globalThis` without console muting or visible breakage.
   - `gradual` (`--gradual` or `deterrentMode: 'gradual'`): Progressively corrupts internal runtime lookups and silences `console` output on tamper.
4. **Multi-Pass Source Map Vault (`.unpeek-maps/`) & Automatic SHA-256 `debugId`**
   [`protectProject`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/core/protect.ts) flattens ECMA-426 `.sections` index maps, composes multi-pass $M_1 \circ M_2$ VLQ mappings (`chainSourceMaps`), stamps matching deterministic SHA-256 `debugId` values across JS bundles and vaulted `.map` files whenever `keepPrivateMaps: true`, relocates `.map` files into `.unpeek-maps/`, and strips `//# sourceMappingURL=` comments.

See [`skills/unpeek/references/architecture.md`](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/references/architecture.md) for the full technical breakdown of WASM ABI derivation, cold-latch coupling, affine-inverse MBA forms, and Micro-VM v2 bytecode execution.

---

## Quick Start

### 1. Project Setup (`npx unpeek init`)

Run the initializer from your project root (Next.js, Vite, Webpack, or vanilla JS):

```bash
npx unpeek init
```

This command performs three setup actions:
1. Detects your framework (`nextjs`, `vite`, `webpack`, or `vanilla`) from `package.json` and build config files.
2. For **Next.js >= 16.2**, wires `withUnpeek` from `unpeek/next` into `next.config.*` as a Build Adapter (so protection runs inside `onBuildComplete` without a `postbuild` script); for all other frameworks (including Next.js < 16.2), adds `"postbuild": "unpeek protect"` to your `package.json` scripts.
3. Appends `.unpeek-maps/` to `.gitignore` so extracted source maps stay out of version control.

### 2. CLI Usage (`unpeek protect`)

Install `unpeek` as a development dependency and run it in CI/CD or local builds:

```bash
npm install -D unpeek
npx unpeek protect
```

Running `unpeek` with no arguments prints help. When flags are passed without a subcommand (for example `npx unpeek --dry-run`), `protect` is assumed.

#### CLI Commands & Options

| Command / Flag | Description | Default |
| :--- | :--- | :--- |
| `init [--dry-run] [--profile <name>]` | Detect project framework, configure `withUnpeek` or `postbuild`, and ignore `.unpeek-maps/` | |
| `protect` | Protect production client bundles in place (assumed when flags are passed without a subcommand) | |
| `check` | Read-only CI gate for leaked `.map` files, `sourceMappingURL` comments, ignore entries, Gzip budget, `eval()`, `debugId` integrity, and Acorn AST `'plaintext-secret'` warnings (`CheckOptions.failOnPlaintextSecrets: true` promotes secret findings to errors) | |
| `symbolicate` | Resolve production stack traces locally using `.unpeek-maps/` (`--maps-dir`, `--trace`, `--file`) | |
| `--profile <name>` | Preset profile: `minimal`, `recommended`, or `strict` | `recommended` (Tier 2) |
| `--dry-run` | Compute transform and Gzip delta in memory without writing files (`init` / `protect`) | Disabled |
| `--max-gzip-delta <num>` | Fail if Gzip delta exceeds percentage (`protect` / `check`) | `15` (for `check`) |
| `--require-zero-eval` | Fail `check` if unattributed or post-protection `eval()` / `new Function()` calls exist | Disabled |
| `--strict-csp` | Enforce zero-eval CSP gate in `check` (enables strict `eval()` / `new Function()` check) | Disabled |
| `--json` | Output machine-readable JSON (`check`) | Disabled |
| `--out-dir <path>` | Explicit client output directory override (e.g., `dist/assets`, `.next/static/chunks`) | Auto-detected |
| `--seed <number>` | Deterministic 32-bit polymorphic build seed | Random per build |
| `--aggressive` | Enable Tier 3 strict protection (44-opcode Micro-VM v2, WASM KDF, salted vault, Shader Vault) | Disabled |
| `--passive` | Passive deterrent mode (`unpeek:tamper` event without console muting) | Default (`passive`) |
| `--gradual` | Gradual deterrent mode (silences `console` and corrupts runtime state on tamper) | Disabled |
| `--detect-headless` | Treat `navigator.webdriver`, `HeadlessChrome`, `__playwright`, `__puppeteer_evaluation_script__`, `__nightmare`, `frida`, and `_frida_` as tamper | Disabled |
| `--no-maps` | Permanently delete `.map` files instead of moving them to `.unpeek-maps/` | Moves to `.unpeek-maps/` |
| `--min-string-length <num>` | Minimum string length for the string vault | `4` |
| `--private-maps-dir <dir>` | Directory to store vaulted private source maps | `.unpeek-maps` |
| `--no-shield` | Skip injecting the runtime anti-tamper deterrent shield | Injected into entry chunks |
| `-h, --help` | Show CLI help message | |
| `-v, --version` | Show CLI version number | |

> [!NOTE]
> **Protection Tiers & Presets:**
> - **Tier 1 (`--profile minimal`):** Call-graph hot-path exemption (`coldFlow: false`), `mangler.minLength: 1`, and order-independent `globalThis` runtime shield (`<2%` CPU overhead, `<15%` Gzip budget).
> - **Tier 2 (`--profile recommended` / Default):** Adds the 92-char involutory string vault (including interpolated `TemplateLiteral` static quasis and secret-bearing `RegExp` literals), semi-linear MBA + degree-3 Rivest QNR & unsigned/affine-inverse MBA predicates, and in-place `Uint8Array` Shader Vault.
> - **Tier 3 (`--profile strict` / `--aggressive`):** Targets `@unpeek-critical` enclaves and `critical.include` patterns with the 44-opcode direct-threaded Micro-VM v2, shared `<1.2 KB` host-coupled WASM KDF (with bit-identical JS fallback), 64-bit call-site salted decoders, cold-path `^`/`|`/`&` affine bitwise MBA, and CWE-540 path scrubbing.
>
> Bundler plugins run at post-minify hooks (Vite `enforce: 'post'` `generateBundle` + `worker.plugins`, Webpack/Rspack `processAssets`, esbuild `onEnd`, Rollup `renderChunk`, Next.js `.next/build-manifest.json`), and Service Workers / Web Workers (`sw.js`, `*.worker.js`) are isolated by default unless `target: 'worker'`.

> [!IMPORTANT]
> **Native CommonJS & ESM Dual-Package Support:**
> `unpeek` and all subpaths (`unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/unplugin`, `unpeek/next`, `unpeek/next/adapter`, `unpeek/config`, `unpeek/browser`, `unpeek/package.json`) natively support both ESM `import` and CommonJS `require(...)`. Bundler subpaths expose a `default` export in CJS:
> ```javascript
> const unpeek = require('unpeek/vite');
> const { withUnpeek } = require('unpeek/next');
> const { protectProject, transformJavaScript } = require('unpeek');
> ```

### 3. Universal Bundler Plugin (`unpeek/unplugin`)

For in-memory chunk transformations during the bundler build lifecycle rather than a post-build CLI pass, use [`unpeek/unplugin`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/src/plugins/unplugin.ts) or a dedicated subpath (`unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`):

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

For **Next.js >= 16.2**, use `withUnpeek` from `unpeek/next` (wired automatically by `npx unpeek init`), which sets `adapterPath` to `unpeek/next/adapter`. `withUnpeek` / `createUnpeekNextAdapter` injects a deterministic `outputHashSalt` during production builds to avoid Vercel immutable chunk hash collisions, exempts `TURBOPACK.push` headers while encrypting module factory bodies, and falls back to `.vercel/output/static/_next/static` when `.next/static` is empty:

```js
import { withUnpeek } from 'unpeek/next';

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default withUnpeek(nextConfig);
```

> [!WARNING]
> **Trusted Context Only (`upstreamAdapterPath`):**
> `withUnpeek` / `createUnpeekNextAdapter` supports chaining an existing adapter via `upstreamAdapterPath` or `UNPEEK_UPSTREAM_ADAPTER_PATH`, dynamically importing the specified module at build time. Only set this option in trusted project contexts.

For Next.js < 16.2 Webpack builds, scope the plugin to client bundles (`!isServer`) so Node.js server chunks keep their native stack traces:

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

#### Programmatic API & Package Exports

The root `unpeek` entry exposes `protectProject`, `transformJavaScript`, `initProject`, `checkProject`, `symbolicateStackTrace`, `PRESETS`, `defineConfig`, `loadUnpeekConfig`, `UnpeekError`, `isUnpeekError`, `UnpeekErrorCode`, and public TypeScript types (`UnpeekProfile`, `UnpeekDiagnostic`, `TransformResult`), while bundler integrations and config helpers live on dedicated subpaths (`unpeek/config`, `unpeek/browser`, `unpeek/next`, `unpeek/next/adapter`, `unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/unplugin`, `unpeek/package.json`). See [Migration Guide (v3.0.0)](https://github.com/Woffluon/unpeek/blob/main/docs/MIGRATION_V3.md) for breaking changes from v2.x and [`skills/unpeek/references/api.md`](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/references/api.md) for the full API reference.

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
    console.log('Skipped:', result.skippedReason);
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

## Configuration (`unpeek.config.js` / `.mjs` / `.cjs` / `.json`)

Both the CLI and bundler plugins discover configuration files in your project root in this priority order:
1. `unpeek.config.js`
2. `unpeek.config.mjs`
3. `unpeek.config.cjs`
4. `unpeek.config.json`

### Type-Safe Configuration (`defineConfig`)

Import `defineConfig` from `'unpeek/config'` (also re-exported from `'unpeek'`). Malformed or non-object configuration files throw an `UnpeekError` (`ERR_CONFIG_INVALID` or `ERR_CONFIG_LOAD`).

```javascript
// unpeek.config.mjs (recommended defaults shown; strict-only options are noted)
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

  // DEFAULT_CONFIG.extensions is ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'] for bundler/unplugin transforms;
  // CLI scanClientBundles falls back to SUPPORTED_EXTENSIONS (['.js', '.mjs', '.cjs']) when extensions is omitted.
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
    // 'strict' profile defaults (disabled/unset in 'recommended'):
    // fragmented: true,
    // fragmentCount: 4,
  },

  // Enabled by default in 'strict' profile (false in 'recommended')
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

For JSON configurations (`unpeek.config.json`):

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

## `.unpeek-maps/` Source Map Vault & Sentry Workflow

When `keepPrivateMaps` is enabled (default), `unpeek` relocates all `.js.map` files from your public output directory into `.unpeek-maps/` while preserving relative filenames, generates identical deterministic SHA-256 `debugId` stamps across the protected `.js` bundle and vaulted `.map` file, resolves `/*! @unpeek-critical */` annotations via Source Map v3 when bundlers strip comments, and strips `//# sourceMappingURL=` directives from public `.js` chunks.

> [!CAUTION]
> **Container Security Advisory (`.dockerignore`):**
> Add `.unpeek-maps/` to `.dockerignore` when packaging web applications with Docker. Without it, `COPY . .` copies private source maps into the container image layer. `unpeek` audits `.dockerignore` during build execution and prints a warning if the entry is missing.

```bash
# 1. Build your app and run unpeek (automatically triggered if wired via postbuild)
npm run build

# 2. Upload the private source maps from .unpeek-maps/ to Sentry or Datadog
npx @sentry/cli sourcemaps upload .unpeek-maps --release="$GIT_COMMIT_SHA"

# 3. Deploy your public build folder (.next/, dist/, or build/)
```

---

## AI Coding Agent Integration

`unpeek` ships with an Agent Skill ([`skills/unpeek/SKILL.md`](https://github.com/Woffluon/unpeek/blob/main/skills/unpeek/SKILL.md)) containing `agents/openai.yaml` and six modular guides under `skills/unpeek/references/` (`quickstart.md`, `frameworks.md`, `architecture.md`, `sourcemaps.md`, `api.md`, `recipes.md`).

### Skill Installation

```bash
# Standard installation via Vercel Agent Skills CLI
npx skills add Woffluon/unpeek

# Local repository installation
npx skills add .

# Global installation across specific agents without prompts
npx skills add Woffluon/unpeek --agent claude-code codex cursor gemini-cli github-copilot opencode --global --yes
```

For manual installation without `npx skills`, copy `SKILL.md`, `agents/openai.yaml`, and all `references/*.md` files:

```bash
mkdir -p .agents/skills/unpeek/references .agents/skills/unpeek/agents
curl -fsSL https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/SKILL.md -o .agents/skills/unpeek/SKILL.md
curl -fsSL https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/agents/openai.yaml -o .agents/skills/unpeek/agents/openai.yaml
for ref in quickstart frameworks architecture sourcemaps api recipes; do
  curl -fsSL "https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/references/${ref}.md" \
    -o ".agents/skills/unpeek/references/${ref}.md"
done
```

Invoke the skill in an agent session using `$unpeek`:

```text
$unpeek Protect this build with passive telemetry and seed 0x7f4a2c.
```

---

## Verification, Testing & Benchmarks

```bash
pnpm install
pnpm run typecheck
pnpm --filter unpeek run test
pnpm --filter unpeek run test:coverage
pnpm --filter unpeek run bench
pnpm run build
```

Benchmark output targets ([`packages/unpeek/benchmarks/overhead.bench.ts`](https://github.com/Woffluon/unpeek/blob/main/packages/unpeek/benchmarks/overhead.bench.ts)):
- **Build / Transform Time:** `< 3000 ms`
- **Gzip Size Delta:** `< 15%` on Tier 1 and Tier 2 production application bundles
- **Runtime CPU Overhead:** `< 2.00%` on Tier 1 and Tier 2 hot paths
- **Plaintext Leak Rate:** `0%` for eligible cold string literals meeting `minStringLength`

## License

Released under the [MIT License](https://github.com/Woffluon/unpeek/blob/main/LICENSE).
