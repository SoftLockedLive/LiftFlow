import { describe, test } from "node:test";
import assert from "node:assert/strict";
import * as LP from "../src/lib/loadProfiles.js";

describe("load grid primitives (lb)", () => {
  const db = LP.getLoadGrid({ type: "dumbbell", minimumLoad: 5 });
  const bb = LP.getLoadGrid({ type: "barbell", minimumLoad: 45 });
  const ez = LP.getLoadGrid({ type: "barbell", minimumLoad: 20 });
  const bw = LP.getLoadGrid({ type: "bodyweight", minimumLoad: 5 });
  const cases = [
    ["17.5 DB +5 -> 20", () => LP.increaseLoad(17.5, 5, db), 20],
    ["102.5 BB +10 -> 110", () => LP.increaseLoad(102.5, 10, bb), 110],
    ["102.5 BB +5 -> 105", () => LP.increaseLoad(102.5, 5, bb), 105],
    ["100 +10 -> 110", () => LP.increaseLoad(100, 10, bb), 110],
    ["on-grid +5", () => LP.increaseLoad(20, 5, db), 25],
    ["jump smaller than gap -> next grid above", () => LP.increaseLoad(17.5, 2, db), 20],
    ["bodyweight added 0 -> 5", () => LP.increaseLoad(0, 5, bw), 5],
    ["17.5 miss -> 15", () => LP.decreaseLoad(17.5, 5, 5, db), 15],
    ["102.5 miss -> 100", () => LP.decreaseLoad(102.5, 5, 45, bb), 100],
    ["100 miss -> 95", () => LP.decreaseLoad(100, 5, 45, bb), 95],
    ["47.5 miss floored at bar", () => LP.decreaseLoad(47.5, 5, 45, bb), 45],
    ["at bar: hold", () => LP.decreaseLoad(45, 5, 45, bb), 45],
    ["below floor: never increase", () => LP.decreaseLoad(40, 5, 45, bb), 40],
    ["7.5 DB -> 5", () => LP.decreaseLoad(7.5, 5, 5, db), 5],
    ["5 DB at floor", () => LP.decreaseLoad(5, 5, 5, db), 5],
    ["step smaller than gap -> next grid below", () => LP.decreaseLoad(22.5, 2, 5, db), 20],
    ["EZ 27.5 -> 30", () => LP.increaseLoad(27.5, 5, ez), 30],
    ["EZ ramp", () => LP.gridNearest(0.6 * 100, ez), 60],
  ];
  for (const [label, run, want] of cases) {
    test(label, () => assert.equal(run(), want));
  }
});

describe("load grid primitives (kg)", () => {
  const bbk = LP.getLoadGrid({ type: "barbell", minimumLoad: 20 }, "kg");
  test("barbell grid", () => assert.deepEqual(bbk, { step: 2.5, base: 20 }));
  test("increase / decrease", () => {
    assert.equal(LP.increaseLoad(100, 5, bbk), 105);
    assert.equal(LP.increaseLoad(101.25, 5, bbk), 105);
    assert.equal(LP.decreaseLoad(100, 2.5, 20, bbk), 97.5);
    assert.equal(LP.decreaseLoad(21, 2.5, 20, bbk), 20);
  });
  test("dumbbell progression step", () => assert.equal(LP.getProgressionStep("dumbbell", "kg"), 2.5));
});

describe("load type inference", () => {
  const expected = {
    "Close-Grip Bench": "barbell",
    "Trap Bar Deadlift": "barbell",
    "Triceps Pushdown": "machine",
    "Triceps Pressdown": "machine",
    "Face Pull": "machine",
    "Bayesian Curl": "machine",
    "Hip Abduction": "machine",
    "Hip Adduction": "machine",
    "Hammer Curl": "dumbbell",
    "Preacher Hammer Curl": "dumbbell",
    "Lateral Raise": "dumbbell",
    "Cable Lateral Raise": "machine",
    "Machine Lateral Raise": "machine",
    "Dumbbell Lateral Raise": "dumbbell",
    "Bench Dip": "bodyweight",
    "Chin-Up": "bodyweight",
    "Push-Up": "bodyweight",
    "Smith Machine Squat": "machine",
    "Hack Squat": "machine",
    "Goblet Squat": "dumbbell",
    "EZ-Bar Curl": "barbell",
    "Incline Dumbbell Press": "dumbbell",
    "Dumbbell Bench Press": "dumbbell",
    "Bench Press": "barbell",
    "Incline Bench Press": "barbell",
    "Bulgarian Split Squat": "free",
    "Hanging Leg Raise": "bodyweight",
    Plank: "bodyweight",
    "Seated Cable Row": "machine",
    "Barbell Row": "barbell",
    "Romanian Deadlift": "barbell",
    Curl: "free",
    "Hip Thrust": "free",
  };
  test("template and swap names", () => {
    for (const [name, type] of Object.entries(expected)) assert.equal(LP.inferLoadType(name), type, name);
  });
});

describe("getLoadProfile", () => {
  test("lb defaults per exercise", () => {
    const expected = {
      "Goblet Squat": ["dumbbell", 5],
      "Hack Squat": ["machine", 5],
      "Bulgarian Split Squat": ["free", 5],
      "Split Squat": ["free", 5],
      "EZ-Bar Curl": ["barbell", 20],
      Squat: ["barbell", 45],
      "Front Squat": ["barbell", 45],
      "Barbell Row": ["barbell", 45],
      "Dumbbell Bench Press": ["dumbbell", 5],
      "Pull-Up": ["bodyweight", 5],
      "Leg Press": ["machine", 5],
      "Bench Press": ["barbell", 45],
    };
    for (const [exercise, [type, minimumLoad]] of Object.entries(expected)) {
      assert.deepEqual(LP.getLoadProfile({ exercise }), { type, minimumLoad }, exercise);
    }
  });

  test("kg defaults and stored lb minimums converted", () => {
    const dp = (exercise, extra = {}) => LP.getLoadProfile({ exercise, ...extra }, "kg");
    assert.deepEqual(dp("Bench Press"), { type: "barbell", minimumLoad: 20 });
    assert.deepEqual(dp("EZ-Bar Curl"), { type: "barbell", minimumLoad: 10 });
    assert.deepEqual(dp("Dumbbell Curl"), { type: "dumbbell", minimumLoad: 2.5 });
    assert.deepEqual(dp("Bench Press", { loadType: "barbell", minimumLoad: 45 }), { type: "barbell", minimumLoad: 20 });
    assert.deepEqual(dp("EZ-Bar Curl", { loadType: "barbell", minimumLoad: 20 }), { type: "barbell", minimumLoad: 10 });
    assert.deepEqual(dp("Leg Press", { loadType: "machine", minimumLoad: 5 }), { type: "machine", minimumLoad: 2.5 });
  });
});
