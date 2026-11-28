# unpeek Architecture and Performance Model

unpeek pairs call-graph-aware static AST transformations with a synchronous runtime shield to harden client JavaScript bundles within strict CPU and Gzip budgets.

## 1. Three-Tier Defense Architecture

unpeek maps three protection tiers to the `minimal`, `recommended`, and `strict` preset profiles:

- **Tier 1 (`minimal` profile)**:
  - Targets low-footprint deployments with `coldFlow: false`, `mangler.minLength: 1`, 3-tier call-graph hot-path exemption, and `<2%` runtime CPU overhead and `<15%` Gzip delta budgets. (`protectProject` defaults `injectRuntimeShield` to `false` on `minimal`.)
- **Tier 2 (`recommended` / default profile)**:
  - Targets everyday production deployments within `<2%` runtime CPU overhead and `<15%` Gzip delta budgets.
  - Features 3-tier call-graph hot-path exemption (`TRUE_HOT_60FPS`, `SHALLOW_RENDER_COMPONENT`, `SERIALIZED_WORKER`), zero-escape 92-character involutory permutation string vault, Tailwind CSS and SVG path noise filtering, `>=4`-variable semi-linear MBA + degree-3 Rivest $\mathbb{Z}_{2^{32}}$ QNR predicates, in-place re-encrypting `Uint8Array` shader vault (supporting WebGPU `@vgpu/wgsl` and GLSL), `mangler.minLength: 1` with deterministic polymorphic identifier prefixes, and synchronous `globalThis` runtime shield (`injectRuntimeShield: true`).
