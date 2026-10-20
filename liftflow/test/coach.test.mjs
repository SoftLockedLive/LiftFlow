import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildCoachRecommendation as C, buildLiveSetRecommendation as LV } from "../src/lib/coach.js";
import * as LP from "../src/lib/loadProfiles.js";
import * as U from "../src/lib/units.js";
import { oneSession as one, resetEnv, s, sweep } from "./helpers.mjs";

beforeEach(resetEnv);

const kgS = (kg, ...reps) => s(U.fromDisplay(kg, "kg"), ...reps); // stored lb from kg input
const onGrid = (weight, profile, units = "lbs") => {
  const grid = LP.getLoadGrid(profile, units);
  const steps = (weight - grid.base) / grid.step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
};

describe("lb recommendations land on the load grid", () => {
  const scenarios = [
    ["Dumbbell Lateral Raise", "12-20", s(17.5, 20, 20, 20), 20, "strong pass on a light lift"],
    ["Dumbbell Lateral Raise", "12-20", s(17.5, 8, 8, 8), 15, "miss"],
    ["Dumbbell Lateral Raise", "12-20", s(17.5, 12, 12), 17.5, "hold keeps the exact weight"],
    ["Bench Press", "5-8", s(102.5, 8, 8, 8), 110, "strong"],
    ["Bench Press", "5-8", s(102.5, 6, 6, 6), 105, "pass: 102.5 + 5 snaps to 105"],
    ["Bench Press", "5-8", s(102.5, 4, 4, 4), 100, "miss"],
    ["Leg Press", "8-12", s(182.5, 12, 12, 12), 185, "strong"],
    ["Hack Squat", "8-12", s(92.5, 6, 6, 6), 90, "miss"],
  ];
  for (const [exercise, reps, sets, want, note] of scenarios) {
    test(`${exercise} ${sets[0].weight}x${sets.map((x) => x.reps)} -> ${want} (${note})`, () => {
      const r = C({ exercise, sets: "3", reps }, one(exercise, reps, sets));
      assert.equal(r.workingWeight, want);
    });
  }

  test("PR-based estimate lands on the grid", () => {
    const r = C({ exercise: "Dumbbell Curl", sets: "3", reps: "8-12", prRecord: { weight: 37.5 } }, []);
    assert.ok(onGrid(r.workingWeight, { type: "dumbbell" }), r.headline);
  });
});

