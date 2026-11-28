---
name: unpeek
description: Zero-config, call-graph-aware client-side JavaScript protection, anti-reverse-engineering, and source map security for Next.js, Vite, Webpack, Rspack, Rollup, Esbuild, and Vanilla JS.
license: MIT
metadata:
  author: Woffluon
  version: 4.3.0
---

# unpeek Skill

unpeek hardens compiled client JavaScript bundles and isolates production source maps within `<2%` runtime CPU overhead and `<15%` Gzip delta on Tier 1 and Tier 2 builds.

## Agent Policy

- **Language**: Reply in the user's prompt language (such as Turkish or English).
- **Technical fidelity**: Keep exact CLI flags, API symbols, and config keys from `references/` (`npx unpeek protect`, `.unpeek-maps/`, `deterrentMode: 'passive'`).
- **Client-only boundary**: Protect compiled browser assets (`.next/static/chunks`, `dist/assets`) and leave server/SSR bundles (`.next/server`) untouched.

## Quick Workflow

1. **Initialize**: Run `npx unpeek init` (with optional `--dry-run` or `--profile <minimal|recommended|strict>`) to wire `"postbuild": "unpeek protect"` (or `withUnpeek` for Next.js >= 16.2) and add `.unpeek-maps/` to `.gitignore`.
2. **Configure (optional)**: Create `unpeek.config.js`, `unpeek.config.mjs`, `unpeek.config.cjs`, or `unpeek.config.json` (`.ts` config files are not loaded) with `defineConfig` and `PRESETS`.
3. **Build**: Run your production build (`npm run build`).
4. **Protect**: Run `npx unpeek protect` (or via `postbuild`). Use `--profile`, `--aggressive`, `--dry-run`, or `--max-gzip-delta <percent>` as needed.
5. **Verify and symbolicate**: Run `npx unpeek check` as a read-only CI gate and `npx unpeek symbolicate` to resolve stack traces locally from `.unpeek-maps/`.

## Defense Tiers (Tiers 1 to 3)

- **Tier 1 (`minimal`)**: Hot-path exemption (`TRUE_HOT_60FPS`, `SHALLOW_RENDER_COMPONENT`, `SERIALIZED_WORKER`), `coldFlow: false`, `mangler.minLength: 1`, and `injectRuntimeShield` defaulting to `false` in `protectProject`.
- **Tier 2 (`recommended`, default)**: Adds the 92-character involutory string vault, `>=4`-var semi-linear MBA + degree-3 Rivest $\mathbb{Z}_{2^{32}}$ QNR guards, in-place `Uint8Array` shader vault, and synchronous `globalThis` shield.
- **Tier 3 (`strict` / `--aggressive`)**: Targets `@unpeek-critical` or `critical.include` functions with a 44-opcode direct-threaded Micro-VM v2 (no `eval()` or `new Function()`), `<1.2 KB` singleton WASM KDF (with JS fallback), 64-bit salted vault, and CWE-540 path scrubbing.

## Reference Navigation

- **CLI and setup**: [Quickstart Guide](references/quickstart.md) (`init`, `protect`, `check`, `symbolicate`, config setup, and all CLI flags including `--strict-csp` and `--json`).
- **Framework integrations**: [Frameworks Guide](references/frameworks.md) (Next.js `unpeek/next` & `unpeek/next/adapter`, `unpeek/vite`, `unpeek/webpack`, `unpeek/rspack`, `unpeek/rollup`, `unpeek/esbuild`, and `unpeek/unplugin`).
- **Architecture and budgets**: [Architecture Guide](references/architecture.md) (Tiers 1 to 3, hot-path exemption, shader vault, 44-opcode Micro-VM v2, WASM KDF, runtime shield, and `overhead.bench.ts` budgets).
- **Source map security**: [Source Maps Guide](references/sourcemaps.md) (`.unpeek-maps/` vaulting, `sourceMappingURL` stripping, `debugId` sync, `unpeek check`, `unpeek symbolicate`, Sentry/Datadog, and `.dockerignore`).
- **Programmatic API**: [API Reference](references/api.md) (`protectProject`, `transformJavaScript`, `initProject`, `checkProject`, `symbolicateStackTrace`, `PRESETS`, `defineConfig`, `loadUnpeekConfig`, `UnpeekError`, and TypeScript types).
- **Operational recipes**: [Recipes Guide](references/recipes.md) (Next.js SSR hydration fixes, telemetry hooks, and deterministic CI seeds).
