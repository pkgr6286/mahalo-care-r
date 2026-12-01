import assert from "node:assert/strict";
import test from "node:test";
import { displayMinutes } from "./time-display.ts";

test("durations are readable without changing stored precision", () => {
  const actual = 1.3078833333333333;
  assert.equal(displayMinutes(actual), "1.31");
  assert.equal(actual, 1.3078833333333333);
  assert.equal(displayMinutes(0), "0");
  assert.equal(displayMinutes(0.001), "<0.01");
  assert.equal(displayMinutes(null), "—");
  assert.equal(displayMinutes(Number.NaN), "—");
});
