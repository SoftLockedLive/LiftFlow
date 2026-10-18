// Shared test helpers. The environment itself (window, localStorage) comes from setup/register.mjs.
import { AssertionError } from "node:assert";

const realRandomUUID = crypto.randomUUID.bind(crypto);
let uuidCounter = 0;

// Fresh storage (and its own setItem, in case a test spied on it) plus deterministic ids.
export function resetEnv() {
  localStorage.clear();
  delete localStorage.setItem;
  uuidCounter = 0;
  crypto.randomUUID = () => `uuid-${++uuidCounter}`;
}

export function restoreRandomUUID() {
  crypto.randomUUID = realRandomUUID;
}

export function seed(key, value) {
  localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
}

export function stored(key) {
  const raw = localStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
}

// Counts localStorage writes until the returned stop() is called.
export function countWrites() {
  let writes = 0;
  const original = localStorage.setItem;
  localStorage.setItem = function (key, value) {
    writes++;
    return original.call(this, key, value);
  };
  return () => {
    delete localStorage.setItem;
    return writes;
  };
}

// Sets of the same weight: s(225, 5, 5, 5).
export const s = (weight, ...reps) => reps.map((r) => ({ weight, reps: r }));

// History with one session holding one lift.
export const oneSession = (exercise, plannedReps, sets, extra = {}) => [
  { id: "s1", date: Date.now(), workout: [{ exercise, plannedReps, sets, ...extra }] },
];

// Runs `check` for every case and stops at the first failure, reporting which case broke
// instead of emitting one assertion per case. Returns the number of cases checked.
export function sweep(cases, label, check) {
  let count = 0;
  for (const item of cases) {
    try {
      check(item);
    } catch (error) {
      const message = `sweep case ${label(item)} failed after ${count} passing case(s): ${error.message}`;
      if (error instanceof AssertionError) {
        throw new AssertionError({ message, actual: error.actual, expected: error.expected, operator: error.operator });
      }
      throw new Error(message, { cause: error });
    }
    count++;
  }
  return count;
}
