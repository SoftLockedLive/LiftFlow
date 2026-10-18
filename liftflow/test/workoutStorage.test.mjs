import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import * as ws from "../src/lib/workoutStorage.js";
import { resetEnv, seed } from "./helpers.mjs";

beforeEach(resetEnv);

describe("workout storage", () => {
  test("empty and corrupt storage read as []", () => {
    assert.deepEqual(ws.getWorkouts(), []);
    seed("liftflow_workouts", "{bad");
    assert.deepEqual(ws.getWorkouts(), []);
    seed("liftflow_workouts", { not: "an array" });
    assert.deepEqual(ws.getWorkouts(), []);
  });

  test("saveWorkout appends a session with id, date and metadata", () => {
    ws.saveWorkout([{ exercise: "Squat", sets: [{ weight: 225, reps: 5 }] }], { day: "monday" });
    ws.saveWorkout([{ exercise: "Bench Press", sets: [] }]);
    const [first, second] = ws.getWorkouts();
    assert.equal(first.id, "uuid-1");
    assert.equal(second.id, "uuid-2");
    assert.equal(first.day, "monday");
    assert.equal(typeof first.date, "number");
    assert.equal(first.workout[0].exercise, "Squat");
  });

  test("getWorkoutId prefers id, then date, for legacy array sessions", () => {
    assert.equal(ws.getWorkoutId({ id: "abc", date: 5 }, 0), "abc");
    assert.equal(ws.getWorkoutId({ date: 5 }, 2), "5-2");
    assert.equal(ws.getWorkoutId([{ date: 7 }], 1), "7-1");
    assert.equal(ws.getWorkoutId([], 3), "session-3");
  });

  test("update and delete a lift in a session", () => {
    ws.saveWorkouts([
      {
        id: "a",
        date: 1,
        workout: [
          { exercise: "Squat", sets: [{ weight: 225, reps: 5 }] },
          { exercise: "Row", sets: [{ weight: 135, reps: 8 }] },
        ],
      },
      { id: "b", date: 2, workout: [{ exercise: "Bench Press", sets: [{ weight: 185, reps: 5 }] }] },
    ]);
    let out = ws.updateLiftInWorkout("a", 1, { sets: [{ weight: 145, reps: 8 }] });
    assert.deepEqual(out[0].workout[1], { exercise: "Row", sets: [{ weight: 145, reps: 8 }] });
    assert.deepEqual(out[1], ws.getWorkouts()[1], "other sessions untouched");

    out = ws.deleteLiftFromWorkout("a", 0);
    assert.deepEqual(
      out[0].workout.map((l) => l.exercise),
      ["Row"],
    );
    // Removing the last lift removes the session.
    out = ws.deleteLiftFromWorkout("b", 0);
    assert.deepEqual(
      out.map((w) => w.id),
      ["a"],
    );
    assert.deepEqual(ws.deleteWorkout("a"), []);
  });

  test("legacy array sessions: delete lift then the whole session", () => {
    seed("liftflow_workouts", [
      [
        { exercise: "Squat", date: 5, sets: [{ weight: 100, reps: 5 }] },
        { exercise: "Bench", date: 5, sets: [] },
      ],
    ]);
    const id = ws.getWorkoutId(ws.getWorkouts()[0], 0);
    assert.equal(id, "5-0");
    ws.deleteLiftFromWorkout(id, 0);
    assert.equal(ws.getWorkouts()[0].length, 1);
    ws.updateLiftInWorkout(id, 0, { sets: [{ weight: 95, reps: 5 }] });
    assert.deepEqual(ws.getWorkouts()[0][0].sets, [{ weight: 95, reps: 5 }]);
    ws.deleteWorkout(ws.getWorkoutId(ws.getWorkouts()[0], 0));
    assert.equal(ws.getWorkouts().length, 0);
  });
});
