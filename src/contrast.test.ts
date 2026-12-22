import { test } from "node:test";
import assert from "node:assert/strict";
import { oklch } from "./oklch.ts";
import { toCss } from "./css.ts";
import { inGamut } from "./gamut.ts";
import { AA, AAA, contrast, contrastColor, lightOrDark, luminance, readable, wcagLevel } from "./contrast.ts";

const close = (a: number, b: number, eps = 1e-3) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

const white = oklch(1, 0, 0);
const black = oklch(0, 0, 0);

test("contrast(white, black) is 21", () => {
  close(contrast(white, black), 21, 1e-2);
});

test("luminance clips out-of-gamut colors like the browser", () => {
  const wild = oklch(0.9, 0.4, 140); // far outside P3
  assert.ok(!inGamut(wild));
  assert.ok(luminance(wild) >= 0 && luminance(wild) <= 1);
  close(luminance(white), 1);
});

test("readable reaches the ratio, in gamut or not", () => {
  for (let h = 0; h < 360; h += 30) {
    for (const l of [0.1, 0.35, 0.5, 0.65, 0.9]) {
      for (const c of [0.05, 0.15, 0.35]) {
        const bg = oklch(l, c, h);
        assert.ok(contrast(bg, readable(bg, 4.5)) >= 4.5, `bg ${toCss(bg)}`);
      }
    }
  }
});

test("contrastColor picks white on dark, black on light", () => {
  assert.deepEqual(contrastColor(oklch(0.3, 0.1, 250)), white);
  assert.deepEqual(contrastColor(oklch(0.9, 0.1, 90)), black);
  const [light, dark] = [oklch(0.97, 0.02, 30), oklch(0.2, 0.02, 30)];
  assert.equal(lightOrDark(oklch(0.25, 0.1, 30), light, dark), light);
});

test("wcagLevel grades ratios for normal and large text", () => {
  assert.equal(wcagLevel(7.1), "AAA");
  assert.equal(wcagLevel(4.5), "AA");
  assert.equal(wcagLevel(4.4), "fail");
  assert.equal(wcagLevel(4.5, true), "AAA");
  assert.equal(wcagLevel(3, true), "AA");
  assert.equal(wcagLevel(2.9, true), "fail");
});

test("readable reaches AAA where black or white can", () => {
  for (const l of [0.15, 0.25, 0.85, 0.95]) {
    const bg = oklch(l, 0.1, 200);
    assert.ok(contrast(bg, readable(bg, AAA)) >= AAA, `bg ${toCss(bg)}`);
  }
});
