# Framework Integrations and Bundler Setup

unpeek runs postbuild CLI scanning and bundler-level AST transforms across Next.js, Vite, Webpack, Rspack, Rollup, Esbuild, and Vanilla JS projects.

## 1. Automatic Framework Detection Matrix

When running `npx unpeek protect` without `--out-dir`, unpeek evaluates package dependencies and directory structures in order:

| Framework | Detection Criteria | Default Protected Output Directory |
| :--- | :--- | :--- |
| **Next.js** | `next` in `package.json` or `.next/` directory | `.next/static/chunks` (Static Export: `out/_next/static/chunks` or `out`) |
| **Vite** | `vite` in `package.json` or `dist/assets/` | `dist/assets` (falls back to `dist`) |
| **Webpack** | `webpack`, `react-scripts`, or `@rspack/core` | `dist` (falls back to `build`) |
| **Vanilla JS** | Fallback scan across candidate folders | First match among `out/_next/static/chunks`, `.next/static/chunks`, `.vercel/output/static/_next/static`, `dist/assets`, `dist`, `build`, or `public` |

## 2. Next.js Integration

### Client vs. SSR Boundary
unpeek restricts protection to browser assets:
- **Client assets**: `.next/static/chunks` and `out/_next/static/chunks` are protected.
- **Server assets excluded**: Directories matching `server`, `ssr`, or `node_modules` are skipped.
- **Reason**: Keeps server stack traces readable in Datadog and Sentry, avoids SSR hydration mismatches, and adds zero overhead on the Node runtime.

### Option A: Postbuild CLI
Add to `package.json`:
```json
{
  "scripts": {
    "build": "next build",
    "postbuild": "unpeek protect"
  }
}
```

### Static Exports (`output: 'export'`)
For static exports (`next export` or Next 13.3+ `output: 'export'`), unpeek discovers `out/_next/static/chunks` or `out`. You can also pass `--out-dir` explicitly:
```bash
npx unpeek protect --out-dir out
```

### Custom Build Directory (`distDir`)
When Next.js uses a custom output directory (for example `distDir: 'build'`), unpeek reads `distDir` from `next.config.*` automatically. You can also set `distDir` in `unpeek.config.mjs`, `unpeek.config.js`, `unpeek.config.cjs`, or `unpeek.config.json` (`.ts` config files are not loaded):

```js
// unpeek.config.mjs
import { defineConfig } from 'unpeek';

export default defineConfig({
  framework: 'nextjs',
  next: {
    distDir: 'build', // Protects build/static/chunks; excludes build/server
  },
});
```

### Option B: Next.js >= 16.2 Build Adapter (`unpeek/next` and `unpeek/next/adapter`)
For Next.js >= 16.2 (including Turbopack), wrap your config with `withUnpeek` from `unpeek/next` (wired automatically by `npx unpeek init`). `withUnpeek` checks the Next.js build `phase` when wrapping a config function (skipping non-production phases like `phase-development-server`), sets `adapterPath` to `unpeek/next/adapter`, passes options through the `RegExp`-safe `UNPEEK_NEXT_OPTIONS` bridge, and injects a deterministic `outputHashSalt` (`VERCEL_DEPLOYMENT_ID` / `VERCEL_GIT_COMMIT_SHA` / `GITHUB_SHA` + profile) in `modifyConfig` so Vercel immutable chunk hashes stay unique across profiles. During `onBuildComplete`, `unpeek/next/adapter` delegates to `createUnpeekNextAdapter`, URL-decodes `outputs.staticFiles` paths (`%28public%29`, `%5Bparam%5D`), falls back to `.vercel/output/static/_next/static` when `.next/static` has no JS bundles, and discovers entry chunks from `.next/build-manifest.json` (`rootMainFiles` and `pages`).

```js
// next.config.mjs (or CommonJS: const { withUnpeek } = require('unpeek/next');)
import { withUnpeek } from 'unpeek/next';

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default withUnpeek(nextConfig);
```

> **Security Note:** `upstreamAdapterPath` / `UNPEEK_UPSTREAM_ADAPTER_PATH` dynamically imports an upstream adapter module at build time. Only set it in trusted project contexts.

### Option C: `next.config.mjs` with Webpack Plugin (Next.js < 16.2)
For chunk protection during Webpack compilation:
```js
// next.config.mjs
import unpeek from 'unpeek/webpack';

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { dev, isServer }) => {
    if (!dev && !isServer) {
      config.plugins.push(
        unpeek({
          deterrentMode: 'passive',
          minStringLength: 4,
        })
      );
    }
    return config;
  },
};

export default nextConfig;
```

## 3. Vite Integration

`unpeek/vite` sets `enforce: 'post'` and `apply: 'build'`, transforms chunks inside `generateBundle` (after Vite minification and chunk splitting), and wires `worker.plugins` through `config()` so Web Worker chunks receive worker-safe protection.

### Subpath Import (`unpeek/vite`)
```ts
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import unpeek from 'unpeek/vite';

export default defineConfig({
  plugins: [
    react(),
    unpeek({
      deterrentMode: 'passive',
      minStringLength: 4,
    }),
  ],
  build: {
    sourcemap: true, // unpeek extracts maps when running postbuild or chains maps in bundle
  },
});
```

