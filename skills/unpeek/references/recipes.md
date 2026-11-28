# unpeek Operational Recipes and Troubleshooting

Practical configurations, troubleshooting steps, and production recipes for common scenarios.

## 1. Next.js SSR Hydration Error Prevention

### Symptom
Console errors such as:
`Text content does not match server-rendered HTML` or `Hydration failed because the initial UI does not match what was rendered on the server`.

### Root Cause
Protection was applied to server-side chunks (`.next/server/`), creating a mismatch between server-rendered HTML and client bundle execution.

### Resolution
1. **Use the postbuild CLI or Next.js >= 16.2 `withUnpeek` (`unpeek/next`)**: unpeek skips `.next/server/` and processes only `.next/static/chunks/` or `out/_next/static/chunks/`.
2. **If using `next.config.mjs` on Next.js < 16.2**, guard the Webpack plugin with `!dev && !isServer`:
   ```js
   // next.config.mjs
   import unpeek from 'unpeek/webpack';

   export default {
     webpack: (config, { dev, isServer }) => {
       if (!dev && !isServer) {
         config.plugins.push(unpeek({ deterrentMode: 'passive' }));
       }
       return config;
     },
   };
   ```

## 2. Telemetry and APM Integration (Sentry, Datadog)

### Requirement
Detect DevTools tampering without disrupting error reporting or console logs captured by browser APM agents.

### Recipe: Passive Mode (Default) + CustomEvent Listener
Passive mode is the default for CLI `protect` and `unplugin` (use `--gradual` for console muting, or `--detect-headless` to flag headless browser automation):
```bash
npx unpeek protect --passive
```
In your frontend entrypoint (such as `src/main.ts` or `app/layout.tsx`), attach a telemetry listener:
```ts
if (typeof window !== 'undefined') {
  window.addEventListener('unpeek:tamper', () => {
    // Send event to Sentry
    if (window.Sentry) {
      window.Sentry.captureMessage('Client DevTools tampering detected', 'warning');
    }

    // Or track via Datadog RUM
    if (window.DD_RUM) {
      window.DD_RUM.addAction('devtools_tampered', {
        timestamp: Date.now(),
        userAgent: navigator.userAgent,
      });
    }
  });
}
```

## 3. Deterministic Builds for CI Caching

### Requirement
Prevent cache invalidation and produce reproducible outputs across CI runner shards.

### Recipe: Commit-Hash or Run-ID Seed
Pass `--seed <number>` to fix the pseudo-random generator state:

```bash
# Derive a 32-bit integer from the Git commit hash
SEED_HEX=$(git rev-parse --short=8 HEAD)
SEED_DEC=$((16#$SEED_HEX & 0x7FFFFFFF))

npx unpeek protect --seed $SEED_DEC
```

In GitHub Actions:
```bash
npx unpeek protect --seed ${{ github.run_id }}
```

## 4. Custom Output Directory Routing

### Recipe: Monorepos or Non-Standard Output Paths
When your bundler writes to a custom client folder (such as `dist/public` or `build/client`):

```bash
npx unpeek protect --out-dir build/client
```

Or in `package.json`:
```json
{
  "scripts": {
    "build": "vite build --outDir dist/app",
    "postbuild": "unpeek protect --out-dir dist/app"
  }
}
```

## 5. Balancing Protection Scope and Bundle Size

### Adjusting String Vault Minimum Length
The default `--min-string-length` is `4`. Short strings (`"ok"`, `"id"`) add relative overhead when encrypted:
- To shrink bundle delta on size-constrained targets: pass `--min-string-length 8` or `--profile minimal` (`Tier 1`, `coldFlow: false`).
- To cover shorter literals: pass `--min-string-length 3`.

## 6. Targeting Tier 3 Enclaves (`@unpeek-critical`) and Worker Bundles

### Prioritizing Sensitive Functions for Micro-VM v2
Annotate critical cold functions with `// @unpeek-critical` (or `/* @unpeek-critical */`) or match them via `critical.include` in `unpeek.config.mjs` (or `unpeek.config.js` / `unpeek.config.json`) when running `--aggressive` or `--profile strict`. Hot-path functions remain exempt, and `maxFunctionsPerChunk` (default `12`) priority-scores `@unpeek-critical` enclaves (`+1000`), submit/validation/auth/checkout/server-action handlers (`+500`), and multi-statement logic ahead of trivial helpers before compiling into the 44-opcode Micro-VM v2.

### Standalone Web Worker Protection
Service Workers and Web Workers (`sw.js`, `*.worker.js`) are excluded by default under `target: 'browser'` so worker registration stays intact. For dedicated worker builds, set `target: 'worker'` in `unpeek.config.mjs` (or rely on `unpeek/vite`, which wires `worker.plugins` automatically); the `globalThis`/`self` runtime shield runs in `WorkerGlobalScope`.
