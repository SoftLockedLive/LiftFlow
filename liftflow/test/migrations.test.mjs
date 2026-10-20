import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import * as LP from "../src/lib/loadProfiles.js";
import { getPlan, getSavedSplits } from "../src/lib/plan.js";
import { isTemplateCue } from "../src/lib/programTemplates.js";
import { getCustomExercises } from "../src/lib/customExercises.js";
import { getManualPRs } from "../src/lib/manualPRs.js";
import { buildPRMap } from "../src/lib/prRecords.js";
import { getBigThree } from "../src/lib/bigThree.js";
import { countWrites, resetEnv, seed, stored } from "./helpers.mjs";

beforeEach(resetEnv);

describe("load-types-v1 migration", () => {
  const day = [
    { id: "a", exercise: "Hack Squat", loadType: "barbell", minimumLoad: 45 }, // old inference -> machine
    { id: "b", exercise: "Goblet Squat", loadType: "barbell", minimumLoad: 45 }, // -> dumbbell
    { id: "c", exercise: "EZ-Bar Curl", loadType: "barbell", minimumLoad: 45 }, // same type, min 45 -> 20
    { id: "d", exercise: "Bench Press", loadType: "free", minimumLoad: 5 }, // old editor default -> barbell 45
    { id: "e", exercise: "Bench Press", loadType: "machine", minimumLoad: 5 }, // deliberate: keep
    { id: "f", exercise: "Hack Squat", loadType: "dumbbell", minimumLoad: 5 }, // deliberate: keep
    { id: "g", exercise: "Squat", loadType: "barbell", minimumLoad: 45 }, // correct already
    { id: "h", exercise: "Curl", loadType: "free", minimumLoad: 5 }, // inference free: keep
    { id: "i", exercise: "Bench Press", loadType: "barbell", minimumLoad: 35 }, // custom bar: keep
    { id: "j", exercise: "Goblet Squat", loadType: "free", minimumLoad: 10 }, // non-default min: keep
    { id: "k", exercise: "Triceps Pushdown", loadType: "free", minimumLoad: 5 }, // regex fix -> machine
    { id: "l", exercise: "Leg Press", loadType: "machine", minimumLoad: 5 },
    { id: "m", exercise: "Close-Grip Bench", loadType: "free", minimumLoad: 5 }, // -> barbell 45
  ];
  const plan = {
    monday: day,
    tuesday: [],
    __meta: { monday: { type: "training", warmup: [{ id: "w", name: "Bench Press", loadType: "free" }] } },
  };
  const seedAll = () => {
    seed("liftflow_plan", plan);
    seed("liftflow_saved_splits", [
      { id: "s1", name: "Old", plan: { friday: [day[0], day[4]] } },
      { id: "s2", name: "Clean", plan: { friday: [day[6]] } },
    ]);
    seed("liftflow_custom_exercises", [
      { id: "c1", exercise: "Bench Press", loadType: "free" }, // old custom default, no minimum
      { id: "c2", exercise: "Cable Fly", loadType: "" }, // auto
      { id: "c3", exercise: "Hack Squat", loadType: "barbell", minimumLoad: 45 },
      { id: "c4", exercise: "Bench Press", loadType: "machine" },
    ]);
  };

  test("plan lifts are repaired, deliberate choices kept", () => {
    seedAll();
    const p = getPlan();
    const byId = Object.fromEntries(p.monday.map((l) => [l.id, [l.loadType, l.minimumLoad]]));
    assert.deepEqual(byId, {
      a: ["machine", 5],
      b: ["dumbbell", 5],
      c: ["barbell", 20],
      d: ["barbell", 45],
      e: ["machine", 5],
      f: ["dumbbell", 5],
      g: ["barbell", 45],
      h: ["free", 5],
      i: ["barbell", 35],
      j: ["free", 10],
      k: ["machine", 5],
      l: ["machine", 5],
      m: ["barbell", 45],
    });
    assert.deepEqual(p.__meta, plan.__meta, "meta untouched");
    assert.deepEqual(p.tuesday, []);
  });

  test("saved splits and custom exercises are repaired", () => {
    seedAll();
    const splits = getSavedSplits();
    assert.deepEqual(
      splits[0].plan.friday.map((l) => [l.loadType, l.minimumLoad]),
      [
        ["machine", 5],
        ["machine", 5],
      ],
    );
    assert.equal(splits[0].name, "Old");
    assert.equal(splits[1].id, "s2");

    const custom = getCustomExercises();
    assert.deepEqual(
      custom.map((e) => [e.loadType, e.minimumLoad]),
      [
        ["barbell", undefined],
        ["", undefined],
        ["machine", 5],
        ["machine", undefined],
      ],
    );
    assert.deepEqual(LP.getLoadProfile(custom[0]), { type: "barbell", minimumLoad: 45 });
  });

  test("each store records its migration flag", () => {
    seedAll();
    getPlan();
    getSavedSplits();
    getCustomExercises();
    assert.deepEqual(stored(LP.MIGRATIONS_KEY).sort(), [
      "load-types-v1:custom_exercises",
      "load-types-v1:plan",
      "load-types-v1:saved_splits",
      "template-cues-v1:plan",
      "template-cues-v1:saved_splits",
    ]);
  });

  test("runs once: re-reading doesn't rewrite and later deliberate 'free' is kept", () => {
    seedAll();
    getPlan();
    getSavedSplits();
    getCustomExercises();
    const before = localStorage.getItem("liftflow_plan");
    const stop = countWrites();
    getPlan();
    getSavedSplits();
    getCustomExercises();
    assert.equal(stop(), 0);
    assert.equal(localStorage.getItem("liftflow_plan"), before);

    const p = getPlan();
    p.monday.push({ id: "z", exercise: "Bench Press", loadType: "free", minimumLoad: 5 });
    seed("liftflow_plan", p);
    assert.equal(getPlan().monday.find((l) => l.id === "z").loadType, "free");
  });

  test("pure repair is idempotent", () => {
    const once = LP.repairPlanLoadProfiles(plan);
    assert.equal(LP.repairPlanLoadProfiles(once), once);
  });

  test("already-correct plan: only the flags are written", () => {
    seed("liftflow_plan", { monday: [day[6], day[4]] });
    const stop = countWrites();
    getPlan();
    assert.equal(stop(), 2);
  });

  test("corrupt JSON doesn't throw", () => {
    seed("liftflow_plan", "{oops");
    assert.deepEqual(getPlan(), {});
  });

  test("flags from other migrations are preserved", () => {
    seed(LP.MIGRATIONS_KEY, ["other"]);
    getPlan();
    assert.deepEqual(stored(LP.MIGRATIONS_KEY), ["other", "load-types-v1:plan", "template-cues-v1:plan"]);
  });
});

