import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  DRAFT_KEY,
  discardWorkoutDraft,
  getResumeDraft,
  isLoggedSet,
  summarizeDraft,
} from "../src/lib/workoutDrafts.js";
import { resetEnv, seed, stored } from "./helpers.mjs";

beforeEach(resetEnv);

const plan = { Monday: [{ id: "bench", exercise: "Bench Press" }], Wednesday: [{ id: "squat", exercise: "Squat" }] };

describe("workout drafts", () => {
  test("a set needs reps or a time to count", () => {
    assert.equal(isLoggedSet({ weight: 135, reps: 8 }), true);
    assert.equal(isLoggedSet({ reps: 10 }), true);
    assert.equal(isLoggedSet({ duration: "45 sec" }), true);
    assert.equal(isLoggedSet({ weight: 135, reps: 0 }), false);
    assert.equal(isLoggedSet({}), false);
  });

  // The reported bug: typing in a row and clearing it left the Resume card up for good.
  test("rows typed in and cleared don't keep a workout in progress", () => {
    seed(DRAFT_KEY, {
      Monday: {
        bench: [
          { weight: 0, weightInput: "", weightUnits: "lb", reps: 0 },
          { weight: 135, weightInput: "135", weightUnits: "lb", reps: 0 },
          {},
        ],
      },
    });
    assert.equal(getResumeDraft(plan), null);
  });

  test("counts logged sets and added lifts, skipping lifts no longer in the plan", () => {
    const draft = {
      bench: [{ weight: 135, reps: 8 }, { weight: 135, reps: 0 }, null],
      removed: [{ weight: 95, reps: 10 }],
      added: [{ reps: 12 }],
      __extraLifts: [{ id: "added", exercise: "Dip" }],
      __warmup: { band: true },
    };
    assert.deepEqual(summarizeDraft(draft, "Monday", plan.Monday), { sets: 2, addedLifts: 1 });
  });

  test("resumes the first day with something logged; discarding a day leaves the others", () => {
    seed(DRAFT_KEY, {
      Monday: { bench: [{ weight: 0, reps: 0 }] },
      Wednesday: { squat: [{ weight: 225, reps: 5 }] },
      Friday: { __extraLifts: [{ id: "x", exercise: "Curl" }] },
    });
    assert.deepEqual(getResumeDraft(plan), { day: "Wednesday", sets: 1, addedLifts: 0 });
    discardWorkoutDraft("Wednesday");
    assert.deepEqual(Object.keys(stored(DRAFT_KEY)), ["Monday", "Friday"]);
    assert.deepEqual(getResumeDraft(plan), { day: "Friday", sets: 0, addedLifts: 1 });
  });
});