describe("coach behaviour", () => {
  const latRaise = { exercise: "Dumbbell Lateral Raise", sets: "3", reps: "12-20" };
  const bench58 = { exercise: "Bench Press", sets: "3", reps: "5-8" };

  test("fractional weights", () => {
    let r = C(latRaise, one(latRaise.exercise, "12-20", s(17.5, 12, 12)));
    assert.equal(r.workingWeight, 17.5);
    assert.match(r.detail, /Hold until every set is clean/);
    assert.equal(C(bench58, one("Bench Press", "5-8", s(102.5, 5, 5))).workingWeight, 102.5);
    r = C(bench58, one("Bench Press", "5-8", s(102.5, 8, 8, 8)));
    assert.equal(r.workingWeight, 110);
    assert.match(r.detail, /Add 7.5 lb \(to 110 lb\)/);
    assert.equal(C(bench58, one("Bench Press", "5-8", s(102.5, 5, 4, 3))).workingWeight, 100);
  });

  test("live set recommendations snap to the grid and respect the floor", () => {
    const coach = C(latRaise, one(latRaise.exercise, "12-20", s(17.5, 12, 12, 12)));
    assert.equal(LV(latRaise, s(17.5, 21), coach).label, "Next set: 20 lb");
    assert.equal(LV(latRaise, s(17.5, 8), coach).label, "Next set: 15 lb");
    const floored = LV({ ...latRaise, minimumLoad: 45 }, s(40, 8), { ...coach, latestTopWeight: 40, minimumLoad: 45 });
    assert.equal(floored.label, "Next set: 40 lb");
  });

  test("inferred load types drive the step", () => {
    const goblet = { exercise: "Goblet Squat", sets: "3", reps: "8-12" };
    assert.equal(C(goblet, one("Goblet Squat", "8-12", s(40, 6, 6, 6))).workingWeight, 35);
    const legacy = { ...goblet, loadType: "barbell", minimumLoad: 45 };
    assert.equal(C(legacy, one("Goblet Squat", "8-12", s(40, 6, 6, 6))).workingWeight, 40);
    assert.equal(C(goblet, one("Goblet Squat", "8-12", s(40, 12, 12, 12))).workingWeight, 45);
    const ez = { exercise: "EZ-Bar Curl", sets: "3", reps: "8-12" };
    assert.equal(C(ez, one("EZ-Bar Curl", "8-12", s(40, 12, 12, 12))).workingWeight, 45);
  });

  test("swapped lift with no history or PR is empty", () => {
    const lift = { exercise: "Dumbbell Bench Press", baseExercise: "Dumbbell Bench Press", sets: "3", reps: "5-8" };
    assert.equal(C({ ...lift, prRecord: undefined }, []).status, "empty");
  });

  test("'Planned:' variation marker is not a real variation", () => {
    let r = C(
      { exercise: "Squat", sets: "3", reps: "5-8" },
      one("Back Squat", "5-8", s(225, 8, 8, 8), { baseExercise: "Squat", variation: "Planned: Squat" }),
    );
    assert.equal(r.confidence, "high");
    assert.equal(r.workingWeight, 235);
    r = C(
      { exercise: "Dumbbell Bench Press", sets: "3", reps: "5-8" },
      one("Dumbbell Bench Press", "5-8", s(70, 8, 8, 8), {
        baseExercise: "Dumbbell Bench Press",
        variation: "Planned: Bench Press",
        plannedExercise: "Bench Press",
      }),
    );
    assert.equal(r.workingWeight, 75);
    r = C({ exercise: "Squat", sets: "3", reps: "5-8" }, one("Squat", "5-8", s(225, 8, 8, 8), { variation: "Paused" }));
    assert.equal(r.confidence, "medium");
    assert.equal(r.workingWeight, 225);
  });

  test("bodyweight reps-only lifts", () => {
    const pullUp = { exercise: "Pull-Up", sets: "3", reps: "6-10" };
    const reps = (...r) => r.map((x) => ({ reps: x }));
    assert.equal(C(pullUp, one("Pull-Up", "6-10", reps(10, 10, 9))).headline, "Bodyweight × 10");
    assert.equal(C(pullUp, one("Pull-Up", "6-10", reps(10, 10, 10))).workingWeight, 5);
    assert.equal(C(pullUp, one("Pull-Up", "6-10", reps(7, 5, 4))).headline, "Bodyweight × 6");
    assert.equal(C(pullUp, one("Pull-Up", "6-10", s(25, 10, 10, 10))).workingWeight, 30);
    const curl = { exercise: "Curl", sets: "3", reps: "8-12" };
    assert.equal(C(curl, one("Curl", "8-12", reps(10))).status, "empty");
  });

  test("clean pass on a light lift builds reps first", () => {
    const r = C({ exercise: "Curl", sets: "3", reps: "8-12" }, one("Curl", "8-12", s(30, 10, 10, 10)));
    assert.match(r.detail, /All sets clean. Build every set to 12 reps/);
    const bench = C({ exercise: "Bench Press", sets: "3", reps: "6-10" }, one("Bench Press", "6-10", s(135, 6, 6, 6)));
    assert.equal(bench.workingWeight, 140);
  });
});

describe("grading uses only top-weight sets", () => {
  const lift = { exercise: "Bench Press", sets: "3", reps: "5", loadType: "barbell" };
  const history = (sets) => [
    {
      id: "w",
      date: 1,
      workout: [{ exercise: "Bench Press", reps: "5", sets: sets.map(([weight, reps]) => ({ weight, reps })) }],
    },
  ];
  const cases = [
    [
      "light set first",
      [
        [135, 5],
        [225, 5],
        [225, 5],
        [225, 5],
      ],
      235,
      /Add 10 lb \(to 235 lb\)/,
    ],
    [
      "back-off set after",
      [
        [225, 5],
        [225, 5],
        [225, 5],
        [185, 3],
      ],
      235,
      /Add 10 lb \(to 235 lb\)/,
    ],
    [
      "only 2 top sets",
      [
        [135, 5],
        [225, 5],
        [225, 5],
      ],
      225,
      /2\/3 top sets.*Hold until every set is clean/,
    ],
    [
      "miss at top",
      [
        [225, 5],
        [225, 5],
        [225, 3],
      ],
      220,
      /Drop 5 lb to 220 lb/,
    ],
  ];
  for (const [name, sets, want, detail] of cases) {
    test(`${name} -> ${want} lb`, () => {
      const r = C(lift, history(sets), "lbs");
      assert.equal(r.workingWeight, want);
      assert.equal(r.headline, `${want} lb`);
      assert.match(r.detail, detail);
    });
  }
});

