# Programmatic API and TypeScript Reference

unpeek exports Node automation functions, configuration helpers, AST transforms, and bundler plugins alongside the CLI.

## 1. High-Level Project Functions

### `protectProject(options?: ProtectOptions): Promise<ProtectSummary>`
Protects a compiled client build in place by discovering chunks, relocating source maps, and running AST transformations.

```ts
import { protectProject } from 'unpeek';

const summary = await protectProject({
  cwd: process.cwd(),
  outDir: 'dist/assets',
  seed: 0x9e3779b9,
  deterrentMode: 'passive',
  detectHeadless: false,
  minStringLength: 4,
  keepPrivateMaps: true,
  privateMapsDir: '.unpeek-maps',
  injectRuntimeShield: true,
  aggressive: false,
});

console.log(`Protected ${summary.processedFiles} files in ${summary.elapsedMs}ms`);
```

### `initProject(cwd?: string, options?: InitOptions | boolean): InitResult`
Configures `package.json` `postbuild` scripts (or `next.config.*` with `withUnpeek` on Next.js >= 16.2) and updates `.gitignore`. Passing a boolean as the second argument is deprecated; pass `{ dryRun: boolean }`.

```ts
import { initProject } from 'unpeek';

const result = initProject(process.cwd(), { dryRun: false });
console.log(result.message);
```

### `checkProject(options?: CheckOptions): Promise<CheckResult>`
Read-only CI gate that checks for leaked `.map` files, `sourceMappingURL` comments, missing ignore entries, Gzip budget overruns, `eval()` or `new Function()` usage, `debugId` integrity, and residual `'plaintext-secret'` literals or regexes via Acorn AST (reporting `'warning'` by default, or `'error'` when `failOnPlaintextSecrets: true`). Setting `strictCsp: true` enables `requireZeroEval`.

### `symbolicateStackTrace(options: SymbolicateOptions): Promise<SymbolicateResult>`
Resolves a minified stack trace asynchronously using local source maps stored in `.unpeek-maps/`.

```ts
import { symbolicateStackTrace } from 'unpeek';

const resolved = await symbolicateStackTrace({
  stackTrace: errorLogText,
  mapsDir: '.unpeek-maps',
  cwd: process.cwd(),
});

console.log(resolved.stackTrace);
```

### `isUnpeekError(err: unknown): err is UnpeekError`
Cross-realm type guard for `UnpeekError` instances.

## 2. Configuration Functions

### `defineConfig<const T extends UnpeekConfig>(config: T): T`
Type helper providing `const` literal inference and IDE auto-completion for `unpeek.config.js`, `unpeek.config.mjs`, or `unpeek.config.cjs`. Exported from `unpeek` and `unpeek/config`.

### `PRESETS: Record<UnpeekProfile, UnpeekConfig>`
Built-in protection profiles (`'minimal'`, `'recommended'`, `'strict'`).

### `loadUnpeekConfig(cwd?: string, explicitConfig?: UnpeekConfig): Promise<UnpeekConfig>`
Locates, parses, normalizes regex inputs, and merges project configuration (`unpeek.config.js`, `unpeek.config.mjs`, `unpeek.config.cjs`, or `unpeek.config.json`; `.ts` config files are not loaded) with `PRESETS` and optional explicit overrides. Throws `UnpeekError` (`ERR_CONFIG_INVALID` or `ERR_CONFIG_LOAD`) on malformed or non-object config files.

```ts
import { PRESETS, loadUnpeekConfig } from 'unpeek';

const resolvedConfig = await loadUnpeekConfig(process.cwd(), {
  ...PRESETS.recommended,
  scrubPaths: true,
  vault: { minStringLength: 6, fragmented: true, fragmentCount: 4 },
});
```

## 3. Low-Level AST Transformation Functions

### `transformJavaScript(code: string, options?: TransformOptions): TransformResult`
Transforms a JavaScript code string directly through the unpeek AST pipeline.

```ts
import { transformJavaScript } from 'unpeek';

const result = transformJavaScript(sourceCode, {
  seed: 42,
  minStringLength: 4,
  injectRuntimeShield: true,
  deterrentMode: 'gradual',
  detectHeadless: false,
  profile: 'recommended',
  aggressive: false,
});

console.log(result.code);
console.log(`Encrypted strings: ${result.encryptedStringsCount}`);
console.log(`Hot paths skipped: ${result.hotPathReport.hotFunctionsSkipped.length}`);
```

## 4. TypeScript Interfaces and Configuration Types

