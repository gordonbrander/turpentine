import { test } from "node:test";
import assert from "node:assert/strict";
import {
  oklch, toLinearP3, triadic, goldenAngle, inGamut, contrast, readable, luminance,
  fromCss, toCss, polyadic, lightOrDark, contrastColor, fromHex, fromRgb, wcagLevel, AAA,
} from "./oklch.ts";

const close = (a: number, b: number, eps = 1e-3) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

const white = oklch(1, 0, 0);
const black = oklch(0, 0, 0);

test("white and black hit known P3 values", () => {
  toLinearP3(white).forEach((v) => close(v, 1));
  toLinearP3(black).forEach((v) => close(v, 0));
});

test("triadic hues are 120° apart", () => {
  const [a, b, c] = triadic(oklch(0.7, 0.1, 350));
  close(b.h, 110);
  close(c.h, 230);
  close(a.h, 350);
});

test("polyadic(n) evenly divides the wheel", () => {
  assert.deepEqual(polyadic(oklch(0.7, 0.1, 0), 4).map((c) => Math.round(c.h)), [0, 90, 180, 270]);
});

test("goldenAngle steps by 137.5°", () => {
  const [a, b] = goldenAngle(oklch(0.7, 0.1, 0), 2);
  close(b.h - a.h, 137.508);
});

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

test("fromHex and fromRgb match the browser's conversions", () => {
  // Expected values are what Chrome gives for `oklch(from <hex> l c h)`.
  const red = fromHex("#ff0000")!;
  close(red.l, 0.627955);
  close(red.c, 0.257683);
  close(red.h, 29.2339, 1e-2);
  const blue = fromHex("1e90ff")!;
  close(blue.l, 0.652);
  close(blue.c, 0.1901);
  close(blue.h, 253.21, 1e-2);
  assert.deepEqual(fromHex("#f00"), red);
  assert.deepEqual(fromHex("#ff000080"), red);
  assert.deepEqual(fromRgb(255, 0, 0), red);
  close(fromHex("#fff")!.l, 1);
  close(fromHex("#fff")!.c, 0);
  close(fromHex("#000")!.l, 0);
  assert.equal(fromHex("#ggg"), undefined);
  assert.equal(fromHex("#12345"), undefined);
});

test("fromCss parses toCss output and browser serializations", () => {
  const c = oklch(0.62, 0.14, 210.5);
  assert.deepEqual(fromCss(toCss(c)), c);
  assert.deepEqual(fromCss("oklch(0.5 0.1 30deg)"), oklch(0.5, 0.1, 30));
  assert.deepEqual(fromCss("oklch(1 0 none / 0.5)"), oklch(1, 0, 0));
  assert.deepEqual(fromCss("oklch(50% 50% 10)"), oklch(0.5, 0.2, 10));
  assert.equal(fromCss("rgb(0 0 0)"), undefined);
  assert.equal(fromCss("oklch(a b c)"), undefined);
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