describe("kg coach", () => {
  const scenarios = [
    // [exercise, reps, stored-lb sets, expected kg, detail]
    ["Bench Press", "5-8", kgS(100, 8, 8, 8), 105, /Add 5 kg \(to 105 kg\)/],
    ["Bench Press", "5-8", kgS(100, 6, 6, 6), 102.5, /Add 2.5 kg \(to 102.5 kg\)/],
    ["Bench Press", "5-8", kgS(100, 4, 4, 4), 97.5, /Drop 2.5 kg to 97.5 kg/],
    ["Bench Press", "5-8", kgS(100, 6, 6), 100, /at 100 kg/],
    ["Bench Press", "5-8", kgS(101.25, 6, 6), 101.25, /101.25 kg/],
    ["Bench Press", "5-8", s(185, 6, 6), 85, /at 85 kg/],
    ["Bench Press", "5-8", s(185, 8, 8, 8), 90, /Add 5 kg \(to 90 kg\)/],
    ["Bench Press", "5-8", kgS(20, 3, 3, 3), 20, /Already at the 20 kg minimum/],
    ["Bench Press", "5-8", kgS(40, 8, 8, 8), 42.5, /Add 2.5 kg/],
    ["Dumbbell Lateral Raise", "12-20", kgS(8, 20, 20, 20), 10, /Add 2 kg \(to 10 kg\)/],
    ["Dumbbell Lateral Raise", "12-20", kgS(8, 15, 15, 15), 8, /Build every set to 20/],
    ["Dumbbell Lateral Raise", "12-20", kgS(2.5, 8, 8, 8), 2.5, /minimum/],
    ["EZ-Bar Curl", "8-12", kgS(12, 6, 6, 6), 10, /Drop 2 kg to 10 kg/],
  ];
  for (const [exercise, reps, sets, want, detail] of scenarios) {
    test(`${exercise} ${U.formatWeight(sets[0].weight, "kg")}x${sets.map((x) => x.reps)} -> ${want} kg`, () => {
      const r = C({ exercise, sets: "3", reps }, one(exercise, reps, sets), "kg");
      assert.equal(r.workingWeight, want);
      assert.equal(r.headline, `${want} kg`);
      assert.equal(r.units, "kg");
      assert.match(r.detail, detail);
      assert.doesNotMatch(r.detail + r.nextAction + r.headline, /\blb\b/);
    });
  }

  test("warmup ramp starts at the empty bar", () => {
    const r = C({ exercise: "Squat", sets: "3", reps: "3-5" }, one("Squat", "3-5", kgS(140, 5, 5, 5)), "kg");
    assert.equal(r.workingWeight, 145);
    assert.equal(r.warmups[0].weight, 20);
    assert.ok(r.warmups.length >= 3);
  });

  test("bodyweight progression in kg", () => {
    const r = C({ exercise: "Pull-Up", sets: "3", reps: "6-10" }, one("Pull-Up", "6-10", s(0, 10, 10, 10)), "kg");
    assert.equal(r.headline, "Add 2.5 kg");
    assert.match(r.detail, /add 2.5 kg/);
  });

  test("estimate from a manual PR", () => {
    const lift = { exercise: "Bench Press", sets: "3", reps: "3-5", prRecord: { weight: U.fromDisplay(120, "kg") } };
    const r = C(lift, [], "kg");
    assert.equal(r.headline, "102.5 kg");
    assert.match(r.detail, /manual PR of 120 kg/);
  });

  test("same data in lb is unchanged", () => {
    const r = C({ exercise: "Bench Press", sets: "3", reps: "5-8" }, one("Bench Press", "5-8", s(102.5, 8, 8, 8)));
    assert.equal(r.headline, "110 lb");
  });

  test("live set", () => {
    const lift = { exercise: "Bench Press", sets: "3", reps: "5-8" };
    const coach = C(lift, one("Bench Press", "5-8", kgS(100, 6, 6, 6)), "kg");
    assert.equal(LV(lift, kgS(100, 9), coach).label, "Next set: 102.5 kg");
    assert.equal(LV(lift, kgS(100, 4), coach).label, "Next set: 97.5 kg");
    assert.equal(LV(lift, kgS(100, 6), coach).label, "Next set: stay at 100 kg");
    assert.equal(LV(lift, kgS(110, 6), { ...coach }).label, "New PR: 110 kg");
    // An lb coach shown with kg units does not mix numbers.
    const lbCoach = C(lift, one("Bench Press", "5-8", s(225, 6, 6, 6)), "lbs");
    assert.equal(LV(lift, kgS(100, 6), lbCoach, "kg").label, "Next set: stay at 100 kg");
  });
});