### `UnpeekConfig`
The top-level configuration schema accepted in `unpeek.config.js`, `unpeek.config.mjs`, `unpeek.config.cjs`, `unpeek.config.json`, or passed programmatically. Note that `UnpeekTier` and `CriticalConfig` are exported from `unpeek/config` (they are not re-exported from the root `unpeek` barrel).

```ts
export type UnpeekFramework = 'nextjs' | 'vite' | 'webpack' | 'vanilla';
export type ConfigTarget = 'browser' | 'worker' | 'universal';
export type UnpeekTier = 'Tier 1' | 'Tier 2' | 'Tier 3'; // exported from 'unpeek/config'
export type PatternInput = RegExp | string;
export type UnpeekProfile = 'minimal' | 'recommended' | 'strict';
export type DeterrentMode = 'gradual' | 'passive';

export interface CriticalConfig { // exported from 'unpeek/config'
  include?: PatternInput[];
  annotation?: string;
  maxFunctionsPerChunk?: number;
}

export interface UnpeekConfig {
  framework?: UnpeekFramework;
  target?: ConfigTarget;
  profile?: UnpeekProfile;
  tier?: UnpeekTier;
  seed?: number;
  coldFlow?: boolean;
  outDir?: string;
  extensions?: string[];
  publicDirs?: string[];
  scrubPaths?: boolean;
  filter?: FilterConfig;
  hotPath?: HotPathConfig;
  critical?: CriticalConfig;
  vault?: VaultConfig;
  mangler?: ManglerConfig;
  shield?: ShieldOptionsConfig;
  sourcemaps?: SourcemapsConfig;
  next?: NextConfigOptions;
  vite?: ViteConfigOptions;
}
```

### Configuration Option Blocks

#### `FilterConfig`
Glob patterns evaluated against bundle relative paths in both CLI `scanClientBundles` and `unplugin` (`isExcludedClientAsset`):
```ts
export interface FilterConfig {
  include?: string[];
  exclude?: string[]; // default: ['node_modules/**', '**/*.test.*', '**/*.spec.*']
}
```

#### `HotPathConfig`
Heuristics that identify and exempt performance-critical execution paths (0% tax):
```ts
export interface HotPathConfig {
  customAnimationCalls?: string[]; // e.g. ['requestAnimationFrame', 'animate']
  importSources?: Record<string, string[]>;
  hookPattern?: PatternInput;
  customHooks?: string[];          // e.g. ['useFrame', 'useScroll']
  arrayHofMethods?: string[];      // e.g. ['map', 'filter', 'reduce']
  eventHandlerRegex?: PatternInput;
  maxPipelineCallers?: number;     // max depth for caller propagation (default: 2)
  hocWrappers?: string[];
  excludeComponents?: string[];
}
```

#### `VaultConfig` and `SemanticAnchorsConfig`
Controls O(1) string vault encryption and CSS/SVG token filtering:
```ts
export interface SemanticAnchorsConfig {
  patterns?: PatternInput[];
  excludeUiClasses?: boolean;      // default: true
}

export interface VaultConfig {
  minStringLength?: number;        // default: 4
  customDirectives?: string[];
  reservedProps?: string[];
  cssFramework?: 'tailwind' | 'unocss' | 'none'; // default: 'tailwind'
  semanticAnchors?: SemanticAnchorsConfig;
  polymorphicDecoys?: boolean;     // default: true
  fragmented?: boolean;
  fragmentCount?: number;
}
```

#### `ManglerConfig`
Identifier mangling rules and exclusion boundaries:
```ts
export interface ManglerConfig {
  minLength?: number;              // default: 1 across minimal / recommended / strict presets
  reservedIdentifiers?: string[];
  excludePrefixes?: string[];
  excludePatterns?: PatternInput[];
}
```

#### `ShieldOptionsConfig`
Runtime integrity shield options:
```ts
export interface ShieldOptionsConfig {
  /** Treat webdriver / HeadlessChrome and __playwright / __puppeteer_evaluation_script__ / __nightmare / frida / _frida_ markers as tamper */
  detectHeadless?: boolean;
  deterrentMode?: DeterrentMode; // 'gradual' | 'passive'
}
```

#### `SourcemapsConfig`
Source map relocation and comment stripping controls:
```ts
export interface SourcemapsConfig {
  keepPrivate?: boolean;           // default: true
  vaultDir?: string;               // default: '.unpeek-maps'
  stripComments?: boolean;         // default: true
}
```

