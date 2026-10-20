import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildPRMap, buildPRRecords, detectPRs } from "../src/lib/prRecords.js";
import { getBigThree } from "../src/lib/bigThree.js";
import { buildCoachRecommendation as C, buildLiveSetRecommendation as LV } from "../src/lib/coach.js";
import * as M from "../src/lib/manualPRs.js";
import * as U from "../src/lib/units.js";
import { resetEnv, s } from "./helpers.mjs";

beforeEach(resetEnv);

const DAY = 864e5;
const now = Date.now();
const session = (date, lifts) => ({ id: `w${date}`, date, workout: lifts });
const benchLift = (sets) => ({ exercise: "Bench Press", sets: sets.map(([weight, reps]) => ({ weight, reps })) });
const benchAt = (date, weight, reps = 1) => session(date, [benchLift([[weight, reps]])]);
const manualBench = (date, weight, reps = 1) => [{ id: "m", exercise: "Bench Press", weight, reps, date }];

describe("PR precedence: logged vs manual", () => {
  test("heavier logged beats lower undated manual", () => {
    const r = buildPRMap([benchAt(1, 315)], [{ id: "a", exercise: "Bench Press", weight: 225, reps: 5 }])[
      "Bench Press"
    ];
    assert.deepEqual([r.weight, r.source], [315, "history"]);
  });

  test("heavier manual wins (name normalized)", () => {
    const r = buildPRMap([benchAt(1, 200, 3)], [{ id: "a", exercise: "Bench", weight: 205, reps: 1 }])["Bench Press"];
    assert.deepEqual([r.weight, r.source], [205, "manual"]);
  });

  test("rep tie-break at equal weight", () => {
    const r = buildPRMap([benchAt(1, 225, 3), benchAt(2, 225, 5)], [])["Bench Press"];
    assert.deepEqual([r.weight, r.reps], [225, 5]);
  });

  test("unlogged heavier manual PR counts", () => {
    const r = buildPRMap([benchAt(10, 225, 5)], manualBench(20, 245))["Bench Press"];
    assert.deepEqual([r.weight, r.source], [245, "manual"]);
  });

  test("dated manual overrides a heavier older log (bad log)", () => {
    const r = buildPRMap([benchAt(10, 315)], manualBench(20, 225, 5))["Bench Press"];
    assert.deepEqual([r.weight, r.source], [225, "manual"]);
  });

  test("later heavier log beats the manual", () => {
    const r = buildPRMap([benchAt(10, 315), benchAt(30, 230, 3)], manualBench(20, 225, 5))["Bench Press"];
    assert.deepEqual([r.weight, r.source], [230, "history"]);
  });

  test("later lighter log doesn't", () => {
    const r = buildPRMap([benchAt(30, 220, 8)], manualBench(20, 225, 5))["Bench Press"];
    assert.deepEqual([r.weight, r.source], [225, "manual"]);
  });

  test("relative dates (days ago)", () => {
    const manual = [{ id: "m", exercise: "Bench", weight: 225, reps: 1, date: now - 10 * DAY }];
    assert.equal(buildPRMap([benchAt(now - 20 * DAY, 250)], manual)["Bench Press"].weight, 225);
    assert.equal(
      buildPRMap([benchAt(now - 20 * DAY, 250), benchAt(now - DAY, 230)], manual)["Bench Press"].weight,
      230,
    );
  });

  test("ISO string session dates", () => {
    const r = buildPRMap(
      [{ date: "2026-10-01T00:00:00Z", workout: [{ exercise: "Deadlift", sets: [{ weight: 405, reps: 1 }] }] }],
      [{ id: "m", exercise: "Deadlift", weight: 400, date: new Date("2026-09-01").getTime() }],
    );
    assert.equal(r.Deadlift.weight, 405);
  });
});

describe("legacy and malformed sessions", () => {
  test("legacy array session vs undated (migrated) manual", () => {
    const legacy = [[{ exercise: "Squat", date: now - 30 * DAY, sets: [{ weight: 315, reps: 3 }] }]];
    const r = buildPRMap(legacy, [{ id: "m", exercise: "Squat", weight: 300, date: 0 }]);
    assert.equal(r.Squat.weight, 315);
    assert.equal(r.Squat.source, "history");
    assert.equal(r.Squat.date, now - 30 * DAY);
  });

  test("undated manual stays when heavier", () => {
    const r = buildPRMap(
      [[{ exercise: "Squat", sets: [{ weight: 315, reps: 3 }] }]],
      [{ id: "m", exercise: "Squat", weight: 330, date: 0 }],
    );
    assert.equal(r.Squat.weight, 330);
    assert.equal(r.Squat.source, "manual");
  });

  test("empty and junk sessions", () => {
    assert.deepEqual(buildPRRecords([], []), []);
    assert.deepEqual(buildPRRecords([null, {}, []], []), []);
  });

  test("big three from an undated session", () => {
    const workouts = [{ workout: [{ exercise: "Squat", sets: [{ weight: 200, reps: 5 }] }] }];
    assert.equal(getBigThree(workouts, []).total, 200);
  });
});