// Big sweeps: every lift x weight x rep pattern. Each reports only the first failing case.
const sweepLifts = [
  "Bench Press",
  "Squat",
  "EZ-Bar Curl",
  "Dumbbell Curl",
  "Leg Press",
  "Curl",
  "Pull-Up",
  "Goblet Squat",
];
const repPatterns = { strong: [12, 12, 12], pass: [9, 9, 9], miss: [6, 6, 6], hold: [12, 12] };

describe("sweep: text/number agreement, grid landing, warmups on grid", () => {
  test("lb", () => {
    const cases = [];
    for (const exercise of sweepLifts)
      for (let w = 2.5; w <= 320; w += 2.5)
        for (const [kind, reps] of Object.entries(repPatterns)) cases.push({ exercise, w, kind, reps });

    const count = sweep(
      cases,
      (c) => `${c.exercise} ${c.w} lb ${c.kind}`,
      ({ exercise, w, kind, reps }) => {
        const lift = { exercise, sets: "3", reps: "8-12" };
        const r = C(lift, one(exercise, "8-12", s(w, ...reps)));
        const prof = { type: r.loadType, minimumLoad: r.minimumLoad };
        const ww = r.workingWeight;
        assert.equal(r.headline, `${ww} lb`);
        const add = r.detail.match(/Add ([\d.]+) lb \(to ([\d.]+) lb\)/);
        const drop = r.detail.match(/Drop ([\d.]+) lb to ([\d.]+) lb/);
        if (ww > w) {
          assert.ok(add, r.detail);
          assert.equal(Number(add[2]), ww);
          assert.equal(LP.roundWeight(w + Number(add[1])), ww);
          assert.ok(onGrid(ww, prof), `${ww} off grid`);
        } else if (ww < w) {
          assert.ok(drop, r.detail);
          assert.equal(Number(drop[2]), ww);
          assert.equal(LP.roundWeight(w - Number(drop[1])), ww);
          assert.ok(onGrid(ww, prof) || ww === prof.minimumLoad);
          assert.ok(ww >= prof.minimumLoad);
          assert.ok(w - ww <= 5);
        } else {
          assert.ok(!add && !drop, r.detail);
        }
        assert.ok(!/Add \d/.test(r.detail) || ww > w, r.detail);
        assert.ok(!/Drop/.test(r.detail) || ww < w, r.detail);
        for (const wu of r.warmups || []) {
          assert.ok(onGrid(wu.weight, prof), `warmup ${wu.weight} off grid`);
          assert.ok(wu.weight < ww);
        }
        if (kind === "strong" && w >= prof.minimumLoad) assert.ok(ww > w, "strong should increase");
        for (const lastReps of [13, 5, 10]) {
          const lv = LV(lift, s(w, lastReps), { ...r, latestTopWeight: 1e9 });
          const next = Number(lv.label.match(/([\d.]+) lb/)[1]);
          if (lastReps === 13) assert.ok(next > w && onGrid(next, prof), `live after 13: ${lv.label}`);
          if (lastReps === 5) {
            assert.ok(next <= w && next >= Math.min(w, prof.minimumLoad), `live after 5: ${lv.label}`);
            if (next < w) assert.ok(onGrid(next, prof), `live after 5 off grid: ${lv.label}`);
          }
          if (lastReps === 10) assert.equal(next, w, `live after 10: ${lv.label}`);
        }
      },
    );
    assert.equal(count, cases.length);
  });

  test("kg (kg-logged and lb-logged history)", () => {
    const weights = [];
    for (let w = 1.25; w <= 200; w += 1.25) weights.push(["kg", w]);
    for (let w = 5; w <= 400; w += 2.5) weights.push(["lb", w]);
    const cases = [];
    for (const exercise of sweepLifts)
      for (const [src, raw] of weights)
        for (const [kind, reps] of Object.entries(repPatterns)) cases.push({ exercise, src, raw, kind, reps });

    const count = sweep(
      cases,
      (c) => `${c.exercise} ${c.raw} ${c.src}-logged ${c.kind}`,
      ({ exercise, src, raw, kind, reps }) => {
        const stored = src === "kg" ? U.fromDisplay(raw, "kg") : raw;
        const w = LP.toCoachWeight(stored, "kg");
        const lift = { exercise, sets: "3", reps: "8-12" };
        const r = C(lift, one(exercise, "8-12", s(stored, ...reps)), "kg");
        const prof = { type: r.loadType, minimumLoad: r.minimumLoad };
        const ww = r.workingWeight;
        const g = (x) => onGrid(x, prof, "kg");
        assert.doesNotMatch(`${r.headline} ${r.detail} ${r.nextAction}`, /\blb\b/);
        if (r.loadType === "bodyweight" && !w) return;
        assert.equal(r.headline, `${ww} kg`);
        const add = r.detail.match(/Add ([\d.]+) kg \(to ([\d.]+) kg\)/);
        const drop = r.detail.match(/Drop ([\d.]+) kg to ([\d.]+) kg/);
        if (ww > w) {
          assert.ok(add, r.detail);
          assert.equal(Number(add[2]), ww);
          assert.equal(LP.roundWeight(w + Number(add[1])), ww);
          assert.ok(g(ww), `${w} -> ${ww} off grid`);
          const maxJump = prof.type === "barbell" && w >= 45 ? 5 : 2.5;
          assert.ok(ww - w <= maxJump + 1e-9, `${w} -> ${ww} jump too big`);
        } else if (ww < w) {
          assert.ok(drop, r.detail);
          assert.equal(Number(drop[2]), ww);
          assert.equal(LP.roundWeight(w - Number(drop[1])), ww);
          assert.ok(g(ww) || ww === prof.minimumLoad);
          assert.ok(ww >= prof.minimumLoad);
          assert.ok(w - ww <= 2.5 + 1e-9);
        } else {
          assert.ok(!add && !drop, r.detail);
          assert.equal(ww, w);
        }
        for (const wu of r.warmups || []) {
          assert.ok(g(wu.weight) || wu.weight === prof.minimumLoad, `warmup ${wu.weight} off grid`);
          assert.ok(wu.weight < ww);
          assert.ok(wu.weight >= prof.minimumLoad);
        }
        if (kind === "strong" && w >= prof.minimumLoad) assert.ok(ww > w, "strong should increase");
        if (prof.type === "barbell") assert.equal(prof.minimumLoad, exercise === "EZ-Bar Curl" ? 10 : 20);
        for (const lastReps of [13, 5, 10]) {
          const lv = LV(lift, s(stored, lastReps), { ...r, latestTopWeight: 1e9 });
          const next = Number(lv.label.match(/([\d.]+) kg/)[1]);
          if (lastReps === 13) assert.ok(next > w && g(next), `live after 13: ${lv.label}`);
          if (lastReps === 5) {
            assert.ok(next <= w && next >= Math.min(w, prof.minimumLoad), `live after 5: ${lv.label}`);
            if (next < w) assert.ok(g(next) || next === prof.minimumLoad, `live after 5 off grid: ${lv.label}`);
          }
          if (lastReps === 10) assert.equal(next, w, `live after 10: ${lv.label}`);
        }
      },
    );
    assert.equal(count, cases.length);
  });
});

