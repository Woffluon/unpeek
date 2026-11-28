# unpeek Quickstart and CLI Reference

unpeek hardens compiled client JavaScript bundles and moves production source maps into a private vault directory.

## 1. Initialization (`unpeek init`)

Run the initializer in your project root:

```bash
npx unpeek init
```

### What `unpeek init` Does
1. **Detects framework**: Identifies Next.js, Vite, Webpack, or Vanilla JS.
2. **Wires build protection**:
   - **Next.js >= 16.2**: Wraps `next.config.*` with `withUnpeek` from `unpeek/next` so protection runs during the Next.js Build Adapter lifecycle.
   - **All other frameworks (including Next.js < 16.2)**: Adds `"postbuild": "unpeek protect"` to `package.json` (or appends `&& unpeek protect` if a `postbuild` script already exists, preserving indentation and newlines).
3. **Updates `.gitignore`**: Appends `.unpeek-maps/` so private production maps stay out of version control.
4. **Dry run**: Pass `--dry-run` to preview changes without writing files, or `--profile <minimal|recommended|strict>` to write a preset profile into `unpeek.config.json`:
   ```bash
   npx unpeek init --dry-run
   ```

## 2. Configuration File Setup (`unpeek.config.*`)

While unpeek runs zero-config out of the box, you can persist settings in your project root using any of these formats (`.ts` config files are not loaded):
1. `unpeek.config.js` (ESM or CommonJS)
2. `unpeek.config.mjs`
3. `unpeek.config.cjs`
4. `unpeek.config.json`

Use `defineConfig` from `unpeek/config` (also re-exported from `unpeek`) for TypeScript type inference in `.js`, `.mjs`, or `.cjs` files. Malformed or non-object config files throw `UnpeekError`:

```js
// unpeek.config.mjs
import { defineConfig } from 'unpeek/config';

export default defineConfig({
  target: 'browser',
  // Optional deterministic 32-bit build seed (finite number)
  seed: 0x42f00d,
  filter: {
    include: [],
    exclude: ['node_modules/**', '**/*.test.*', '**/*.spec.*'],
  },
  vault: {
    minStringLength: 4,
    cssFramework: 'tailwind',
    polymorphicDecoys: true,
  },
  shield: {
    deterrentMode: 'passive',
    detectHeadless: false,
  },
  sourcemaps: {
    keepPrivate: true,
    vaultDir: '.unpeek-maps',
  },
  hotPath: {
    customHooks: ['useAnimationLoop'],
  },
});
```

CLI flags override configuration file settings when both are provided.

## 3. Defense Tiers and Running Protection

After running your production build (`npm run build`), run:

```bash
npx unpeek protect
```

If `postbuild` is configured, `npm run build` runs `unpeek protect` automatically.

### Defense Tiers and Presets

unpeek maps three protection tiers to the `minimal`, `recommended`, and `strict` profiles:

- **Tier 1 (`--profile minimal`)**:
  - Fast baseline protection (`coldFlow: false`, `mangler.minLength: 1`, `injectRuntimeShield` defaults to `false` in `protectProject`) within `<2%` runtime CPU overhead and `<15%` Gzip delta.
- **Tier 2 (`--profile recommended`, default)**:
  - Command: `npx unpeek protect`
  - Uses 3-tier call-graph hot-path exemption (`TRUE_HOT_60FPS`, `SHALLOW_RENDER_COMPONENT`, `SERIALIZED_WORKER`), 92-character involutory string vaulting, `>=4`-variable semi-linear MBA + degree-3 Rivest $\mathbb{Z}_{2^{32}}$ QNR predicates, in-place re-encrypting `Uint8Array` shader vault, and synchronous `globalThis` runtime shield (`injectRuntimeShield: true`).
- **Tier 3 (`--profile strict` / `--aggressive`)**:
  - Command: `npx unpeek protect --aggressive` (or `--profile strict`)
  - Targets `@unpeek-critical` annotated functions and `critical.include` patterns with a 44-opcode direct-threaded Bytecode Micro-VM v2 (supporting `for`/`while`, `&&`/`||`/`??`, `?:`, `try/throw`, and closures without `eval()` or `new Function()`), a shared singleton `<1.2 KB` host-coupled WASM KDF (`env.g`/`env.m`, with bit-identical non-linear JS fallback), 64-bit call-site salted decoders, and CWE-540 path scrubbing.

## 4. CLI Command Options and Flags

Running `unpeek` with no arguments prints help. When invoked with flags and no subcommand (such as `unpeek --dry-run`), `parseCliArgs` assumes `protect`.

