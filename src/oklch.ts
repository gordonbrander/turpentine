/**
 * The Oklch color type, plus harmonies and sequences: a base color in, a
 * palette out. Outputs aren't gamut-mapped: the browser maps them to the
 * screen when it paints.
 */

import { clamp, mod360, range } from "./util.ts";

/** An OKLCH color. L is 0–1, C is ≥ 0 (P3 tops out near 0.37), h is degrees in [0, 360). */
export type Oklch = { l: number; c: number; h: number };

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