#### `NextConfigOptions` and `ViteConfigOptions`
Framework-specific output directory overrides:
```ts
export interface NextConfigOptions {
  distDir?: string;                // Next.js custom build folder (default: '.next')
}

export interface ViteConfigOptions {
  outDir?: string;                 // Vite output folder (default: 'dist')
  assetsDir?: string;              // Vite assets folder (default: 'assets')
}
```

## 5. Execution Interfaces and Results

### `BaseProtectionOptions` and `UnpeekPluginOptions`
Shared protection options inherited by `ProtectOptions`, `TransformOptions`, and `UnpeekPluginOptions`:
```ts
export interface BaseProtectionOptions {
  /** Polymorphic deterministic seed (defaults to random per build) */
  seed?: number;
  /** Minimum string length to encrypt in the O(1) kConst string vault (default: 4) */
  minStringLength?: number;
  /** Inject runtime integrity and DevTools shield into entry chunks (protectProject default: true for 'recommended'/'strict', false for 'minimal') */
  injectRuntimeShield?: boolean;
  /** Runtime anti-tamper deterrent mode (default: 'passive') */
  deterrentMode?: DeterrentMode;
  /** Treat navigator.webdriver / HeadlessChrome as tamper (default: false) */
  detectHeadless?: boolean;
  /** Enable Tier 3 aggressive protection (Bytecode Micro-VM v2, WASM KDF, Call-Site Salted Vault) */
  aggressive?: boolean;
  /** Protection preset profile */
  profile?: UnpeekProfile;
  /** Explicit protection tier override */
  tier?: UnpeekTier;
  /** Tier 3 enclave targeting configuration (@unpeek-critical / include patterns) */
  critical?: CriticalConfig;
  /** Optional Unpeek configuration */
  config?: UnpeekConfig;
}

export interface UnpeekPluginOptions extends BaseProtectionOptions {
  /** Explicit Unpeek configuration object */
  config?: UnpeekConfig;
}
```

### `ProtectOptions`
Extends `BaseProtectionOptions`:
```ts
export interface ProtectOptions extends BaseProtectionOptions {
  /** Target project root directory (defaults to process.cwd()) */
  cwd?: string;
  /** Explicit client output directory override */
  outDir?: string;
  /** Move .map files to .unpeek-maps/ instead of permanently deleting (default: true) */
  keepPrivateMaps?: boolean;
  /** Private directory to store extracted source maps (default: '.unpeek-maps') */
  privateMapsDir?: string;
  /** Compute summary and Gzip delta in memory without writing files */
  dryRun?: boolean;
  /** Fail with ERR_BUDGET_EXCEEDED if gzipDeltaPercent exceeds this percentage */
  maxGzipDelta?: number;
  /** Scrub local filesystem paths and residual dev metadata (CWE-540) */
  scrubPaths?: boolean;
}
```
In `protectProject()`, `injectRuntimeShield` defaults to `true` when `effectiveProfile` is `'recommended'` or `'strict'`, and `false` when `effectiveProfile` is `'minimal'`.

### `TransformOptions`, `HotPathReport`, and `TransformResult`
`TransformOptions` extends `BaseProtectionOptions` (inheriting `seed`, `minStringLength`, `injectRuntimeShield`, `deterrentMode`, `detectHeadless`, `aggressive`, `profile`, `tier`, `critical`, `config`):
```ts
export interface HotPathReport {
  totalFunctions: number;
  hotFunctionsSkipped: string[];
  coldFunctionsProtected: string[];
}

export interface TransformOptions extends BaseProtectionOptions {
  filename?: string;
  /** Project root directory stripped by the CWE-540 path scrubber */
  rootDir?: string;
  /** Tier 3 critical enclave targeting overrides */
  critical?: CriticalConfig;
  /** Generate an M2 Source Map v3 alongside the transformed output */
  map?: boolean;
  /** Throw UnpeekError on JavaScript parse failures instead of returning input unchanged */
  strict?: boolean;
  /** Scrub local filesystem paths and residual dev metadata (CWE-540) */
  scrubPaths?: boolean;
}

export type TransformSkippedReason = 'empty' | 'already-protected' | 'parse-error';

export interface TransformResult {
  code: string;
  encryptedStringsCount: number;
  mangledSymbolsCount: number;
  hotPathReport: HotPathReport;
  integrityToken: number;
  virtualizedFunctionsCount?: number;
  skippedReason?: TransformSkippedReason;
  debugId?: string;
}
```

