import { type Oklch, oklch } from "./oklch.ts";
import { round } from "./util.ts";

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