describe("template-cues-v1 migration", () => {
  const old = "Primary lift. Rest 2-3 minutes between working sets.";
  const lift = (id, note) => ({
    id,
    exercise: "Bench Press",
    loadType: "barbell",
    minimumLoad: 45,
    note,
    stretches: note,
  });

  test("old Peytonium notes become warm-up cues; edited and other notes stay", () => {
    seed("liftflow_plan", {
      Monday: [lift("a", old), lift("b", "Pause the first rep"), lift("c", "")],
      __meta: { Monday: { name: "Upper" } },
    });
    const p = getPlan();
    assert.deepEqual(
      p.Monday.map((l) => [l.note, l.stretches]),
      [
        ["Band pull-aparts, shoulder circles", "Band pull-aparts, shoulder circles"],
        ["Pause the first rep", "Pause the first rep"],
        ["", ""],
      ],
    );
    assert.deepEqual(p.__meta, { Monday: { name: "Upper" } });
  });

  test("saved splits are updated too", () => {
    seed("liftflow_saved_splits", [{ id: "s1", name: "Mine", plan: { Monday: [lift("a", old)] } }]);
    assert.equal(getSavedSplits()[0].plan.Monday[0].note, "Band pull-aparts, shoulder circles");
  });

  test("the new cues read as template warm-ups", () => {
    seed("liftflow_plan", { Monday: [lift("a", old)] });
    assert.equal(isTemplateCue(getPlan().Monday[0].note), true);
    assert.equal(isTemplateCue(old), false);
  });
});

describe("profile PR fields -> manual PRs", () => {
  const bench = (date, weight, reps) => ({
    id: `w${date}`,
    date,
    workout: [{ exercise: "Bench Press", sets: [{ weight, reps }] }],
  });

  const seedProfile = () => {
    seed("liftflow_profile", { name: "P", benchPR: "275", squatPR: "", deadliftPR: "405" });
    seed("liftflow_manual_prs", [{ id: "x", exercise: "Deadlift", weight: 385, reps: 1, date: 5 }]);
  };

  test("migrated into manual PRs, heavier profile value wins and drops its reps", () => {
    seedProfile();
    const after = getManualPRs()
      .map((p) => [p.exercise, p.weight, p.reps, p.date])
      .sort();
    assert.deepEqual(after, [
      ["Bench Press", 275, "", 0],
      ["Deadlift", 405, "", 5],
    ]);
  });

  test("profile PR fields are cleared and the migration is idempotent", () => {
    seedProfile();
    getManualPRs();
    assert.deepEqual(Object.keys(stored("liftflow_profile")), ["name"]);
    assert.equal(getManualPRs().length, 2);
  });

  test("an old profile PR still loses to a heavier log", () => {
    seedProfile();
    assert.equal(buildPRMap([bench(10, 285, 1)], getManualPRs())["Bench Press"].weight, 285);
  });

  test("big three after migration", () => {
    seedProfile();
    const lifts = getBigThree([bench(10, 285, 3)], getManualPRs()).lifts.map((l) => [l.value, l.reps]);
    // Deadlift comes from the migrated profile value, which carries no reps.
    assert.deepEqual(lifts, [
      [285, 3],
      [0, ""],
      [405, ""],
    ]);
  });

  test("big three: migrated profile value beats lighter logs, no reps borrowed from other lifts", () => {
    seed("liftflow_profile", { benchPR: 315 });
    const workouts = [
      {
        id: "a",
        date: 1,
        workout: [
          { exercise: "Bench Press", sets: [{ weight: 225, reps: 5 }] },
          { exercise: "Close-Grip Bench", sets: [{ weight: 245, reps: 3 }] },
        ],
      },
    ];
    const [benchLift] = getBigThree(workouts, getManualPRs()).lifts;
    assert.deepEqual([benchLift.value, benchLift.reps], [315, ""]);
  });
});