Subcommands:
- `unpeek init [--dry-run] [--profile <minimal|recommended|strict>]`: Wire `postbuild` (or `withUnpeek` on Next.js >= 16.2) and `.unpeek-maps/`.
- `unpeek protect [options]`: Protect compiled client bundles in place (assumed when flags are passed without a subcommand).
- `unpeek check [--out-dir <dir>] [--max-gzip-delta <num>] [--require-zero-eval] [--strict-csp] [--private-maps-dir <dir>] [--json]`: Read-only CI gate checking for leaked `.map` files, `sourceMappingURL` comments, ignore entries, Gzip budget, `eval()`/`new Function()`, `debugId` integrity, and plaintext secret patterns. `--require-zero-eval` (also enabled by `--strict-csp`) keeps ES5 `Function("return this")`, `node_modules/` sourcemap-attributed vendor calls, and `.unpeek-maps/manifest.json` pre-protection baseline calls as warnings while failing on unattributed or newly introduced calls.
- `unpeek symbolicate [--maps-dir <dir>] [--trace <str> | --file <path>]`: Resolve production stack traces locally using `.unpeek-maps/`.

### `protect` Flags

| Flag | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `--profile <name>` | `'minimal' \| 'recommended' \| 'strict'` | `'recommended'` | Preset protection profile (`init` / `protect`). |
| `--dry-run` | `boolean` | `false` | Compute transform and Gzip delta in memory without writing files (`init` / `protect`). |
| `--max-gzip-delta <num>` | `number` | None (`protect`) | Fail with `ERR_BUDGET_EXCEEDED` if Gzip delta exceeds percentage. |
| `--out-dir <dir>` | `string` | Auto-detected | Explicit client output directory override. |
| `--seed <number>` | `number` | Random per build | Deterministic polymorphic seed for reproducible CI builds. |
| `--passive` | `boolean` | `true` (`deterrentMode: 'passive'`) | Passive deterrent mode (dispatches `unpeek:tamper` event; keeps console active). |
| `--gradual` | `boolean` | `false` | Gradual deterrent mode (silences console and perturbs runtime decoders on tamper). |
| `--detect-headless` | `boolean` | `false` | Treat `navigator.webdriver` / `HeadlessChrome` signals as tamper. |
| `--no-maps` | `boolean` | `false` | Permanently deletes `.map` files instead of moving them to `.unpeek-maps/`. |
| `--private-maps-dir <dir>` | `string` | `.unpeek-maps` | Target directory for extracted production source maps. |
| `--min-string-length <num>` | `number` | `4` | Minimum string literal character length for string vault encryption. |
| `--no-shield` | `boolean` | `false` | Skips injecting the runtime anti-tamper deterrent shield into entry chunks. |
| `--aggressive` | `boolean` | `false` | Enables Tier 3 protection: 44-opcode Micro-VM v2, singleton host-coupled WASM KDF, and 64-bit salted vault. |

### `check`, `symbolicate`, and General Flags

| Command / Flag | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `check --out-dir <dir>` | `string` | Auto-detected | Explicit client output directory to inspect. |
| `check --max-gzip-delta <num>` | `number` | `15` | Maximum allowed Gzip delta percentage recorded in `.unpeek-maps/manifest.json`. |
| `check --require-zero-eval` | `boolean` | `false` | Fail on unattributed or newly introduced `eval()` / `new Function()` calls. |
| `check --strict-csp` | `boolean` | `false` | Enforces strict CSP checks (implies `--require-zero-eval`). |
| `check --private-maps-dir <dir>` | `string` | `.unpeek-maps` | Vault directory to verify against public bundles and `debugId` values. |
| `check --json` | `boolean` | `false` | Emit machine-readable JSON `CheckResult` output. |
| `symbolicate --maps-dir <dir>` | `string` | `.unpeek-maps` | Source maps vault directory. |
| `symbolicate --trace <str>` | `string` | None | Inline stack trace string to resolve. |
| `symbolicate --file <path>` | `string` | None | Path to a stack trace log file. |
| `-v, --version` | `boolean` | None | Prints installed unpeek version. |
| `-h, --help` | `boolean` | None | Displays command-line help. |

## 5. CLI Execution Output and Metrics

After completing protection, unpeek prints a summary report:

```text
  ▛▀▀▜  unpeek 4.3.0
  ▙▄▄▟  client bundle protection

  PROJECT ──────────────────────────────────────
  framework            nextjs
  tier                 Tier 2 (recommended: string vault & cold-flow)
  shield               passive (detectHeadless: off)
  profile              recommended
  seed                 1604982071
  output               /workspace/.next/static/chunks
  bundles              14

  CALL GRAPH ───────────────────────────────────
  hot path exempt      42  0% tax
  cold path protected  128

  TRANSFORM ────────────────────────────────────
  string vault         256 literals  O(1) memo
  symbol mangling      312 bindings

  OUTPUT ───────────────────────────────────────
  source maps          14 moved -> .unpeek-maps/
  gzip                 412.30 KB -> 438.10 KB  +6.26%
  elapsed              48 ms

  done. maps are private. hot path untouched.
```

If `.dockerignore` is missing or omits `.unpeek-maps/`, unpeek prints an advisory:
```text
[unpeek:advisory] .dockerignore is missing .unpeek-maps/. Private maps may leak into Docker image during 'COPY . .'.
```

### Verification Checklist
- `bundles` is greater than `0`.
- `source maps` matches the expected client `.map` file count.
- `gzip` delta stays within `<15%` for Tier 1 and Tier 2 builds.
- `.unpeek-maps/` holds the extracted `.map` files.
- `.dockerignore` and `.gitignore` include `.unpeek-maps/`.