describe("detectPRs", () => {
  test("a lift's first log is its baseline, not a PR", () => {
    const sets = benchLift([
      [135, 8],
      [185, 5],
      [225, 3],
    ]);
    assert.deepEqual(detectPRs([], [sets], []), []);
  });

  test("PR once per exercise, heaviest set", () => {
    const prs = detectPRs(
      [benchAt(now - DAY, 200)],
      [
        benchLift([
          [135, 8],
          [205, 5],
          [225, 3],
        ]),
      ],
      [],
    );
    assert.deepEqual(
      prs.map((p) => p.weight),
      [225],
    );
  });

  test("beating the previous best", () => {
    assert.equal(detectPRs([benchAt(now - DAY, 200)], [benchLift([[205, 1]])], []).length, 1);
  });

  test("manual PR seeds detection", () => {
    const prs = detectPRs(
      [],
      [{ exercise: "Squat", sets: [{ weight: 185, reps: 5 }] }],
      [{ exercise: "Squat", weight: 225 }],
    );
    assert.deepEqual(prs, []);
  });

  test("no reps, no PR", () => assert.deepEqual(detectPRs([], [benchLift([[200, 0]])], []), []));

  test("same weight twice -> one PR", () => {
    assert.equal(
      detectPRs(
        [benchAt(1, 185, 5)],
        [
          benchLift([
            [190, 5],
            [190, 5],
          ]),
        ],
        [],
      ).length,
      1,
    );
  });

  test("no PR under a heavier manual PR", () => {
    assert.deepEqual(detectPRs([benchAt(10, 200, 5)], [benchLift([[240, 1]])], manualBench(20, 245)), []);
  });

  test("beating a manual PR reports the manual as previous, best reps at that weight", () => {
    const prs = detectPRs(
      [],
      [
        benchLift([
          [250, 1],
          [250, 2],
        ]),
      ],
      manualBench(20, 245),
    );
    assert.deepEqual(
      prs.map((p) => [p.weight, p.reps, p.previous]),
      [[250, 2, 245]],
    );
  });
});

describe("live PR hint agrees with detectPRs", () => {
  const bench = { exercise: "Bench Press", sets: "3", reps: "5" };
  const kgS = (kg, ...reps) => s(U.fromDisplay(kg, "kg"), ...reps);
  const history = (sets) => [session(now - DAY, [{ exercise: "Bench Press", plannedReps: "5", sets }])];

  const cases = [
    [s(190, 5, 5, 5), "kg", [84, 86, 86.25, 87.5]],
    [kgS(85, 5, 5, 5), "lbs", [185, 187.5, 190]],
    [s(188.5, 5), "kg", [85.25, 85.5, 86]],
  ];
  for (const [hist, units, logs] of cases) {
    test(`history ${hist[0].weight} lb, logging in ${units}`, () => {
      const h = history(hist);
      const lift = { ...bench, prRecord: buildPRMap(h, [])["Bench Press"] };
      const coach = C(lift, h, units);
      for (const w of logs) {
        const set = units === "kg" ? kgS(w, 5) : s(w, 5);
        const live = /New PR/.test(LV(lift, set, coach).label);
        const finish = detectPRs(h, [{ exercise: "Bench Press", sets: set }], []).length > 0;
        assert.equal(live, finish, `${w} ${units}`);
      }
    });
  }

  test("manual PR below logged best: live matches finish", () => {
    const h = history(s(200, 5, 5, 5));
    const manual = [{ id: "m", exercise: "Bench Press", weight: 180, reps: 5, date: now }];
    const lift = { ...bench, prRecord: buildPRMap(h, manual)["Bench Press"] };
    assert.equal(LV(lift, s(190, 5), C(lift, h)).label, "New PR: 190 lb");
    assert.equal(detectPRs(h, [{ exercise: "Bench Press", sets: s(190, 5) }], manual).length, 1);
  });

  test("estimate text quotes the PR as displayed", () => {
    const e = C({ ...bench, prRecord: { weight: 180, source: "manual" } }, [], "kg");
    assert.match(e.detail, /manual PR of 81.65 kg/);
    assert.equal(e.headline, "70 kg");
    const e2 = C({ ...bench, prRecord: { weight: 185, source: "history" } }, [
      session(1, [{ exercise: "Bench Press", sets: [{ weight: 185 }] }]),
    ]);
    assert.match(e2.detail, /logged best of 185 lb/);
  });
});

describe("manual PR storage", () => {
  test("upsert dedupes by exercise and edits by id", () => {
    M.saveManualPRs([]);
    let list = M.upsertManualPR({ exercise: "bench", weight: 225, reps: 1 });
    list = M.upsertManualPR({ exercise: "Squat", weight: 315, reps: 1 });
    const bench = list.find((p) => p.exercise === "Bench Press");
    assert.ok(bench, "name normalized to Bench Press");
    // Renaming an edited PR onto another exercise replaces that exercise's entry.
    list = M.upsertManualPR({ id: bench.id, exercise: "Squat", weight: 320, reps: 1 });
    assert.equal(list.length, 1);
    assert.equal(list[0].weight, 320);
    assert.equal(list[0].id, bench.id);
    list = M.upsertManualPR({ exercise: "Squat", weight: 330 });
    assert.equal(list.length, 1);
    assert.equal(list[0].weight, 330);
    list = M.upsertManualPR({ exercise: "Deadlift", weight: 405 });
    assert.equal(list.length, 2);
    list = M.deleteManualPR(list[0].id);
    assert.equal(list.length, 1);
  });

  test("rename onto an existing exercise leaves one record", () => {
    M.saveManualPRs([
      { id: "1", exercise: "Bench Press", weight: 225, reps: 1 },
      { id: "2", exercise: "Squat", weight: 315, reps: 1 },
    ]);
    M.upsertManualPR({ id: "2", exercise: "Bench Press", weight: 250, reps: 1 });
    assert.deepEqual(
      M.getManualPRs().map((p) => [p.id, p.exercise, p.weight]),
      [["2", "Bench Press", 250]],
    );
  });

  test("new entries get ids from crypto.randomUUID", () => {
    const [pr] = M.upsertManualPR({ exercise: "Squat", weight: 300, reps: 1 });
    assert.equal(pr.id, "uuid-1");
  });

  test("corrupt storage reads as empty", () => {
    localStorage.setItem("liftflow_manual_prs", "{nope");
    assert.deepEqual(M.getManualPRs(), []);
  });
});