### Custom Output Directory (`unpeek.config.mjs` / `unpeek.config.json`)
When Vite sets custom `build.outDir` or `build.assetsDir`, unpeek detects them from `vite.config.*`, or you can declare them in `unpeek.config.mjs`, `unpeek.config.js`, `unpeek.config.cjs`, or `unpeek.config.json`:

```js
// unpeek.config.mjs
import { defineConfig } from 'unpeek';

export default defineConfig({
  framework: 'vite',
  vite: {
    outDir: 'custom-dist',
    assetsDir: 'assets',
  },
});
```

## 4. Webpack and Rspack Integration

### Subpath Import (`unpeek/webpack` and `unpeek/rspack`)
`unpeek` and all subpaths support ESM `import` and CommonJS `require(...)`. Both `unpeek/webpack` (`webpackPlugin` / `unpeekWebpack`) and `unpeek/rspack` (`rspackPlugin` / `unpeekRspack`) hook into `thisCompilation` -> `processAssets` (`PROCESS_ASSETS_STAGE_OPTIMIZE_INLINE`) to transform emitted client chunks, strip `//# sourceMappingURL=`, and compose `.map` files. Bundler plugins accept `UnpeekPluginOptions` directly (`seed`, `deterrentMode`, `detectHeadless`, `injectRuntimeShield`, `minStringLength`, `aggressive`, `profile`, `tier`, `critical`) and expect full `UnpeekConfig` blocks nested under `options.config`.

```js
// webpack.config.js (use require('unpeek/rspack') for rspack.config.js)
const unpeek = require('unpeek/webpack');

module.exports = {
  mode: 'production',
  plugins: [
    unpeek({
      deterrentMode: 'passive',
      seed: 0x42f00d,
    }),
  ],
};
```

```js
// rspack.config.mjs
import unpeek from 'unpeek/rspack';

export default {
  mode: 'production',
  plugins: [
    unpeek({
      deterrentMode: 'passive',
      seed: 0x42f00d,
    }),
  ],
};
```

## 5. Rollup, Esbuild, and Worker Isolation

### Rollup (`unpeek/rollup`)
`unpeek/rollup` transforms chunks during `renderChunk`, handling Rollup hash-placeholder filenames (`.js`, `.mjs`, `.cjs`) and returning `{ code, map }`.
```js
// rollup.config.js
import unpeek from 'unpeek/rollup';

export default {
  input: 'src/index.js',
  output: { dir: 'dist', format: 'es', sourcemap: true },
  plugins: [
    unpeek({
      deterrentMode: 'passive',
    }),
  ],
};
```

### Esbuild (`unpeek/esbuild`)
`unpeek/esbuild` enables `metafile: true` and runs in `build.onEnd`, supporting both in-memory `write: false` (`outputFiles`) and disk `write: true` builds (including `.map` updates).
```js
// build.mjs
import esbuild from 'esbuild';
import unpeek from 'unpeek/esbuild';

await esbuild.build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  outdir: 'dist',
  plugins: [unpeek()],
});
```

### Service Worker, Web Worker Isolation, and Glob Filtering
Under default `target: 'browser'`, `sw.js`, `service-worker.js`, `workbox-*.js`, and `*.worker*.(js|mjs|cjs)` files are excluded from browser chunk scanning so worker registration stays intact. Set `target: 'worker'` in `unpeek.config.mjs` (or `unpeek.config.js` / `unpeek.config.json`) when protecting standalone worker bundles; the `globalThis` / `self` runtime shield runs in `WorkerGlobalScope`.

Both CLI `scanClientBundles` and `unplugin` (`isExcludedClientAsset`) evaluate `config.filter.include` and `config.filter.exclude` glob patterns against relative asset paths, forward `originalSourceMap` into `transformJavaScript` for Source Map v3 `/*! @unpeek-critical */` enclave targeting, and stamp deterministic SHA-256 `debugId` values when generating maps.

## 6. Subpath Import Reference

| Subpath | Target / Exports |
| :--- | :--- |
| `unpeek` | Root API (`protectProject`, `transformJavaScript`, `initProject`, `checkProject`, `symbolicateStackTrace`, `PRESETS`, `defineConfig`, `loadUnpeekConfig`, `UnpeekError`, `isUnpeekError`, types) |
| `unpeek/config` | Configuration helper and config types (`defineConfig`, `loadUnpeekConfig`, `UnpeekTier`, `CriticalConfig`, `UnpeekConfig`) |
| `unpeek/next` | Next.js >= 16.2 Build Adapter (`withUnpeek`, `createUnpeekNextAdapter`) |
| `unpeek/next/adapter` | Next.js adapter entry referenced by `adapterPath` (`modifyConfig`, `onBuildComplete`) |
| `unpeek/unplugin` | Base Unplugin instance (`unpeekPlugin`, `vitePlugin`, `webpackPlugin`, `rollupPlugin`, `esbuildPlugin`, `rspackPlugin`) |
| `unpeek/vite` | Vite plugin (`default` / `unpeekVite`) |
| `unpeek/webpack` | Webpack 5 plugin (`default` / `unpeekWebpack`) |
| `unpeek/rspack` | Rspack plugin (`default` / `unpeekRspack`) |
| `unpeek/rollup` | Rollup plugin (`default` / `unpeekRollup`) |
| `unpeek/esbuild` | Esbuild plugin (`default` / `unpeekEsbuild`) |
| `unpeek/browser` | Browser-side transform utilities (`transformJavaScript`) |
