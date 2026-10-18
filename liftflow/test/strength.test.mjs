import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildCoachRecommendation as C } from "../src/lib/coach.js";
import {
  buildLiftTimeline,
  detectRepPRs,
  detectStall,
  estimateOneRepMax,
  getLiftTrend,
  STALL_SESSIONS,
} from "../src/lib/strength.js";
import * as U from "../src/lib/units.js";
import { resetEnv, s } from "./helpers.mjs";

beforeEach(resetEnv);

// One session per entry, a day apart: history("Bench Press", "5", s(225, 5, 5, 5), s(225, 5, 5, 4), ...)
const DAY = 86400000;
const history = (exercise, plannedReps, ...sessions) =>
  sessions.map((sets, index) => ({
    id: `s${index + 1}`,
    date: Date.UTC(2026, 0, 1) + index * DAY,
    workout: [{ exercise, plannedReps, sets }],
  }));

describe("estimated 1RM", () => {
  test("Epley, a single is itself, high reps and empty sets have none", () => {
    assert.equal(estimateOneRepMax(225, 1), 225);
    assert.equal(estimateOneRepMax(225, 5), 262.5);
    assert.equal(estimateOneRepMax(100, 12), 140);
    assert.equal(estimateOneRepMax(100, 13), 0);
    assert.equal(estimateOneRepMax(0, 5), 0);
    assert.equal(estimateOneRepMax(225, 0), 0);
  });

  test("a rep PR at a lighter weight beats a heavier set on e1RM", () => {
    assert.ok(estimateOneRepMax(215, 10) > estimateOneRepMax(225, 5));
  });
});

describe("lift timeline", () => {
  test("one point per session with top weight and best e1RM set", () => {
    const points = buildLiftTimeline(
      history("Bench Press", "5", [...s(135, 8), ...s(225, 5, 5, 4)], s(230, 5, 3)),
      "bench",
    );
    assert.equal(points.length, 2);
    assert.equal(points[0].topWeight, 225);
    assert.deepEqual(points[0].bestSet, { weight: 225, reps: 5 });
    assert.equal(points[1].e1rm, estimateOneRepMax(230, 5));
  });

  test("matches by base exercise and skips unweighted sessions", () => {
    const workouts = [
      ...history("Flat Barbell Bench Press", "5", s(225, 5)),
      { id: "x", date: 5, workout: [{ exercise: "Bench Press", sets: [{ weight: 0, reps: 10 }] }] },
      { id: "y", date: 6, workout: [{ exercise: "Squat", sets: s(315, 5) }] },
    ];
    assert.equal(buildLiftTimeline(workouts, "Bench Press").length, 1);
  });

  test("old bare-array sessions use the lift's date", () => {
    const points = buildLiftTimeline([[{ exercise: "Squat", date: 1234, sets: s(315, 5) }]], "Squat");
    assert.equal(points[0].date, 1234);
  });

  test("a clearly lighter session is marked as a deload", () => {
    const points = buildLiftTimeline(history("Squat", "5", s(315, 5), s(285, 5), s(305, 5)), "Squat");
    assert.deepEqual(
      points.map((point) => point.deload),
      [false, true, false],
    );
  });
});

describe("stall detection", () => {
  const stalled = history(
    "Bench Press",
    "5",
    s(225, 5, 5, 5),
    s(230, 5, 4, 4),
    s(230, 4, 4, 4),
    s(230, 4, 4, 4),
    s(230, 5, 4, 3),
  );

  test(`no new best in ${STALL_SESSIONS} sessions is a stall`, () => {
    const stall = detectStall(buildLiftTimeline(stalled, "Bench Press"));
    assert.equal(stall.sessions, 3);
    assert.deepEqual(stall.best.bestSet, { weight: 230, reps: 5 });
  });

  test("too few sessions, or a recent best, is not a stall", () => {
    assert.equal(detectStall(buildLiftTimeline(stalled.slice(0, 4), "Bench Press")), null);
    const progressing = history("Bench Press", "5", s(225, 5), s(225, 5), s(225, 5), s(225, 6));
    assert.equal(detectStall(buildLiftTimeline(progressing, "Bench Press")), null);
  });

  test("a rep PR at the same weight counts as progress", () => {
    const repPr = history("Bench Press", "5", s(225, 5), s(225, 4), s(225, 4), s(225, 6));
    assert.equal(getLiftTrend(buildLiftTimeline(repPr, "Bench Press")).status, "new-best");
  });

  test("no second deload while the first is in the last few sessions", () => {
    const afterDeload = history("Bench Press", "5", s(230, 5), s(230, 4), s(230, 4), s(205, 5), s(215, 5), s(225, 4));
    assert.equal(detectStall(buildLiftTimeline(afterDeload, "Bench Press")), null);
  });

  test("trend statuses", () => {
    assert.equal(getLiftTrend(buildLiftTimeline(stalled.slice(0, 1), "Bench Press")).status, "building");
    assert.equal(getLiftTrend(buildLiftTimeline(stalled, "Bench Press")).status, "stalled");
    assert.equal(getLiftTrend(buildLiftTimeline(stalled.slice(0, 2), "Bench Press")).status, "new-best");
    assert.equal(getLiftTrend(buildLiftTimeline(stalled.slice(0, 3), "Bench Press")).status, "steady");
  });
});

