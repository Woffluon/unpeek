<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg">
    <img src="assets/banner-light.svg" alt="unpeek - call-graph aware client-side javascript protection" width="100%">
  </picture>
</p>

# unpeek

Zero-config, call-graph-aware client-side JavaScript protection and runtime anti-tamper toolkit with <2% CPU overhead and <15% Gzip delta.

[![License: MIT](https://img.shields.io/badge/License-MIT-0B1017.svg?style=flat-square)](LICENSE)
[![Hot-Path CPU](https://img.shields.io/badge/Hot--Path%20CPU-%3C2%25-06748C.svg?style=flat-square)](packages/unpeek/benchmarks/overhead.bench.ts)
[![Gzip Delta](https://img.shields.io/badge/Gzip%20Delta-%3C15%25-0B1017.svg?style=flat-square)](packages/unpeek/benchmarks/overhead.bench.ts)
[![Interactive Showcase](https://img.shields.io/badge/Showcase-Live%20Demo-06748C.svg?style=flat-square)](https://woffluon.github.io/unpeek)
[![Documentation](https://img.shields.io/badge/Docs-Dedicated%20Reference-0B1017.svg?style=flat-square)](https://woffluon.github.io/unpeek/docs)

English | [Türkçe](./README.tr.md) · [Interactive Showcase](https://woffluon.github.io/unpeek) · [Documentation](https://woffluon.github.io/unpeek/docs) · [Package Reference](./packages/unpeek/README.md) · [Brand Guidelines](./assets/brand/BRAND_GUIDELINES.md) · [Agent Architecture Guide](./AGENTS.md) · [AI Skill](./skills/unpeek/SKILL.md)

---

## Why unpeek?

Shipping a web application built with Next.js, Vite, or Webpack exposes client-side business logic, internal API endpoints, feature flags, and proprietary routines to browser developer tools and AST deobfuscators such as `webcrack` and `synchrony`.

Existing build tools leave a gap:
- **Standard minifiers (`esbuild`, `SWC`, `Terser`):** Strip whitespace and shorten local identifiers, leaving string literals, endpoint URLs, and control flow readable after formatting with DevTools Pretty-Print (`{}`).
- **Traditional AST obfuscators (`javascript-obfuscator`):** Apply control-flow flattening, `eval` wrappers, and eager string-array rotation to every function in the bundle. That inflates bundle size by 40% to 300% and degrades V8 TurboFan JIT inlining inside 60fps UI render loops.

`unpeek` combines static call-graph analysis with compile-time polymorphic transforms:

| Capability | Standard Minifiers (`Terser` / `SWC`) | Traditional AST Obfuscators | `unpeek` |
| :--- | :--- | :--- | :--- |
| **Runtime CPU Overhead** | ~0% | 15% to 85% (slows UI loops) | **< 2.0%** (Call-graph hot-path exemption) |
| **Gzip Bundle Growth** | 0% (Baseline) | +45% to +300% | **< 15%** (O(1) `kConst` string vault) |
| **String & Endpoint Protection** | Plaintext in bundle | Eager array rotation (high CPU) | **92-char involutory permutation + O(1) `kConst` / 64-bit salted vault** |
| **DevTools Pretty-Print (`{}`) Defense** | None | `debugger` loops (easily bypassed) | **`Function.prototype.toString()` FNV-1a integrity check** |
| **Source Map Isolation** | Manual CI scripts | Manual setup | **Automatic `.unpeek-maps/` vault + comment strip** |
| **Static Deobfuscator Resistance** | None | Fixed templates (fingerprinted by deobfuscators) | **Per-build polymorphic AST seed** |
| **SSR / Next.js Compatibility** | Native | Often breaks server hydration | **Client-only detection + SSR guard** |

### Protection Pipeline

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

1. **Call-Graph Hot-Path Exemption (`<2%` CPU Budget):** [`analyzeAstHotPaths`](packages/unpeek/src/ast/hot-path-detector.ts) traverses the file call graph bidirectionally before AST rewrites begin. Functions with loops (`for`, `while`, `do-while`, `for-of`), array higher-order callbacks (`.map`, `.filter`, `.reduce`, `.forEach`), `requestAnimationFrame` tickers, UI render components, and callees invoked from hot loops are placed in `hotExemptNodes`. Hot paths skip both opaque flow guards and string vault encoding, leaving V8 JIT loops untouched.
2. **O(1) Const-Array & 64-Bit Salted String Vaults (`<15%` Gzip Budget):** Cold string literals (`minStringLength >= 4`), static template quasis, secret-bearing object keys, and secret-bearing `RegExp` literals are encoded with a seed-shuffled 92-character involutory ASCII permutation (`P[P[c]] = c`) in Tier 2, or 64-bit call-site salted decoders backed by a `<1.2 KB` host-coupled WASM KDF (with bit-identical JS fallback) in Tier 3, alongside an in-place `Uint8Array` Shader Vault.
3. **Order-Independent `globalThis` Shield, MBA Guards & 44-Opcode Micro-VM v2:** Entry chunks inject an order-independent, `WorkerGlobalScope`-safe integrity IIFE (`verifyCodeIntegrity`) that catches `Function.prototype.toString()`, `Reflect.apply`, `Error.prepareStackTrace`, and `Proxy` stack traps, plus optional headless/automation checks (`--detect-headless`). Cold paths (`coldFlow: true`) receive semi-linear and Rivest $\mathbb{Z}_{2^{32}}$ opaque guards, while Tier 3 (`strict` / `--aggressive`) adds cold-path bitwise MBA and routes `@unpeek-critical` and sensitive handlers through a 44-opcode direct-threaded Micro-VM v2 (`OPCODE_COUNT = 44`, zero `eval()`). On tamper, `passive` mode dispatches an `unpeek:tamper` event without muting output; `gradual` mode silences `console` and corrupts internal lookups.
4. **Multi-Pass Source Map Vault (`.unpeek-maps/`) & Deterministic `debugId`:** [`protectProject`](packages/unpeek/src/core/protect.ts) flattens `.sections` index maps, composes $M_1 \circ M_2$ VLQ mappings (`chainSourceMaps`), stamps matching deterministic SHA-256 `debugId` values across JS bundles and vaulted `.map` files, relocates `.map` files into `.unpeek-maps/`, and strips `//# sourceMappingURL=` comments.

For low-level internals (WASM ABI derivation, cold-latch coupling, affine inverse MBA identities, and Micro-VM v2 opcodes), see [`skills/unpeek/references/architecture.md`](skills/unpeek/references/architecture.md) and [`packages/unpeek/README.md`](packages/unpeek/README.md).

---

## Quick Start

### 1. Project Setup (`npx unpeek init`)

Run the initializer from your project root (Next.js, Vite, Webpack, or vanilla JS):

```bash
npx unpeek init
```

This command runs three setup steps:
1. Detects your framework (`nextjs`, `vite`, `webpack`, or `vanilla`) from `package.json` and build config files.
2. For **Next.js >= 16.2**, wires `withUnpeek` from `unpeek/next` into `next.config.*` as a Build Adapter (so protection runs inside `onBuildComplete` without a `postbuild` script); for all other projects (including Next.js < 16.2), adds `"postbuild": "unpeek protect"` to `package.json`.
3. Appends `.unpeek-maps/` to `.gitignore`.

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
| `init [--dry-run] [--profile <name>]` | Detect project framework, wire `withUnpeek` or `postbuild`, and ignore `.unpeek-maps/` | |
| `protect` | Protect production client bundles in place (assumed when flags are passed without a subcommand) | |
| `check` | Read-only CI gate for leaked `.map` files, `sourceMappingURL` comments, ignore entries, Gzip budget, `eval()`, `debugId` integrity, and `'plaintext-secret'` AST warnings | |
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
| `--gradual` | Gradual deterrent mode (silences `console` and corrupts internal lookups on tamper) | Disabled |
| `--detect-headless` | Treat `navigator.webdriver`, `HeadlessChrome`, `__playwright`, `__puppeteer_evaluation_script__`, `__nightmare`, `frida`, and `_frida_` as tamper | Disabled |
| `--no-maps` | Permanently delete `.map` files instead of moving them to `.unpeek-maps/` | Moves to `.unpeek-maps/` |
| `--min-string-length <num>` | Minimum string length for the string vault | `4` |
| `--private-maps-dir <dir>` | Directory for vaulted private source maps | `.unpeek-maps` |
| `--no-shield` | Skip injecting the runtime anti-tamper shield | Injected into entry chunks |
| `-h, --help` | Show CLI help message | |
| `-v, --version` | Show CLI version number | |

> [!NOTE]
> **Protection Tiers & Presets:**
> - **Tier 1 (`--profile minimal`):** Call-graph hot-path exemption (`coldFlow: false`), `mangler.minLength: 1`, and `globalThis` runtime shield (`<2%` CPU overhead, `<15%` Gzip budget).
> - **Tier 2 (`--profile recommended`, default):** Adds the 92-char involutory string vault, semi-linear and Rivest $\mathbb{Z}_{2^{32}}$ cold-flow guards, and in-place `Uint8Array` Shader Vault.
> - **Tier 3 (`--profile strict` / `--aggressive`):** Targets `@unpeek-critical` functions and `critical.include` patterns with the 44-opcode direct-threaded Micro-VM v2, `<1.2 KB` host-coupled WASM KDF (with bit-identical JS fallback), 64-bit call-site salted vault, bitwise MBA, and CWE-540 path scrubbing.

> [!IMPORTANT]
> **Dual-Package Support (ESM & CommonJS):**
> `unpeek` and all subpath exports (`unpeek/config`, `unpeek/browser`, `unpeek/unplugin`, `unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/next`, `unpeek/next/adapter`, `unpeek/package.json`) support both ESM `import` and CommonJS `require(...)`.
> ```javascript
> const unpeek = require('unpeek/vite');
> const { withUnpeek } = require('unpeek/next');
> const { protectProject, transformJavaScript } = require('unpeek');
> ```

### 3. Bundler Plugins & Programmatic API

For build-time chunk transforms instead of a post-build CLI pass, use [`unpeek/unplugin`](packages/unpeek/src/plugins/unplugin.ts) or a framework subpath (`unpeek/vite`, `unpeek/webpack`, `unpeek/rollup`, `unpeek/esbuild`, `unpeek/rspack`, `unpeek/next`, `unpeek/next/adapter`).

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

For **Next.js >= 16.2**, wrap your config with `withUnpeek` from `unpeek/next` (wired automatically by `npx unpeek init`), which registers `unpeek/next/adapter` on `adapterPath`:

```js
import { withUnpeek } from 'unpeek/next';

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default withUnpeek(nextConfig);
```

> [!WARNING]
> **Trusted Context Only (`upstreamAdapterPath`):**
> `withUnpeek` and `createUnpeekNextAdapter` support chaining an existing adapter via `upstreamAdapterPath` or `UNPEEK_UPSTREAM_ADAPTER_PATH`, dynamically importing that module at build time. Only set this option in trusted project contexts.

For Next.js < 16.2 Webpack builds, restrict the plugin to client bundles (`!isServer`):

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

#### Programmatic API

The root `unpeek` entry exports `protectProject`, `transformJavaScript`, `initProject`, `checkProject`, `symbolicateStackTrace`, `PRESETS`, `defineConfig`, `loadUnpeekConfig`, `UnpeekError`, `isUnpeekError`, and public TypeScript types. See [`skills/unpeek/references/api.md`](skills/unpeek/references/api.md) for the full reference and [`docs/MIGRATION_V3.md`](docs/MIGRATION_V3.md) for v2.x migration notes.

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

## Configuration (`unpeek.config.*`)

Both the CLI and bundler plugins search for a configuration file in your project root in this order:
1. `unpeek.config.js`
2. `unpeek.config.mjs`
3. `unpeek.config.cjs`
4. `unpeek.config.json`

Import `defineConfig` from `'unpeek/config'` (or `'unpeek'`). Invalid configuration files throw `UnpeekError` (`ERR_CONFIG_INVALID` or `ERR_CONFIG_LOAD`).

```javascript
// unpeek.config.mjs
import { defineConfig } from 'unpeek/config';

export default defineConfig({
  profile: 'recommended',
  target: 'browser',
  vault: {
    minStringLength: 4,
    cssFramework: 'tailwind',
    // fragmented: true and fragmentCount: 4 are enabled automatically in the 'strict' profile
  },
  // scrubPaths: true is enabled automatically in the 'strict' profile (false in 'recommended')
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

Note on `extensions`: `DEFAULT_CONFIG.extensions` (`['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']`) applies to bundler and `unplugin` transforms, while `scanClientBundles` in CLI `protect` and `check` falls back to `SUPPORTED_EXTENSIONS` (`['.js', '.mjs', '.cjs']`) when `extensions` is omitted. See [`packages/unpeek/README.md`](packages/unpeek/README.md) and [`skills/unpeek/references/api.md`](skills/unpeek/references/api.md) for every `UnpeekConfig` field.

---

## `.unpeek-maps/` Source Map Vault & Error Tracking

When `keepPrivateMaps` is enabled (default), `unpeek` moves `.js.map` files into `.unpeek-maps/`, stamps matching deterministic SHA-256 `debugId` values across protected JS chunks and vaulted maps, and strips `//# sourceMappingURL=` comments from public chunks.

> [!CAUTION]
> **Container Security Advisory (`.dockerignore`):**
> List `.unpeek-maps/` in `.dockerignore` before building container images. Without this entry, `COPY . .` copies private source maps into the image layer. `unpeek` warns during builds when `.dockerignore` exists without `.unpeek-maps/`.

```bash
# 1. Build and protect client bundles
npm run build

# 2. Upload private source maps from .unpeek-maps/ to Sentry or Datadog
npx @sentry/cli sourcemaps upload .unpeek-maps --release="$GIT_COMMIT_SHA"

# 3. Deploy your public build output (.next/, dist/, or build/)
```

---

## AI Coding Agent Integration

`unpeek` includes an Agent Skill at [`skills/unpeek/SKILL.md`](skills/unpeek/SKILL.md) with on-demand guides under `skills/unpeek/references/` (`quickstart.md`, `frameworks.md`, `architecture.md`, `sourcemaps.md`, `api.md`, `recipes.md`) and `skills/unpeek/agents/openai.yaml`.

### Skill Installation

```bash
# Install via Vercel Agent Skills CLI (downloads SKILL.md, agents/openai.yaml, and references/)
npx skills add Woffluon/unpeek

# Or install from a local clone of this repository
npx skills add .

# Target specific agents globally without prompts
npx skills add Woffluon/unpeek --agent claude-code codex cursor gemini-cli github-copilot opencode --global --yes
```

For manual installation without `npx skills`, copy the full `skills/unpeek/` directory (including `SKILL.md`, `agents/openai.yaml`, and all `references/*.md` files) rather than `SKILL.md` alone:

```bash
mkdir -p .agents/skills/unpeek/references .agents/skills/unpeek/agents
curl -fsSL https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/SKILL.md -o .agents/skills/unpeek/SKILL.md
curl -fsSL https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/agents/openai.yaml -o .agents/skills/unpeek/agents/openai.yaml
for ref in quickstart frameworks architecture sourcemaps api recipes; do
  curl -fsSL "https://raw.githubusercontent.com/Woffluon/unpeek/main/skills/unpeek/references/${ref}.md" \
    -o ".agents/skills/unpeek/references/${ref}.md"
done
```

Invoke the skill in an agent session with `$unpeek`:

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

Release and documentation checks (use `pwsh` on macOS/Linux):

```powershell
powershell -File scripts/verify-docs.ps1
powershell -File scripts/test-versioning.ps1
powershell -File scripts/validate-version.ps1 -Message "fix: description"
powershell -File scripts/stage-release.ps1
```

Benchmark targets in [`packages/unpeek/benchmarks/overhead.bench.ts`](packages/unpeek/benchmarks/overhead.bench.ts):
- **Build / Transform Time:** `< 3000 ms`
- **Gzip Size Delta:** `< 15%` on Tier 1 and Tier 2 bundles
- **Runtime CPU Overhead:** `< 2.00%` on Tier 1 and Tier 2 hot paths
- **Plaintext Leak Rate:** `0%` for eligible cold string literals meeting `minStringLength`

## License

Released under the [MIT License](./LICENSE).
