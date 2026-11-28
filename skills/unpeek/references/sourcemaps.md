# Source Map Isolation and Production Security

Publishing production `.map` files lets anyone reconstruct your original TypeScript and JSX source code in browser DevTools. unpeek isolates source maps in a private directory while keeping error tracking operational.

## 1. Vaulting, Multi-Pass Composition, and `debugId`

When `protectProject()` (or `npx unpeek protect`) runs:

1. **Path safety validation**: `relocateSourceMaps()` checks that `privateMapsDir` (`vaultDir`, default `.unpeek-maps`) does not traverse outside `cwd` (`ERR_SECURITY_PATH_TRAVERSAL`) and does not sit inside `outDir` or public directories (`public`, `static`, `assets`).
2. **Physical relocation**: Walking `outDir` (skipping `node_modules`, `.unpeek-maps`, and `.next/server` or `.next/ssr`), all `.map` files are moved into `.unpeek-maps/` (or `--private-maps-dir`) while mirroring subdirectory structure (for example `dist/assets/chunk.js.map` -> `.unpeek-maps/assets/chunk.js.map`). With `--no-maps` (`keepPrivateMaps: false`), `.map` files are deleted instead. When `dryRun` or `maxGzipDelta` is specified, disk moves wait until after the Gzip budget check passes (`deferVaultWrites`).
3. **Comment stripping and `debugId` extraction**: `stripSourceMapComments()` removes `//# sourceMappingURL=...` and `/*# sourceMappingURL=... */` from client JS files while preserving any existing `debugId`.
4. **Multi-pass $M_1 \circ M_2$ composition and ECMA-426 `.sections`**: `protectProject()` reads the pre-protection map (`readOriginalSourceMapForFile`), flattens ECMA-426 `.sections` index maps (`flattenSourceMapSections`), shifts lines for any injected shield preamble (`shiftSourceMapLines`), and composes the bundler's $M_1$ map with unpeek's $M_2$ compact codegen map (`chainSourceMaps`).
5. **Deterministic SHA-256 `debugId` sync**: When an input `debugId` is present, or when `keepPrivateMaps` is enabled for a transformed chunk with a map, `protectProject()` (and `unplugin`) computes a deterministic SHA-256 UUIDv4 `debugId` (`computeDeterministicDebugId`), writes `//# debugId=<id>` at the bundle footer (`replaceOrAppendDebugId`), and updates `composedMap.debugId` in the vaulted `.map` file. `unpeek check` verifies this match via the `debugid-mismatch` rule.
6. **Source Map v3 critical targeting**: Passing `originalSourceMap` into `transformJavaScript()` lets `sourcemap-critical.ts` resolve `/*! @unpeek-critical */` annotations and `critical.include` names via VLQ mappings even when bundlers strip comments or rename functions.
7. **Ignore file updates and manifest**: When files are moved (`movedMapsCount > 0`), `relocateSourceMaps()` appends the vault entry to existing `.gitignore`, `.dockerignore`, and `.npmignore` files across `findMonorepoRoots(cwd)` (and sets `dockerIgnoreMissing` if `.dockerignore` is absent or omits `.unpeek-maps/`). `protectProject()` also writes `.unpeek-maps/manifest.json` with byte/Gzip metrics and `preExistingEvalFiles` baseline hits.
8. **Local symbolication**: `symbolicateStackTrace()` resolves stack frames asynchronously against `.unpeek-maps/`, URL-decoding App Router segments (`%28public%29` -> `(public)`, `%5Bparam%5D` -> `[param]`) and normalizing Windows `\` separators.

## 2. CI/CD Sentry and Datadog Upload Workflow

Keep production deployments protected while retaining full stack trace symbolication in your error monitoring tool.

### Sentry Upload Example (GitHub Actions)
```yaml
name: Production Build & Deploy

on:
  push:
    branches: [main]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Install & Build
        run: |
          pnpm install
          pnpm run build
          # unpeek runs via postbuild or manually:
          npx unpeek protect

      - name: Upload Maps to Sentry
        env:
          SENTRY_AUTH_TOKEN: ${{ secrets.SENTRY_AUTH_TOKEN }}
          SENTRY_ORG: my-org
          SENTRY_PROJECT: web-app
        run: |
          # Upload private maps from vault before public deployment
          npx @sentry/cli sourcemaps upload \
            --release ${{ github.sha }} \
            .unpeek-maps/

      - name: Deploy Client Assets
        run: |
          # Deploy ONLY public output folder (e.g. dist/ or .next/)
          # .unpeek-maps/ is excluded from deployment artifacts
          pnpm run deploy:production
```

### Datadog CI Upload Example
```bash
# Upload vaulted maps to Datadog Error Tracking
datadog-ci sourcemaps upload .unpeek-maps/ \
  --service web-app \
  --release-version 1.2.0 \
  --minified-path-prefix https://myapp.com/assets/
```

## 3. Git and Container Security Rules

### `.gitignore` Enforcement
`unpeek init` appends `.unpeek-maps/` to `.gitignore`:
```gitignore
# unpeek private source map vault
.unpeek-maps/
```

### Docker and Container Protection (`.dockerignore`)
In containerized deployments, `COPY . .` in a Dockerfile copies `.unpeek-maps/` into the image unless `.dockerignore` excludes it.

During execution, `unpeek protect` inspects `.dockerignore` in your project root and monorepo ancestors. If `.dockerignore` does not exist or omits `.unpeek-maps/`, unpeek prints an advisory:

```text
[unpeek:advisory] .dockerignore is missing .unpeek-maps/. Private maps may leak into Docker image during 'COPY . .'.
```

Add `.unpeek-maps/` to `.dockerignore`:

```dockerignore
# unpeek private source map vault
.unpeek-maps/

# Bundler caches & dependencies
node_modules
.next/cache
.git
npm-debug.log*
```

#### Multi-Stage Dockerfile Pattern
Copy only public distribution assets to the final runtime stage:

```dockerfile
# Stage 1: Build & Protect
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build
# unpeek protect runs post-build: .unpeek-maps/ created, public chunks stripped

# (Optional CI step: upload .unpeek-maps/ to Sentry / Datadog)

# Stage 2: Production Runner
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Copy only public client chunks and standalone server; exclude .unpeek-maps/
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000
CMD ["node", "server.js"]
```

### Verification Command
Run `unpeek check` in CI before deploying to verify zero source map exposure, clean `sourceMappingURL` stripping, `.gitignore`/`.dockerignore` coverage, `debugId` parity, and Gzip budget compliance (`--require-zero-eval` or `--strict-csp` keeps `.unpeek-maps/manifest.json` pre-protection baseline calls, `node_modules/` sourcemap-attributed vendor calls, and ES5 `Function("return this")` polyfills as warnings while failing on unattributed or newly added `eval()`/`new Function()` calls):
```bash
npx unpeek check --max-gzip-delta 15 --require-zero-eval
```

To resolve a production stack trace locally from the vaulted maps:
```bash
npx unpeek symbolicate --maps-dir .unpeek-maps --file error.log
```

## 4. Alternative: Complete Source Map Deletion (`--no-maps`)

If your project does not upload source maps to an error tracker and you want to discard `.map` files:

```bash
npx unpeek protect --no-maps
```

With `--no-maps`, unpeek deletes `.map` files in `outDir` and strips public `sourceMappingURL` comments without writing to `.unpeek-maps/`.
