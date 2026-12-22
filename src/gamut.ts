/** Color-space math: OKLCH to XYZ, Display P3 and sRGB, and back from sRGB. */

import { type Oklch, oklch, withC } from "./oklch.ts";
import { clamp, mul, type Vec3 } from "./util.ts";

/** An sRGB color, channels 0–255. */
export type Rgb = { r: number; g: number; b: number };

const EPS = 1e-5;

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

// Björn Ottosson's matrices (https://bottosson.github.io/posts/oklab/).
const LMS_TO_LINEAR_SRGB = [
  [4.0767416621, -3.3077115913, 0.2309699292],
  [-1.2684380046, 2.6097574011, -0.3413193965],
  [-0.0041960863, -0.7034186147, 1.707614701],
];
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

/** Linear LMS cone response. */
const toLms = ({ l, c, h }: Oklch): Vec3 => {
  const rad = (h * Math.PI) / 180;
  const lms = mul(OKLAB_TO_LMS, [l, c * Math.cos(rad), c * Math.sin(rad)]);
  return lms.map((v) => v ** 3) as Vec3;
};

// ── Display P3 ──────────────────────────────────────────────────────────────

/** CIE XYZ (D65). Y is relative luminance. */
export const toXyz = (c: Oklch): Vec3 => mul(LMS_TO_XYZ, toLms(c));

/** Linear-light P3 [r, g, b], each 0–1 when in gamut. */
export const toLinearP3 = (c: Oklch): Vec3 => mul(XYZ_TO_LINEAR_P3, toXyz(c));

export const inGamut = (c: Oklch) => toLinearP3(c).every((v) => v >= -EPS && v <= 1 + EPS);

// ── sRGB ─────────────────────────────────────────────────────────────────────

/** Apply the sRGB transfer curve: 0–1 linear light → 0–1 encoded. */
const encode = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Undo the sRGB transfer curve: 0–1 encoded → 0–1 linear light. */
const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

const toLinearSrgb = (c: Oklch): Vec3 => mul(LMS_TO_LINEAR_SRGB, toLms(c));

export const inSrgb = (c: Oklch) => toLinearSrgb(c).every((v) => v >= -EPS && v <= 1 + EPS);

/** Reduce chroma (holding L and h) until the color fits in sRGB. */
export const toSrgbGamut = (c: Oklch): Oklch => {
  if (inSrgb(c)) return c;
  let [lo, hi] = [0, c.c];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inSrgb(withC(c, mid))) lo = mid;
    else hi = mid;
  }
  return withC(c, lo);
};

/** Out-of-gamut colors lose chroma to fit. */
export const toRgb = (c: Oklch): Rgb => {
  const [r, g, b] = toLinearSrgb(toSrgbGamut(c)).map((v) => Math.round(clamp(encode(v), 0, 1) * 255));
  return { r, g, b };
};

export const fromRgb = ({ r, g, b }: Rgb): Oklch => {
  const linear = [r, g, b].map((v) => decode(v / 255)) as Vec3;
  const lms = mul(LINEAR_SRGB_TO_LMS, linear).map(Math.cbrt) as Vec3;
  const [l, a, bb] = mul(LMS_TO_OKLAB, lms);
  return oklch(l, Math.hypot(a, bb), (Math.atan2(bb, a) * 180) / Math.PI);
};

/** `#rrggbb`. Out-of-gamut colors lose chroma to fit. */
export const toHex = (c: Oklch) =>
  "#" + Object.values(toRgb(c)).map((v) => v.toString(16).padStart(2, "0")).join("");

/**
 * `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa` (the `#` is optional; alpha is
 * ignored) as OKLCH. Returns undefined if it isn't hex.
 */
export const fromHex = (hex: string): Oklch | undefined => {
  let s = hex.trim().replace(/^#/, "");
  if (!/^([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(s)) return undefined;
  if (s.length <= 4) s = [...s].map((ch) => ch + ch).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  return fromRgb({ r, g, b });
};
