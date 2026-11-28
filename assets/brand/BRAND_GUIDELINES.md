# unpeek Brand Guidelines

## 1. The logo
- **Idea**: The `un` monogram is a 180-degree rotationally symmetric ambigram built from `u` and `n`. Upright `u` represents sealed cold code; inverted `n` represents the untouched hot execution path.
- **Versions**:
  - Horizontal (`unpeek-horizontal.svg`): default lockup for website headers, documentation, and READMEs.
  - Stacked (`unpeek-stacked.svg`): vertical lockup for square containers, social cards, and presentation covers.
  - Symbol-only (`unpeek-symbol.svg`): avatars, badges, and standalone marks above 32 px.
  - Small-size symbol (`unpeek-symbol-small.svg`): 16 to 24 px cut with a widened 36-unit channel between `u` and `n` for favicons and tab icons.
  - Reversed / Dark variants (`unpeek-symbol-dark.svg`, `unpeek-symbol-reversed.svg`, `unpeek-horizontal-dark.svg`): irradiation-thinned strokes (`27` vertical / `25` horizontal on the 256-unit grid) to prevent optical bloom on dark backgrounds.
  - Wordmark-only (`unpeek-wordmark.svg`): custom geometric `<path>` lettering for contexts where the symbol appears separately.
- **Files**: Use `assets/brand/masters/*.svg` and `assets/brand/exports/**/*.svg|png` for digital screens (RGB/sRGB). Convert to CMYK or spot colour masters before offset printing.

## 2. Clear space
Keep a clear zone of **1 × `s`** on all four sides of any logo lockup, where `s` equals the vertical stem width of the `u` in the `un` symbol (`30` units on the 256-unit symbol grid, or `~12%` of the symbol height). The clear zone scales proportionally with the logo; never use a fixed pixel margin.

## 3. Minimum size
| Version | Screen | Print |
|---|---|---|
| Horizontal lockup | 112 px wide | 28 mm wide |
| Stacked lockup | 72 px wide | 20 mm wide |
| Wordmark-only | 76 px wide | 20 mm wide |
| Symbol-only (standard) | 28 px wide | 8 mm wide |
| Symbol-only (`-small` / favicon) | 16 px wide | 5 mm wide |

Below 28 px on screen, switch from `unpeek-symbol.svg` to `unpeek-symbol-small.svg` or `exports/symbol/unpeek-symbol-favicon.svg` so the gap between `u` and `n` stays open.

## 4. Colour

### Primary palette
| Name | HEX | RGB | HSL | CMYK | Pantone (approx.) | Role |
|---|---|---|---|---|---|---|
| Obsidian Slate | `#0B1017` | `11, 16, 23` | `215°, 35%, 7%` | `52, 30, 0, 91` | Black 6 C | Primary ink, dark canvas, `u` half of symbol, wordmark |
| Arctic Cyan | `#06748C` | `6, 116, 140` | `191°, 92%, 29%` | `96, 17, 0, 45` | 7711 C | Primary brand accent on light backgrounds, `n` half of symbol |

### Supporting UI and dark-surface palette
| Name | HEX | RGB | HSL | CMYK | Role |
|---|---|---|---|---|---|
| Ice Cyan | `#2AC4DA` | `42, 196, 218` | `188°, 70%, 51%` | `81, 10, 0, 15` | Brand accent on dark backgrounds (`#0B1017`), code keywords |
| Alabaster | `#F4F6F9` | `244, 246, 249` | `216°, 29%, 97%` | `2, 1, 0, 2` | Primary light canvas |
| Alabaster 2 | `#EAEEF3` | `234, 238, 243` | `213°, 27%, 94%` | `4, 2, 0, 5` | Subtle light surface tint |
| Rule Slate | `#CFD7E2` | `207, 215, 226` | `215°, 25%, 85%` | `8, 5, 0, 11` | Hairline dividers and light borders |
| Slate 2 | `#475569` | `71, 85, 105` | `215°, 19%, 35%` | `32, 19, 0, 59` | Secondary body copy on Alabaster (7.00:1 contrast) |
| Slate 3 | `#536175` | `83, 97, 117` | `215°, 17%, 39%` | `29, 17, 0, 54` | Muted labels and metadata on Alabaster (5.82:1 contrast) |
| Frost | `#EAF0F6` | `234, 240, 246` | `210°, 40%, 94%` | `5, 2, 0, 4` | Primary text and `u` stroke on Obsidian Slate (16.63:1 contrast) |
| Carbon Rule | `#202A38` | `32, 42, 56` | `215°, 27%, 17%` | `43, 25, 0, 78` | Hairline dividers on dark backgrounds |

