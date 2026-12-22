/**
 * Palette generation in OKLCH. Pure functions over plain `{ l, c, h }` values:
 * every function takes colors and returns new ones. Outputs aren't gamut-mapped:
 * the browser maps them to the screen when it paints. Contrast is measured on
 * the clipped Display P3 color, i.e. what a P3 screen shows.
 *
 * L is 0–1, C is ≥ 0 (P3 tops out near 0.37), h is degrees in [0, 360).
 */

export type Oklch = { l: number; c: number; h: number };

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const mod360 = (h: number) => ((h % 360) + 360) % 360;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const round = (x: number, places: number) => +x.toFixed(places);

// ── Primitives ──────────────────────────────────────────────────────────────

export const oklch = (l: number, c: number, h: number): Oklch => ({
  l: clamp(l, 0, 1),
  c: Math.max(0, c),
  h: mod360(h),
});

export const rotate = (c: Oklch, deg: number) => oklch(c.l, c.c, c.h + deg);
export const withL = (c: Oklch, l: number) => oklch(l, c.c, c.h);
export const withC = (c: Oklch, chroma: number) => oklch(c.l, chroma, c.h);

/** The base color rotated by each offset. Every harmony is built on this. */
export const hues = (c: Oklch, offsets: number[]) =>
  offsets.map((d) => rotate(c, d));

// ── Harmonies ───────────────────────────────────────────────────────────────

export const complementary = (c: Oklch) => hues(c, [0, 180]);
export const splitComplementary = (c: Oklch) => hues(c, [0, 150, 210]);
export const analogous = (c: Oklch, spread = 30) => hues(c, [-spread, 0, spread]);
export const triadic = (c: Oklch) => hues(c, [0, 120, 240]);
export const tetradic = (c: Oklch) => hues(c, [0, 60, 180, 240]);
export const square = (c: Oklch) => hues(c, [0, 90, 180, 270]);
export const polyadic = (c: Oklch, n: number) => hues(c, range(n).map((i) => (i * 360) / n));

// ── Sequences ───────────────────────────────────────────────────────────────

/** n lightnesses of one hue, spread from dark (0.15) to light (0.95). */
export const monochromatic = (c: Oklch, n = 5) =>
  range(n).map((i) => withL(c, 0.15 + (0.8 * i) / Math.max(1, n - 1)));

/** n steps from the base up toward white, base first. */
export const tints = (c: Oklch, n = 5) =>
  range(n).map((i) => withL(c, c.l + ((1 - c.l) * i) / n));

/** n steps from the base down toward black, base first. */
export const shades = (c: Oklch, n = 5) =>
  range(n).map((i) => withL(c, c.l - (c.l * i) / n));

/** n steps from the base toward gray (chroma down), base first. */
export const tones = (c: Oklch, n = 5) =>
  range(n).map((i) => withC(c, c.c * (1 - i / n)));

export const GOLDEN_ANGLE = 137.50776405003785;

/** n hues stepped by the golden angle: never repeat, never bunch up. */
export const goldenAngle = (c: Oklch, n = 5) =>
  hues(c, range(n).map((i) => i * GOLDEN_ANGLE));

/** The complement with chroma pushed up, for a 60-30-10 accent. */
export const accent = (c: Oklch) => oklch(c.l, Math.max(c.c * 1.5, 0.1), c.h + 180);

// ── Gamut (Display P3) ──────────────────────────────────────────────────────

type Vec3 = [number, number, number];

const mul = (m: number[][], [x, y, z]: Vec3): Vec3 => [
  m[0][0] * x + m[0][1] * y + m[0][2] * z,
  m[1][0] * x + m[1][1] * y + m[1][2] * z,
  m[2][0] * x + m[2][1] * y + m[2][2] * z,
];

// Matrices from CSS Color 4 (https://www.w3.org/TR/css-color-4/#color-conversion-code).
const OKLAB_TO_LMS = [
  [1, 0.3963377773761749, 0.2158037573099136],
  [1, -0.1055613458156586, -0.0638541728258133],
  [1, -0.0894841775298119, -1.2914855480194092],
];
const LMS_TO_XYZ = [
  [1.2268798758459243, -0.5578149944602171, 0.2813910456659647],
  [-0.0405757452148008, 1.112286803280317, -0.0717110580655164],
  [-0.0763729366746601, -0.4214933324022432, 1.5869240198367816],
];
const XYZ_TO_LINEAR_P3 = [
  [446124 / 178915, -333277 / 357830, -72051 / 178915],
  [-14852 / 17905, 63121 / 35810, 423 / 17905],
  [11844 / 330415, -50337 / 660830, 316169 / 330415],
];

/** CIE XYZ (D65). Y is relative luminance. */
export const toXyz = ({ l, c, h }: Oklch): Vec3 => {
  const rad = (h * Math.PI) / 180;
  const lms = mul(OKLAB_TO_LMS, [l, c * Math.cos(rad), c * Math.sin(rad)]);
  return mul(LMS_TO_XYZ, lms.map((v) => v ** 3) as Vec3);
};

/** Linear-light P3 [r, g, b], each 0–1 when in gamut. */
export const toLinearP3 = (c: Oklch): Vec3 => mul(XYZ_TO_LINEAR_P3, toXyz(c));

const EPS = 1e-5;

export const inGamut = (c: Oklch) => toLinearP3(c).every((v) => v >= -EPS && v <= 1 + EPS);

