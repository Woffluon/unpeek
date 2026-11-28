# Contributing to unpeek

This repository is a TypeScript monorepo containing the `unpeek` protection toolkit, its CLI, bundler adapters, AI agent skill, and the bilingual documentation website.

## Code of Conduct

Be considerate, constructive, and direct in reviews, issues, and pull requests.

## Development Prerequisites

- Node.js >= 18.0.0 (CI runs on Node.js 22)
- pnpm >= 11.0.0 (`packageManager`: `pnpm@11.10.0`)
- Git
- PowerShell (`powershell` on Windows, `pwsh` on macOS and Linux) to run the scripts in `scripts/`

Install workspace dependencies:

```bash
pnpm install
```

## Monorepo Layout

- `packages/unpeek/`: Core TypeScript npm package
  - `src/ast/`: Acorn AST traversal, call-graph hot-path analysis, polymorphic mangler, string/salted/WASM/shader vaults, cold-flow MBA guards, 44-opcode Micro-VM v2, and CWE-540 path scrubber
  - `src/runtime/`: Order-independent `globalThis` runtime anti-tamper shield, `Function.prototype.toString()` FNV-1a integrity verification, and passive/gradual deterrents
  - `src/core/`: Framework and bundle detector (`detector.ts`), project initializer (`init.ts`), project protector (`protect.ts`), read-only CI checker (`check.ts`), `.unpeek-maps/` source map vault (`sourcemap-vault.ts`), and VLQ chaining / stack-trace symbolication (`vlq.ts`)
  - `src/plugins/unplugin.ts`: Universal `unplugin` entry for build-time chunk transforms
  - `src/adapters/`: Dedicated bundler adapters (`vite.ts`, `webpack.ts`, `rollup.ts`, `esbuild.ts`, `rspack.ts`, and `next/`)
  - `src/cli/`: Command-line interface (`unpeek init`, `unpeek protect`, `unpeek check`, `unpeek symbolicate`)
  - `src/internal/` & `src/shared/`: Config resolution/normalization, Next.js env bridge, `UnpeekError`, and FNV-1a / 64-bit mixing utilities
  - `benchmarks/`: V8 CPU overhead and Gzip bundle delta benchmark (`overhead.bench.ts`)
- `apps/web/`: Next.js 15 static export launch and bilingual (EN/TR) documentation site
- `skills/unpeek/`: AI coding agent skill (`SKILL.md`, `agents/openai.yaml`, and `references/*.md`)
- `scripts/`: Version synchronization, documentation verification, and release staging scripts

## Development Workflow

### 1. Build and Typecheck

```bash
# Typecheck packages/unpeek and apps/web
pnpm run typecheck

# Build the core package and static documentation site
pnpm run build
```

### 2. Testing and Coverage

`packages/unpeek/package.json` runs Vitest with `@vitest/coverage-v8` (`vitest run --coverage`); no fixed percentage threshold is enforced in configuration, so inspect the generated report under `packages/unpeek/coverage/` when adding or modifying code paths.

```bash
# Run all unit and reverse-engineering resistance tests
pnpm --filter unpeek run test

# Run a single test file
pnpm --filter unpeek test tests/config.test.ts

# Run unit tests with V8 coverage report
pnpm --filter unpeek run test:coverage
```

### 3. Overhead Benchmarks

Changes to `src/ast/` or `src/runtime/` must keep Tier 1 and Tier 2 hot paths within the repository performance budget (`< 2.0%` CPU overhead and `< 15.0%` Gzip delta).

```bash
pnpm --filter unpeek run bench
```

### 4. Documentation Symmetry and Verification

Any commit touching `packages/unpeek/src/` must update the corresponding documentation in lockstep before committing. Bilingual files must stay synchronized across English and Turkish in the same commit:
- `README.md` and `README.tr.md`
- `packages/unpeek/README.md` and `packages/unpeek/README.tr.md`
- `apps/web/src/content/i18n.ts` (`en` and `tr` dictionaries)

Verify documentation sync and its test suite (replace `powershell` with `pwsh` on macOS/Linux):

```powershell
powershell -File scripts/verify-docs.ps1
powershell -File scripts/test-verify-docs.ps1
```

### 5. Versioning and Release Scripts

This project uses Conventional Commits to derive semantic versions from the root `package.json`:
- `feat`: minor version bump
- `fix`, `perf`, `refactor`, `build`, `security`: patch version bump
- `docs`, `ci`, `test`, `chore` (and `build(deps)` / `chore(deps)`): no version bump
- `!` in the header or `BREAKING CHANGE:` in the body: major version bump

Synchronize workspace versions and verify release scripts before committing (use `pwsh` on macOS/Linux):

```powershell
# 1. Test version bump rules
powershell -File scripts/test-versioning.ps1

# 2. Synchronize workspace versions for your planned commit subject
powershell -File scripts/prepare-version.ps1 -Message "<planned commit message>"

# 3. Validate version consistency across root, packages/unpeek, apps/web, cli/index.ts, and i18n.ts
powershell -File scripts/validate-version.ps1 -Message "<planned commit message>"

# 4. Stage release tarball and SHA-256 checksum manifest
powershell -File scripts/stage-release.ps1
```

## Pull Request Process

1. Create a feature branch from `main`.
2. Keep edits scoped to files directly related to the change.
3. Add or update Vitest coverage for modified behavior.
4. Confirm `pnpm run typecheck`, `pnpm --filter unpeek run test:coverage`, `pnpm run build`, and `scripts/verify-docs.ps1` pass.
5. Submit a pull request summarizing the change, motivation, and observed command results.