// One lift on two days with different rep ranges: Peytonium squats 4-6 on Tuesday, 6-8 on Friday.
describe("a lift at two rep ranges", () => {
  const session = (index, weight, reps, plannedReps) => ({
    id: `s${index}`,
    date: Date.UTC(2026, 9, 6 + index),
    workout: [{ exercise: "Back Squat", plannedSets: "3", plannedReps, sets: s(weight, ...reps) }],
  });
  const heavy = { exercise: "Back Squat", sets: "3", reps: "4-6" };
  const volume = { exercise: "Back Squat", sets: "3", reps: "6-8" };

  test("the first time at a new range starts from the same estimated strength", () => {
    const r = C(volume, [session(0, 315, [5, 5, 5], "4-6")]);
    assert.equal(r.status, "estimated");
    assert.equal(r.workingWeight, 290); // 315 x 5 is about a 367 lb 1RM; 8 reps of that is about 290
    assert.match(r.summary, /4-6 rep sets/);
  });

  test("each day progresses from its own last session", () => {
    const history = [session(0, 315, [5, 5, 5], "4-6"), session(3, 275, [8, 8, 7], "6-8")];
    assert.equal(C(heavy, history).workingWeight, 320);
    assert.equal(C(volume, history).workingWeight, 280);
    assert.equal(C(volume, [...history, session(7, 320, [5, 5, 5], "4-6")]).workingWeight, 280);
  });

  test("the estimate's text is in the user's units", () => {
    const r = C(volume, [session(0, U.fromDisplay(140, "kg"), [5, 5, 5], "4-6")], "kg");
    assert.match(r.detail, /^Last time was 140 kg × 5 for 4-6 reps/);
    assert.ok(onGrid(r.workingWeight, LP.getLoadProfile(volume, "kg"), "kg"));
  });
});
