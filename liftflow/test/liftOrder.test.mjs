import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildCoachRecommendation as C } from "../src/lib/coach.js";
import { annotateLiftOrder } from "../src/lib/liftOrder.js";
import { buildLiftTimeline, detectStall, getLiftTrend, markOffSessions } from "../src/lib/strength.js";
import { resetEnv, s } from "./helpers.mjs";

beforeEach(resetEnv);

const DAY = 86400000;
const T0 = Date.UTC(2026, 0, 1);
// Sets logged a minute apart starting at `start` (ms), stamped like the Workout page does.
const timed = (start, weight, ...reps) => s(weight, ...reps).map((set, i) => ({ ...set, at: start + i * 60000 }));
const session = (index, lifts) => ({ id: `s${index}`, date: T0 + index * DAY, workout: lifts });
const curl = (sets, extra = {}) => ({
  exercise: "Bayesian Curl",
  muscleGroup: "arms",
  plannedSets: "3",
  sets,
  ...extra,
});
const ezCurl = (sets) => ({ exercise: "EZ-Bar Curl", muscleGroup: "arms", plannedSets: "3", sets });

describe("lift order", () => {
  test("a lift done after another same-muscle lift, when it's usually first, is pre-fatigued", () => {
    // Program order lists Bayesian curls first; today the EZ-bar curls were logged first.
    const [bayesian, ez] = annotateLiftOrder(
      [curl(timed(T0 + 600000, 30, 10, 10, 9)), ezCurl(timed(T0, 60, 10, 10, 10))],
      [],
    );
    assert.equal(bayesian.sameMuscleSetsBefore, 3);
    assert.equal(bayesian.preFatigued, true);
    assert.equal(ez.sameMuscleSetsBefore, 0);
    assert.equal(ez.preFatigued, false);
  });

  test("the usual order isn't flagged, even when the usual is after other same-muscle work", () => {
    const previous = [
      session(1, [{ ...curl(s(30, 10)), sameMuscleSetsBefore: 3 }]),
      session(2, [{ ...curl(s(30, 10)), sameMuscleSetsBefore: 3 }]),
    ];
    const [bayesian] = annotateLiftOrder(
      [curl(timed(T0 + 600000, 30, 10)), ezCurl(timed(T0, 60, 10, 10, 10))],
      previous,
    );
    assert.equal(bayesian.preFatigued, false);
  });

  test("other muscle groups before it don't count", () => {
    const [bayesian] = annotateLiftOrder(
      [curl(timed(T0 + 600000, 30, 10)), { exercise: "Squat", muscleGroup: "legs", sets: timed(T0, 225, 5, 5, 5) }],
      [],
    );
    assert.equal(bayesian.sameMuscleSetsBefore, 0);
    assert.equal(bayesian.preFatigued, false);
  });

  test("lifts logged without timestamps are left alone", () => {
    const lift = curl(s(30, 10));
    assert.deepEqual(annotateLiftOrder([lift], []), [lift]);
  });
});

describe("off sessions", () => {
  test("pre-fatigued and weaker is skipped; pre-fatigued but stronger still counts", () => {
    const marked = markOffSessions([
      { score: 100 },
      { score: 90, preFatigued: true },
      { score: 110, preFatigued: true },
    ]);
    assert.deepEqual(
      marked.map((point) => [point.skipped, point.skipReason]),
      [
        [false, ""],
        [true, "fatigue"],
        [false, ""],
      ],
    );
  });

  test("the user's choice wins both ways", () => {
    const marked = markOffSessions([
      { score: 100 },
      { score: 120, override: "skip" },
      { score: 80, preFatigued: true, override: "count" },
    ]);
    assert.deepEqual(
      marked.map((point) => point.skipped),
      [false, true, false],
    );
  });

  // The reported case: curls done second one day came out lighter.
  const curls = [
    session(1, [curl(s(30, 10, 10, 10))]),
    session(2, [curl(s(32.5, 10, 10, 10))]),
    session(3, [curl(s(20, 10, 10, 8), { preFatigued: true, sameMuscleSetsBefore: 3 })]),
  ];

  test("an off session is on the timeline but marked, and isn't a deload", () => {
    const points = buildLiftTimeline(curls, "Bayesian Curl");
    assert.deepEqual(
      points.map((point) => [point.skipped, point.deload]),
      [
        [false, false],
        [false, false],
        [true, false],
      ],
    );
    assert.equal(points[2].sessionIndex, 2);
    assert.equal(points[2].liftIndex, 0);
  });

  test("the trend ignores it", () => {
    assert.equal(getLiftTrend(buildLiftTimeline(curls, "Bayesian Curl")).status, "new-best");
  });

  test("off sessions don't make a stall", () => {
    const repeated = [
      session(1, [curl(s(35, 10, 10, 10))]),
      ...[2, 3, 4].map((index) => session(index, [curl(s(25, 10, 10, 10), { preFatigued: true })])),
    ];
    assert.equal(detectStall(buildLiftTimeline(repeated, "Bayesian Curl")), null);
  });

  test("the coach works from the last session that counts and says why", () => {
    const lift = { exercise: "Bayesian Curl", muscleGroup: "arms", sets: "3", reps: "8-10" };
    const plain = C(lift, curls.slice(0, 2));
    const withOff = C(lift, curls);
    assert.equal(withOff.workingWeight, plain.workingWeight);
    assert.equal(withOff.latestTopWeight, 32.5);
    assert.equal(withOff.skippedLatest.reason, "fatigue");
    assert.ok(withOff.contextNotes.some((note) => /more work for the same muscle/.test(note)));
  });

  test("a session marked to count is used as normal", () => {
    const lift = { exercise: "Bayesian Curl", muscleGroup: "arms", sets: "3", reps: "8-10" };
    const counted = [...curls.slice(0, 2), session(3, [{ ...curls[2].workout[0], trend: "count" }])];
    const r = C(lift, counted);
    assert.equal(r.latestTopWeight, 20);
    assert.equal(r.skippedLatest, null);
  });
});