### `ProtectSummary` and `UnpeekDiagnostic`
```ts
export type UnpeekDiagnosticSeverity = 'info' | 'warning';

export interface UnpeekDiagnostic {
  code: 'DOCKERIGNORE_MISSING' | 'PARSE_FALLBACK' | 'ALREADY_PROTECTED' | 'EMPTY_INPUT';
  severity: UnpeekDiagnosticSeverity;
  message: string;
  file?: string;
}

export interface ProtectSummary {
  framework: UnpeekFramework; // 'nextjs' | 'vite' | 'webpack' | 'vanilla'
  outDir: string;
  processedFiles: number;
  movedSourceMaps: number;
  originalBytes: number;
  protectedBytes: number;
  originalGzipBytes: number;
  protectedGzipBytes: number;
  gzipDeltaPercent: number;
  totalHotFunctionsSkipped: number;
  totalColdFunctionsProtected: number;
  totalEncryptedStrings: number;
  totalMangledSymbols: number;
  elapsedMs: number;
  seed?: number;
  tier?: 'Tier 1' | 'Tier 2' | 'Tier 3';
  aggressive?: boolean;
  deterrentMode?: DeterrentMode;
  detectHeadless?: boolean;
  dockerIgnoreMissing?: boolean;
  dryRun?: boolean;
  profile?: UnpeekProfile;
  budgetExceeded?: boolean;
  debugIdsPreserved?: number;
  diagnostics?: readonly UnpeekDiagnostic[];
}
```

### `InitOptions` and `InitResult`
```ts
export interface InitOptions {
  dryRun?: boolean;
}

export interface InitResult {
  updatedPackageJson: boolean;
  updatedGitignore: boolean;
  updatedNextConfig?: boolean;
  framework?: UnpeekFramework;
  isNext162Plus?: boolean;
  message: string;
}
```

### `CheckOptions`, `CheckViolation`, and `CheckResult`
```ts
export interface CheckOptions {
  cwd?: string;
  outDir?: string;
  privateMapsDir?: string;
  maxGzipDelta?: number;
  requireZeroEval?: boolean;
  strictCsp?: boolean;
  /** Promote AST 'plaintext-secret' findings (entropy + bigram + regex audit) from warning to error (default: false) */
  failOnPlaintextSecrets?: boolean;
}

export interface CheckViolation {
  rule:
    | 'public-map'
    | 'sourcemap-comment'
    | 'ignore-missing'
    | 'gzip-budget'
    | 'eval-csp'
    | 'debugid-mismatch'
    | 'plaintext-secret';
  severity: 'error' | 'warning';
  message: string;
  file?: string;
}

export interface CheckResult {
  passed: boolean;
  outDir: string;
  checkedFiles: number;
  violations: CheckViolation[];
  warnings: CheckViolation[];
}
```

### `SymbolicateOptions`, `SymbolicateFrame`, and `SymbolicateResult`
```ts
export interface SymbolicateOptions {
  stackTrace: string;
  mapsDir?: string;
  cwd?: string;
}

export interface SymbolicateFrame {
  raw: string;
  file?: string;
  line?: number;
  column?: number;
  originalSource?: string;
  originalLine?: number;
  originalColumn?: number;
  originalName?: string;
  resolved: boolean;
}

export interface SymbolicateResult {
  stackTrace: string;
  frames: SymbolicateFrame[];
  warnings: string[];
}
```

### `UnpeekError` and `UnpeekErrorCode`
Structured error class exported from `unpeek` for config loading, CLI validation, AST parsing, budget checks, and Next.js adapter chaining:
```ts
export type UnpeekErrorCode =
  | 'ERR_CONFIG_INVALID'
  | 'ERR_CONFIG_LOAD'
  | 'ERR_INIT_INVALID_PACKAGE_JSON'
  | 'ERR_SECURITY_PATH_TRAVERSAL'
  | 'ERR_CLI_INVALID_ARGS'
  | 'ERR_PARSE_FAILED'
  | 'ERR_NEXT_ADAPTER'
  | 'ERR_BUDGET_EXCEEDED';

export declare class UnpeekError extends Error {
  readonly code: UnpeekErrorCode;
  constructor(code: UnpeekErrorCode, message: string, options?: { cause?: unknown });
}

export declare function isUnpeekError(err: unknown): err is UnpeekError;
```

### `SourceMapVaultResult`
```ts
export interface SourceMapVaultResult {
  movedMapsCount: number;
  strippedFilesCount: number;
  vaultDir: string;
  movedFiles: string[];
  dockerIgnoreMissing?: boolean;
}
```
