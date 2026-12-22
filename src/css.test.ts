import { test } from "node:test";
import assert from "node:assert/strict";
import { oklch } from "./oklch.ts";
import { fromCss, toCss } from "./css.ts";

test("fromCss parses toCss output and browser serializations", () => {
  const c = oklch(0.62, 0.14, 210.5);
  assert.deepEqual(fromCss(toCss(c)), c);
  assert.deepEqual(fromCss("oklch(0.5 0.1 30deg)"), oklch(0.5, 0.1, 30));
  assert.deepEqual(fromCss("oklch(1 0 none / 0.5)"), oklch(1, 0, 0));
  assert.deepEqual(fromCss("oklch(50% 50% 10)"), oklch(0.5, 0.2, 10));
  assert.equal(fromCss("rgb(0 0 0)"), undefined);
  assert.equal(fromCss("oklch(a b c)"), undefined);
});
