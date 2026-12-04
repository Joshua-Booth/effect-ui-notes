---
paths:
  - "tokens/**"
  - "src/shared/ui/tokens.stylex.ts"
  - "src/shared/ui/themes.ts"
---

# Design tokens

`tokens/` holds the tokens in the W3C Design Tokens (DTCG) 2025.10 format, in three tiers. `pnpm tokens` generates `src/shared/ui/tokens.stylex.ts` and `themes.ts` from them.

1. `palette.tokens.json`: raw colours. Nothing outside `tokens/` uses these.
2. `light.tokens.json`: colour roles, named for the job and the WCAG rule they meet. `color.surface*` are backgrounds, `color.overlay*` are the see-through hover and pressed tints, `color.shadow*` are the see-through shadows under a popup, `color.text*` is text, and `color.borderControl`, `color.borderDanger` and `color.focus` are control edges and focus. `dark.tokens.json` and the `*-more-contrast.tokens.json` files only change values.
3. `base.tokens.json`: sizes, including line heights and the component tokens `control` (height, border width) and `focus` (outline width).

`notes.resolver.json` defines four themes: light, dark, and a more-contrast version of each. The generated CSS follows the system: `light-dark()` for the colour scheme and `@media (prefers-contrast: more)` for contrast. `moreContrast` from `#shared/ui` turns on more contrast for an element and everything inside it.

Each colour role says in `$extensions["nz.joshuabooth.contrast"]` which surfaces it must stand out against and by how much: text 4.5:1 (7:1 in the more-contrast themes), control edges and focus 3:1. `tokens/__tests__/contrast.test.ts` checks every pair in all four themes. A new colour needs a rule, or `"decorative": true` if nothing depends on seeing it.

`color.overlayHover` and `color.overlayPressed` are grey with alpha, so they show on whatever is behind them. A solid hover colour matched the hovered row's `surfaceSubtle`, so a button on a hovered row showed no hover of its own. A colour with alpha can only be decorative, because the contrast test needs an opaque colour to measure.

StyleX rejects `createTheme` unless its result is assigned straight to a `const`, so the generator writes one per token group.
