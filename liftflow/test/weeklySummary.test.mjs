import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildWeeklySummary, startOfWeek } from "../src/lib/weeklySummary.js";
import { s } from "./helpers.mjs";

// Wednesday, Oct 15 2025, noon local time.
const NOW = new Date(2025, 9, 15, 12).getTime();
const at = (month, day) => new Date(2025, month, day, 18).getTime();
const session = (date, ...lifts) => ({ id: `w${date}`, date, workout: lifts });
const lift = (exercise, muscleGroup, sets) => ({ exercise, muscleGroup, sets });

describe("weekly summary", () => {
  test("weeks start on Monday", () => {
    assert.equal(new Date(startOfWeek(NOW)).getDay(), 1);
    assert.equal(new Date(startOfWeek(NOW)).getDate(), 13);
    assert.equal(new Date(startOfWeek(new Date(2025, 9, 19, 23).getTime())).getDate(), 13);
    assert.equal(new Date(startOfWeek(new Date(2025, 9, 13, 0, 0).getTime())).getDate(), 13);
  });

  test("this week vs last week: workouts, sets, volume, muscles", () => {
    const summary = buildWeeklySummary(
      [
        session(at(9, 7), lift("Bench Press", "chest", s(200, 5, 5))),
        session(at(9, 13), lift("Bench Press", "chest", s(225, 5, 5, 5)), lift("Squat", "legs", s(300, 5))),
        session(at(9, 14), lift("Barbell Row", "back", s(135, 8, 8))),
      ],
      NOW,
    );
    assert.equal(summary.thisWeek.workouts, 2);
    assert.equal(summary.thisWeek.sets, 6);
    assert.equal(summary.thisWeek.volume, 225 * 15 + 300 * 5 + 135 * 16);
    assert.equal(summary.lastWeek.workouts, 1);
    // Oct 7 18:00 is before "this time last week" (Wednesday Oct 8, noon), so it counts.
    assert.equal(summary.lastWeekSoFar.workouts, 1);
    assert.deepEqual(
      summary.muscles.map((m) => [m.id, m.sets, m.lastSets]),
      [
        ["chest", 3, 2],
        ["back", 2, 0],
        ["legs", 1, 0],
      ],
    );
  });

  test("last week so far stops at the same day and time", () => {
    const summary = buildWeeklySummary(
      [
        session(at(9, 6), lift("Squat", "legs", s(300, 5))),
        session(at(9, 8), lift("Squat", "legs", s(300, 5, 5))),
        session(at(9, 10), lift("Squat", "legs", s(300, 5))),
      ],
      NOW,
    );
    assert.equal(summary.lastWeek.workouts, 3);
    assert.equal(summary.lastWeekSoFar.workouts, 1);
    assert.equal(summary.lastWeekSoFar.sets, 1);
  });

  test("muscle group falls back to the lift name", () => {
    const summary = buildWeeklySummary([session(at(9, 14), { exercise: "Leg Press", sets: s(400, 10) })], NOW);
    assert.equal(summary.muscles[0].id, "legs");
  });

  test("streak counts consecutive weeks, and survives an empty current week", () => {
    const weeks = [at(8, 22), at(8, 30), at(9, 8)]; // three weeks in a row, ending last week
    const summary = buildWeeklySummary(
      weeks.map((date) => session(date, lift("Squat", "legs", s(300, 5)))),
      NOW,
    );
    assert.equal(summary.thisWeek.workouts, 0);
    assert.equal(summary.streak, 3);

    const gap = buildWeeklySummary(
      [session(at(8, 22), lift("Squat", "legs", s(300, 5))), session(at(9, 14), lift("Squat", "legs", s(300, 5)))],
      NOW,
    );
    assert.equal(gap.streak, 1);
  });

  test("no history, old-format sessions, and future dates", () => {
    assert.equal(buildWeeklySummary([], NOW).hasHistory, false);
    const old = buildWeeklySummary([[{ exercise: "Squat", date: at(9, 14), sets: s(300, 5) }]], NOW);
    assert.equal(old.thisWeek.workouts, 1);
    const future = buildWeeklySummary([session(at(9, 17), lift("Squat", "legs", s(300, 5)))], NOW);
    assert.equal(future.thisWeek.workouts, 0);
  });
});
