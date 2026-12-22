import { test } from "node:test";
import assert from "node:assert/strict";
import { oklch } from "./oklch.ts";
import { fromHex, fromRgb, inSrgb, toHex, toLinearP3, toRgb, toSrgbGamut } from "./gamut.ts";

const close = (a: number, b: number, eps = 1e-3) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

const white = oklch(1, 0, 0);
const black = oklch(0, 0, 0);

test("white and black hit known P3 values", () => {
  toLinearP3(white).forEach((v) => close(v, 1));
  toLinearP3(black).forEach((v) => close(v, 0));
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
  assert.deepEqual(fromRgb({ r: 255, g: 0, b: 0 }), red);
  close(fromHex("#fff")!.l, 1);
  close(fromHex("#fff")!.c, 0);
  close(fromHex("#000")!.l, 0);
  assert.equal(fromHex("#ggg"), undefined);
  assert.equal(fromHex("#12345"), undefined);
});

test("toHex and toRgb round-trip with fromHex and fromRgb", () => {
  for (const hex of ["#000000", "#ffffff", "#ff0000", "#1e90ff", "#663399", "#7f7f7f"]) {
    assert.equal(toHex(fromHex(hex)!), hex);
  }
  assert.deepEqual(toRgb(fromRgb({ r: 12, g: 200, b: 99 })), { r: 12, g: 200, b: 99 });
});

test("toSrgbGamut reduces chroma only, to the sRGB edge", () => {
  const vivid = oklch(0.7, 0.37, 140); // well outside sRGB
  const fit = toSrgbGamut(vivid);
  assert.ok(inSrgb(fit) && fit.c < vivid.c && fit.c > 0.1);
  assert.equal(fit.l, vivid.l);
  assert.equal(fit.h, vivid.h);
  assert.equal(toHex(vivid), toHex(fit));
});