Contrast verification (WCAG 2.1):
- `#0B1017` on `#F4F6F9`: 17.63:1 (AAA)
- `#06748C` on `#F4F6F9` (and `#F4F6F9` on `#06748C`): 4.99:1 (AA)
- `#EAF0F6` on `#0B1017`: 16.63:1 (AAA)
- `#2AC4DA` on `#0B1017`: 9.10:1 (AAA)

**Approved logo and background pairs**:
- Two-colour light lockup (`#0B1017` + `#06748C`) on `#FFFFFF` or `#F4F6F9` (Alabaster).
- Two-colour dark lockup (`#EAF0F6` + `#2AC4DA`) on `#0B1017` (Obsidian Slate).
- One-colour `#000000` or `#0B1017` on light surfaces; one-colour `#FFFFFF` on dark surfaces or `#06748C`.
- On photography or busy backgrounds, place the white or dark-surface mark inside a solid `#0B1017` rounded container.

Pantone codes are approximate equivalents; verify against a physical Pantone swatch book before commercial print runs.

## 5. Typography
- **Wordmark**: Custom outlined geometric `<path>` glyphs in all finished brand files (`unpeek-wordmark.svg`, `unpeek-horizontal.svg`, `unpeek-stacked.svg`). Do not substitute live text in logo masters.
- **UI and display**: `ABC Diatype` (headings/display, weight 700, tight `-0.035em` tracking) and `PP Neue Montreal` (body/UI, weights 400 and 500), with fallback `"Helvetica Neue", Arial, sans-serif`.
- **Code and technical labels**: `Ioskeley Mono`, with fallback `ui-monospace, "SFMono-Regular", Menlo, monospace`.
- **Licensing**: Verify commercial webfont and desktop licences for any proprietary typefaces used outside the outlined SVG logo masters.

## 6. Misuse
- Do not stretch, skew, or scale the mark non-uniformly.
- Do not rotate the symbol or lockups. The `un` ambigram must remain horizontal; `u` sits upright on the left and `n` sits inverted on the right.
- Do not swap the colours inside the symbol (keep `u` in `#0B1017`/`#EAF0F6` and `n` in `#06748C`/`#2AC4DA` in two-colour lockups).
- Do not apply drop shadows, outer glows, gradients, or stroke outlines to the master artwork.
- Do not rearrange, resize, or re-space the symbol relative to the wordmark inside a lockup.
- Do not retype the `unpeek` wordmark using a system or display font.
- Do not place the dark `#0B1017` symbol directly on dark backgrounds without switching to the `-dark` or `-white` export.

## 7. Trademark and clearance note
Automated visual checks and library cross-checks reduce accidental overlap, but they do not constitute legal trademark clearance. Before commercial trademark registration or large-scale merchandise production, run an official trademark search across target jurisdictions (USPTO, EUIPO, WIPO, and Türk Patent) and a reverse image search on the `un Ambigram` symbol.

## 8. Master file locations
- Masters: `assets/brand/masters/`
- Production exports and web icons: `assets/brand/exports/`
- Presentation board: `assets/brand/presentation/unpeek-brand-board.html`
- Repository banners: `assets/banner.svg`, `assets/banner-light.svg`, `assets/banner-dark.svg` (mirrored in `packages/unpeek/assets/`)
