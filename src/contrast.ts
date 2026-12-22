/** Contrast (WCAG 2), measured on the clipped Display P3 color, i.e. what a P3 screen shows. */

import { type Oklch, oklch } from "./oklch.ts";
import { toLinearP3 } from "./gamut.ts";
import { clamp, type Vec3 } from "./util.ts";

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