// ── Contrast (WCAG 2) ───────────────────────────────────────────────────────

/** Y row of linear P3 → XYZ. */
const P3_TO_Y: Vec3 = [0.2289745640697488, 0.6917385218365064, 0.079286914093745];

/**
 * Relative luminance of the color as a P3 screen shows it. Colors aren't
 * gamut-mapped (the browser does that when it paints), so this clips each P3
 * channel the way the browser does, keeping contrast honest for
 * out-of-gamut colors.
 */
export const luminance = (c: Oklch) =>
  toLinearP3(c).reduce((y, v, i) => y + clamp(v, 0, 1) * P3_TO_Y[i], 0);

/** WCAG 2 contrast ratio, 1–21. */
export const contrast = (a: Oklch, b: Oklch) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// WCAG 2 minimum contrast ratios. Large text is ≥ 24px, or ≥ 18.66px bold.
// Non-text UI (icons, input borders) needs AA_LARGE too.
export const AA = 4.5;
export const AA_LARGE = 3;
export const AAA = 7;
export const AAA_LARGE = 4.5;

export type WcagLevel = "AAA" | "AA" | "fail";

/** The WCAG 2 level a contrast ratio passes, for normal or large text. */
export const wcagLevel = (ratio: number, large = false): WcagLevel =>
  ratio >= (large ? AAA_LARGE : AAA) ? "AAA" : ratio >= (large ? AA_LARGE : AA) ? "AA" : "fail";

/**
 * A foreground for `bg` with at least `ratio` contrast, keeping bg's hue and
 * chroma and moving only L (falling back to gray if that can't get there).
 * Returns the qualifying color closest to bg.
 */
export const readable = (bg: Oklch, ratio = AA): Oklch => {
  // Try bg's own chroma first, then gray: black or white always reaches AA.
  for (const chroma of [bg.c, 0]) {
    const at = (l: number) => oklch(l, chroma, bg.h);
    const found: Oklch[] = [];
    for (const end of [1, 0]) {
      if (contrast(bg, at(end)) < ratio) continue;
      // Bisect L between bg (fails) and the end (passes).
      let fail = bg.l;
      let pass = end;
      for (let i = 0; i < 24; i++) {
        const mid = (fail + pass) / 2;
        if (contrast(bg, at(mid)) >= ratio) pass = mid;
        else fail = mid;
      }
      found.push(at(pass));
    }
    if (found.length) {
      return found.sort((a, b) => Math.abs(a.l - bg.l) - Math.abs(b.l - bg.l))[0];
    }
  }
  // Asked for more than black/white can give: the most contrasting of the two.
  return contrastColor(bg);
};

export const pair = (c: Oklch, ratio = AA) => ({ bg: c, fg: readable(c, ratio) });

/** Whichever of `light` and `dark` contrasts more with `bg`. */
export const lightOrDark = (bg: Oklch, light: Oklch, dark: Oklch) =>
  contrast(bg, light) >= contrast(bg, dark) ? light : dark;

/** White or black, whichever contrasts more with `bg`. Like CSS `contrast-color()`. */
export const contrastColor = (bg: Oklch) => lightOrDark(bg, oklch(1, 0, 0), oklch(0, 0, 0));

// ── From sRGB ───────────────────────────────────────────────────────────────

// Björn Ottosson's matrices (https://bottosson.github.io/posts/oklab/).
const LINEAR_SRGB_TO_LMS = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const LMS_TO_OKLAB = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];

/** Undo the sRGB transfer curve: 0–1 encoded → 0–1 linear light. */
const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** An sRGB color with channels 0–255, as OKLCH. */
export const fromRgb = (r: number, g: number, b: number): Oklch => {
  const linear = [r, g, b].map((v) => decode(v / 255)) as Vec3;
  const lms = mul(LINEAR_SRGB_TO_LMS, linear).map(Math.cbrt) as Vec3;
  const [l, a, bb] = mul(LMS_TO_OKLAB, lms);
  return oklch(l, Math.hypot(a, bb), (Math.atan2(bb, a) * 180) / Math.PI);
};

/**
 * `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa` (the `#` is optional; alpha is
 * ignored) as OKLCH. Returns undefined if it isn't hex.
 */
export const fromHex = (hex: string): Oklch | undefined => {
  let s = hex.trim().replace(/^#/, "");
  if (!/^([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(s)) return undefined;
  if (s.length <= 4) s = [...s].map((ch) => ch + ch).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  return fromRgb(r, g, b);
};

export const toCss = ({ l, c, h }: Oklch) =>
  `oklch(${round(l * 100, 2)}% ${round(c, 4)} ${round(h, 2)})`;

/**
 * Parse `oklch(L C h [/ alpha])`. L and C may be percentages, hue may say
 * `deg`, and `none` reads as 0. Returns undefined if it doesn't parse.
 */
export const fromCss = (css: string): Oklch | undefined => {
  const m = css.trim().match(/^oklch\((.*)\)$/i);
  const parts = m?.[1].split("/")[0].trim().split(/\s+/);
  if (parts?.length !== 3) return undefined;
  const scale = [1 / 100, 0.4 / 100, 1]; // what 1% means for L, C, h
  const [l, c, h] = parts.map((p, i) =>
    p === "none" ? 0 : p.endsWith("%") ? parseFloat(p) * scale[i] : parseFloat(p),
  );
  if ([l, c, h].some(Number.isNaN)) return undefined;
  return oklch(l, c, h);
};