describe("coach deload", () => {
  const lift = { exercise: "Bench Press", sets: "3", reps: "5" };
  const stalled = history(
    "Bench Press",
    "5",
    s(225, 5, 5, 5),
    s(230, 5, 4, 4),
    s(230, 4, 4, 4),
    s(230, 4, 4, 4),
    s(230, 5, 4, 3),
  );

  test("a stalled lift that would hold or drop gets ~90% on the grid", () => {
    const coach = C(lift, stalled, "lbs");
    assert.equal(coach.status, "deload");
    assert.equal(coach.workingWeight, 205);
    assert.equal(coach.headline, "205 lb");
    assert.match(coach.detail, /hasn't beaten its best \(230 lb × 5, est\. 1RM 268 lb\) in 3 sessions/);
    assert.match(coach.detail, /205 lb, about 90%/);
  });

  test("in kg the deload lands on the kg grid", () => {
    const kg = (value, ...reps) => s(U.fromDisplay(value, "kg"), ...reps);
    const kgStalled = history(
      "Bench Press",
      "5",
      kg(100, 5, 5, 5),
      kg(102.5, 5, 4, 4),
      kg(102.5, 4, 4, 4),
      kg(102.5, 4, 4, 4),
      kg(102.5, 5, 4, 3),
    );
    const coach = C(lift, kgStalled, "kg");
    assert.equal(coach.status, "deload");
    assert.equal(coach.workingWeight, 90);
  });

  test("a clean session after a stall still progresses normally", () => {
    const clean = [
      ...stalled,
      ...history("Bench Press", "5", s(230, 5, 5, 5)).map((w) => ({ ...w, date: Date.UTC(2026, 1, 1) })),
    ];
    assert.equal(C(lift, clean, "lbs").status, "ready");
  });

  test("the session after a deload builds back up instead of deloading again", () => {
    const deloaded = [
      ...stalled,
      ...history("Bench Press", "5", s(205, 5, 5, 5)).map((w) => ({ ...w, date: Date.UTC(2026, 1, 1) })),
    ];
    const coach = C(lift, deloaded, "lbs");
    assert.equal(coach.status, "ready");
    assert.ok(coach.workingWeight > 205);
  });

  test("never deloads below the empty bar", () => {
    const light = history("Bench Press", "5", s(50, 5, 5, 5), s(50, 4, 4, 4), s(50, 4, 4, 4), s(50, 4, 4, 4));
    const coach = C(lift, light, "lbs");
    assert.equal(coach.workingWeight >= 45, true);
  });
});

describe("rep PRs", () => {
  const before = history("Bench Press", "5", s(225, 5, 5, 5));
  const lifts = (sets) => [{ exercise: "Bench Press", sets }];

  test("a lighter set with a better estimated 1RM is a rep PR", () => {
    const [pr] = detectRepPRs(before, lifts(s(215, 10)));
    assert.equal(pr.exercise, "Bench Press");
    assert.deepEqual([pr.weight, pr.reps], [215, 10]);
    assert.equal(pr.previous, 262.5);
  });

  test("no rep PR without beating the old estimate, without history, or alongside a weight PR", () => {
    assert.deepEqual(detectRepPRs(before, lifts(s(215, 6))), []);
    assert.deepEqual(detectRepPRs([], lifts(s(215, 10))), []);
    assert.deepEqual(detectRepPRs(before, lifts(s(215, 10)), [{ exercise: "Bench Press" }]), []);
  });

  test("sets past 12 reps don't count", () => {
    assert.deepEqual(detectRepPRs(before, lifts(s(200, 15))), []);
  });
});
