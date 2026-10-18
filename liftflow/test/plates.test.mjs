import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { calculatePlates } from "../src/lib/plates.js";

describe("plate math", () => {
  test("lb: greedy from the heaviest plate", () => {
    assert.deepEqual(calculatePlates(225, 45).perSide, [45, 45]);
    assert.deepEqual(calculatePlates(315, 45).perSide, [45, 45, 45]);
    assert.deepEqual(calculatePlates(185, 45).perSide, [45, 25]);
    assert.deepEqual(calculatePlates(135, 45).perSide, [45]);
    assert.deepEqual(calculatePlates(140, 45).perSide, [45, 2.5]);
  });

  test("lb: just the bar, under the bar, and leftovers", () => {
    assert.equal(calculatePlates(45, 45).status, "exact");
    assert.deepEqual(calculatePlates(45, 45).perSide, []);
    assert.equal(calculatePlates(40, 45).status, "under-bar");
    const odd = calculatePlates(227, 45);
    assert.equal(odd.status, "remainder");
    assert.deepEqual([odd.loaded, odd.remainder], [225, 2]);
  });

  test("kg plates and bars", () => {
    assert.deepEqual(calculatePlates(100, 20, "kg").perSide, [25, 15]);
    assert.deepEqual(calculatePlates(102.5, 20, "kg").perSide, [25, 15, 1.25]);
    assert.deepEqual(calculatePlates(60, 15, "kg").perSide, [20, 2.5]);
  });

  test("empty input", () => {
    assert.equal(calculatePlates("", 45).status, "empty");
    assert.equal(calculatePlates(0, 45).status, "empty");
  });
});