- **Tier 3 (`strict` / `--aggressive` profile)**:
  - Targets `@unpeek-critical` annotated functions and `critical.include` patterns for Micro-VM virtualization alongside CWE-540 path scrubbing (`rootDir`, `[project]/`, `webpack://`, Windows `C:\`).
  - Features Micro-VM v2 (44-opcode direct-threaded trampoline with pre-VM AST lowering and inter-block `$f.ac` accumulator ratchet, `[8, 400]` node window, no `eval()` or `new Function()`), shared singleton `<1.2 KB` host-coupled WASM KDF (`env.g`/`env.m` with bit-identical non-linear JS fallback), and 64-bit call-site salted lazy string vault.

## 2. 3-Tier Call-Graph Hot-Path Exemption

unpeek analyzes function bodies and call sites to exempt performance-critical paths via bidirectional call-graph propagation:

1. **`TRUE_HOT_60FPS`**:
   - Loops: `for`, `for..in`, `for..of`, `while`, `do..while`.
   - Animation frames: Callbacks passed to `requestAnimationFrame()` and `cancelAnimationFrame()`.
   - Animation hooks: Three.js and React Three Fiber `useFrame((state, delta) => ...)` loops, Lenis (`useLenis`, `raf`), and GSAP (`ticker`).
   - Loop/function-scoped array higher-order methods: Callbacks in `.map()`, `.filter()`, `.forEach()`, `.reduce()`, `.flatMap()`, `.find()`, `.findIndex()`, `.some()`, `.every()`.
   - **Propagation**: Transitive top-down (`Hot Caller -> Callee`) and bottom-up (`Caller -> Hot Callee`) exemption is preserved.
2. **`SHALLOW_RENDER_COMPONENT`**:
   - UI render functions: PascalCase component declarations (React, Preact) carrying an explicit JSX (`createElement`, `cloneElement`, `jsx`, `jsxs`, `_jsx`, `_jsxs`, `jsxDEV`, `_jsxDEV`), React hook (`use*`), or HOC (`memo`, `forwardRef`) UI signal. Non-UI PascalCase helpers or classes (such as `LicenseValidator`) stay cold and protected.
   - **Propagation boundary**: Component render bodies stay hot so 60fps renders and SSR hydration incur 0% transform tax, while downward lexical propagation and bottom-up propagation are disabled. Nested `async` handlers (`onSubmit`, `handleSave`) and top-level one-time `.map()` initializers are classified as cold paths and hardened.
   - **Source Map v3 critical targeting**: `analyzeAstHotPaths` accepts an optional Source Map v3 (`sourcemap-critical.ts`) so `/*! @unpeek-critical */` annotations and `critical.include` names resolve via VLQ mappings, `sourcesContent`, and `names` even when bundlers strip comments or rename functions.
3. **`SERIALIZED_WORKER`**:
   - Worker factories and descriptors calling `.toString()`, `importScripts()`, or `onmessage`. Entire subtrees are exempted from mangling and transformation to prevent runtime serialization failures.

```text
Source Code AST
   |
   +-- [TRUE_HOT_60FPS]           --> Keep pristine / 0% tax (Loops, rAF, useFrame, Hot Callees)
   |
   +-- [SHALLOW_RENDER_COMPONENT] --> Render frame hot / Cold handlers (onSubmit, handleSave) hardened
   |
   +-- [Cold Path]                --> Inject MBA Guard, Mangle Symbols & Vault Strings
```

## 3. O(1) String Vault, Noise Filters, and In-Place Shader Vault

String literals in cold paths (`length >= minStringLength`, default: `4`) are protected at build time:

### Zero-Escape 92-Character Involutory ASCII Permutation
- Uses an involutory ASCII permutation table (`P[P[c]] = c`) over 92 printable ASCII characters excluding `"` and `\`, avoiding JSON escaping bloat while keeping DEFLATE-friendly byte distribution.
- Encodes and decodes characters with a 32-bit rolling keystream (`st`) bound to the expected key, call-site salt, and vault index (`r1 = (st >>> 16) % 92`, `r2 = (st & 65535) % 92`).
- Couples runtime decoding to `Function.prototype.toString.call(f)` integrity hashing, the synchronous `globalThis[sym]` shield state, and `""._u` tamper checks.

### Tailwind CSS and SVG Path Noise Filtering
- Strings matching SVG path coordinates (`M...`) or containing `>=3` tokens with `>=50%` Tailwind CSS class prefix matches are exempted from vault encryption to avoid bundle bloat.

### In-Place Re-Encrypting Shader Vault (`Uint8Array`)
- Shaders and large template literals (`>=256 B` or matching WebGPU `@vgpu/wgsl` / GLSL signatures outside direct loops) are packed into XOR-encrypted `Uint8Array` buffers across both Tier 2 (`recommended`) and Tier 3 (`strict` / `--aggressive`). Binary or Base64 WASM payloads (`AGFzbQE`), binary `data:` URIs (`application/wasm`, `application/octet-stream`, `image/`, `font/`, `audio/`, `video/`), and large pure Base64 blobs (`>=4096` chars) are exempted.
- At runtime, the decoder verifies shield coupling (`sym`, `expectedDelta`, `NARROWED_ASYNC_BR_DECL`), XOR-decrypts the `Uint8Array` buffer in place, decodes it via `TextDecoder` (or `String.fromCharCode` fallback), and re-encrypts the buffer in place inside `finally` (bypassing cache and perturbing key derivation on tamper).
- Keeps plaintext shaders out of lingering heap buffers and remains idempotent under React `StrictMode` double-mounts.

## 4. Semi-Linear MBA, Rivest Polynomials, and QNR Cold-Flow Guards

In cold functions (`coldFlow: true`, skipping already-virtualized Micro-VM bodies):
- Avoids static single-variable `0 === odd` identities and hardcoded `0x7fffffff` signatures, while type-guarding parameter coercions (`typeof param === 'number' ? param | 0 : 0`) so `Object.create(null)`, `Symbol`, and `BigInt` inputs do not throw `TypeError`.
- Combines `>=4`-variable semi-linear Mixed Boolean-Arithmetic (MBA) predicates with folded constants, degree-3 Rivest permutation polynomials mod $2^{32}$, a 256-entry seeded S-Box, and four state- and shield-coupled predicate forms across quadratic non-residue (QNR) modular residue families ($\pmod 4, \pmod 8, \pmod{16}$) with alias-table write-read perturbation.
- Existing application `if`/`else` branches stay intact; neutral, return-domain-aligned contextual decoy bridges (`number`/`boolean`/`string`/`void`/`object`) avoid leaking source identifiers or hardcoded decoy routes.
- Bundler runtime headers (`globalThis.TURBOPACK.push` headers/IDs/keys, `self.webpackChunk*`, `__rspack_chunk*`) and `serializedFunctionNodes` (including nested worker helpers) are exempted selectively while keeping module factory bodies inside vault coverage, and `compactGenerator` preserves spacing around consecutive unary/update operators (`y + +!T * P`).

## 5. Order-Independent `globalThis` Anti-Tamper Shield

Injected into entry chunks as a `WorkerGlobalScope`-safe (`self`/`globalThis`), self-executing IIFE:
- **Browser-context and order-independent attestation**: Writes `globalThis[sym]` and companion state record `globalThis[sym + '_s']` synchronously without `queueMicrotask` races. Narrowed async tolerance (`sv === void 0`) applies only during genuine DOM loading (`document.scripts.length > 0 && document.readyState !== 'complete'`) or inside a Web Worker (`typeof self.importScripts === 'function'`) so async split chunks executing before the entry shield initializes resolve without poisoning cache. Bare non-browser VMs (`node:vm`, bare `{}`) and already-complete documents without a shield fail closed.
- **Tamper and proxy trap detection**: Detects DevTools pretty-printing (`/\n/.test(src)`), headless browsers (`navigator.webdriver` when `detectHeadless` is enabled), or `Reflect.apply` / `Object.getOwnPropertyDescriptor` / `Function.prototype.toString` / `Function.prototype.call` / `Error.prepareStackTrace` / `Error.prototype.stack` spoofing via descriptor checks, prototype-chain checks, native signature regexes, cross-call probes, and stack-trace inspection.
- **Fail-closed poisoning**: On active tampering (`__unpeek_tampered === true`, `status === 2`, or mismatched delta) or bare VM harvesting, decoders fail closed without writing to cache, dispatch `CustomEvent('unpeek:tamper')`, and silence `console` in `gradual` mode.

## 6. Tier 3 `--aggressive` Virtualization and Host-Coupled WASM KDF

When `--aggressive` or `tier: 'Tier 3'` (`--profile strict`) is enabled:

### Bytecode Micro-VM v2 (44-Opcode Direct-Threaded Trampoline)
- Priority-scores cold functions up to `maxFunctionsPerChunk` (`@unpeek-critical` / `critical.include` > submit/validation/auth/checkout/server-action/`fetch` handlers > multi-statement logic; default `12`, `[8, 400]` AST node window) while leaving hot paths untouched.
- Pre-VM AST lowering handles `&&`/`||`/`??`, `?:`, sequence expressions, `for`/`while`/`do..while` loops, `try`/`throw` (`OP_THROW`), `this`, `new`, template literals, destructuring and default parameters, and `obj.arguments`/`obj.eval` member accesses, and prunes unreachable post-`RET`/`THROW` epilogues.
- Shares per-`(scope, seed)` runtime instances on `globalThis.__unpeek_vm`, checks `Function.prototype.toString()` for pretty-printing, verifies `sym_s[1]` (`expectedStateHash`), and executes via a `$step` direct-threaded closure trampoline with an inter-block `$f.ac` accumulator ratchet and per-`(seed, op)` semantic handler biases (`1..31`). Runs without `eval()` or `new Function()`, compatible with strict CSP policies.

### Shared Host-Coupled WASM KDF (`<1.2 KB` Singleton)
- Synthesizes a `<1.2 KB` (`< 1200` bytes) WebAssembly binary importing masked `env.g(i32)->i32` and `env.m(i32, i32)->i32` host hooks (`gMask`, `pcMask`, plus `bulkMix` and `mem` exports; zero-import instantiation fails with `TypeError`/`LinkError`).
- Compiled once into a shared `globalThis` polymorphic singleton slot across split chunks, with a bit-identical non-linear Rivest + 256-entry affine S-Box JavaScript fallback (`kdfParityVerified: true`) when CSP blocks WebAssembly.

### Idempotent 64-Bit Call-Site Salted Lazy Vault
- Each string reference passes a 31-bit positive call-site salt derived via 64-bit mixing (`computeCallSiteSalt64`) instead of a mutable counter, preserving React Concurrent Mode and `StrictMode` idempotence.

## 7. Performance and Size Budgets

Enforced in `packages/unpeek/benchmarks/overhead.bench.ts`:

| Metric | Tier 1 (`minimal`) | Tier 2 (`recommended`) | Tier 3 (`strict` / `--aggressive`) |
| :--- | :--- | :--- | :--- |
| **Hot-Loop CPU Overhead** | `< 2.00%` (enforced) | `< 2.00%` (enforced) | `< 2.00%` (enforced) |
| **Runtime CPU Overhead** | `< 2.00%` (enforced) | `< 2.00%` (enforced) | Informational (not budget-gated) |
| **Gzip Bundle Size Delta** | `< 15.00%` (enforced) | `< 15.00%` (enforced) | Informational (not budget-gated) |
| **Build / Transform Time** | `< 3000 ms` (enforced) | `< 3000 ms` (enforced) | `< 3000 ms` (enforced) |
| **Core Mechanism** | Hot-path exemption + mangler + string vault | Tier 1 + MBA/Rivest QNR cold-flow + shader vault + shield | Tier 2 + 44-opcode Micro-VM v2 + WASM KDF + salted vault |
