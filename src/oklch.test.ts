import { test } from "node:test";
import assert from "node:assert/strict";
import { goldenAngle, oklch, polyadic, triadic } from "./oklch.ts";

const close = (a: number, b: number, eps = 1e-3) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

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
