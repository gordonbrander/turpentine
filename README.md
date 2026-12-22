# turpentine

> “When art critics get together they talk about Form and Structure and Meaning. When artists get together they talk about where you can buy cheap turpentine.” - Picasso

Small pure functions for generating color palettes in OKLCH, complementary, split complementary, triadic, shades, accessible contrasts, etc.

## Installing

```sh
npm install turpentine
```

## Using

Colors are plain `{ l, c, h }` objects: lightness 0–1, chroma ≥ 0 (Display P3 tops out near 0.37), hue in degrees. Every function takes colors and returns new ones.

```js
import { oklch, fromHex, triadic, tints, readable, contrast, toCss } from "turpentine";

const base = fromHex("#1e90ff");
triadic(base).map(toCss);
// → ["oklch(65.2% 0.1901 253.21)", "oklch(65.2% 0.1901 13.21)", "oklch(65.2% 0.1901 133.21)"]

const bg = oklch(0.35, 0.12, 250);
const fg = readable(bg, 4.5); // same hue, lightness moved until it reads at 4.5:1
contrast(bg, fg); // ≥ 4.5
```

### Harmonies

Each harmony is the base rotated by fixed offsets: `hues(c, offsets)`.

| Function | Hues |
|---|---|
| `complementary(c)` | 0°, 180° |
| `splitComplementary(c)` | 0°, 150°, 210° |
| `analogous(c, spread = 30)` | −spread, 0°, +spread |
| `triadic(c)` | 0°, 120°, 240° |
| `tetradic(c)` | 0°, 60°, 180°, 240° |
| `square(c)` | 0°, 90°, 180°, 270° |
| `polyadic(c, n)` | n hues evenly spaced |

### Sequences

| Function | Steps |
|---|---|
| `goldenAngle(c, n = 5)` | Hue by 137.5°: as many hues as you like, never bunched |
| `monochromatic(c, n = 5)` | Lightness from 0.15 to 0.95 |
| `tints(c, n = 5)` | Lightness from the base up toward white |
| `shades(c, n = 5)` | Lightness from the base down toward black |
| `tones(c, n = 5)` | Chroma from the base down toward gray |
| `accent(c)` | One color: the complement, more saturated |

### Contrast (WCAG 2)

- `contrast(a, b)`: the WCAG 2 contrast ratio, 1–21.
- `readable(bg, ratio = AA)`: a foreground that reaches `ratio`, keeping bg's hue (falls back to gray if needed).
- `pair(c, ratio = AA)`: `{ bg, fg }`.
- `wcagLevel(ratio, large = false)`: `"AAA"`, `"AA"` or `"fail"`.
- `AA` (4.5), `AA_LARGE` (3), `AAA` (7), `AAA_LARGE` (4.5): WCAG 2 minimum ratios. Large text is ≥ 24px, or ≥ 18.66px bold. Non-text UI such as icons and input borders needs `AA_LARGE`.
- `contrastColor(bg)`: black or white, like CSS `contrast-color()`.
- `lightOrDark(bg, light, dark)`: whichever of your two colors contrasts more.
- `luminance(c)`: relative luminance.

Colors aren't gamut-mapped: the browser maps them to the screen when it paints. Contrast is measured on the color as a Display P3 screen shows it (out-of-gamut channels clipped). `inGamut(c)` tells you whether a color fits in P3.

### Converting

- `oklch(l, c, h)`: make a color (normalizes hue, clamps lightness).
- `rotate(c, deg)`, `withL(c, l)`, `withC(c, chroma)`.
- `fromHex("#rrggbb")`, `fromRgb({ r, g, b })` (0–255).
- `toHex(c)`, `toRgb(c)` → `{ r, g, b }`. Colors outside sRGB lose chroma (keeping L and hue) until they fit.
- `inSrgb(c)`, `toSrgbGamut(c)`.
- `fromCss("oklch(…)")`, `toCss(c)`.

## Web component

The library also includes some lightweight web components for generating palettes using an interactive UI.

```html
<script type="module">
  import "turpentine/palette";
</script>

<oklch-palette value="oklch(70% 0.15 30)" harmony="triadic"></oklch-palette>
```

The components are built with [Lit](https://lit.dev), a peer dependency: `npm install lit` to use them.

### `<oklch-palette>`

A compact palette picker: a wheel, an anchor color field (any CSS color), a scheme menu, steps and lightness, and a strip of swatches. Click a swatch to copy its CSS.

| Attribute / property | |
|---|---|
| `value` | Anchor color as `oklch(…)` |
| `harmony` | Scheme name, e.g. `triadic`, `goldenAngle`, `tints` |
| `steps` | Number of colors, for schemes that take one |
| `level` | `AA` or `AAA`: the contrast the swatches' text colors aim for. Each swatch shows its ratio and the level it actually reaches |

Fires `change` with `detail: { base, palette }`.

### `<oklch-wheel>`
The hue and chroma wheel on its own: angle is hue, distance from the center is chroma. Drag, or use the arrow keys (Shift for bigger steps).

| Attribute / property | |
|---|---|
| `value` | Anchor color as `oklch(…)` |
| `markers` | Property only: extra colors to draw on the wheel |

Fires `change` with `detail: { color }`. Size it with `--size` (default 160px).

## Development

```sh
npm run dev    # demo page
npm test       # node --test (needs Node 23.6+ for TypeScript)
npm run build  # dist/: JS and .d.ts
```

## License

MIT
