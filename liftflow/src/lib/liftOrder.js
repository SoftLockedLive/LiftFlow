import { getBaseExercise, getLiftSets, getWorkoutItems } from "./workoutAnalytics";

// Doing a lift after more work for the same muscle than usual makes it weaker (curls after
// another curl variation). This many extra same-muscle sets beforehand marks it pre-fatigued,
// so a weaker result there doesn't drag down its trend or the coach (see markOffSessions).
export const PREFATIGUE_EXTRA_SETS = 2;
const USUAL_SESSIONS = 5;

// `lifts` are a finished workout's lifts in program order, each set stamped with `at` (ms) when
// it was logged. Adds `sameMuscleSetsBefore` (same-muscle sets logged before this lift's first
// set) and `preFatigued` to each lift. "Usual" is the median of that number over the lift's
// last few sessions, or, with no history, what the program order puts before it. Lifts without
// timestamps (logged before this existed) are returned unchanged.
export function annotateLiftOrder(lifts, previousWorkouts = []) {
  const safeLifts = Array.isArray(lifts) ? lifts : [];
  return safeLifts.map((lift, index) => {
    const start = firstLoggedAt(lift);
    if (!start) return lift;
    const group = lift.muscleGroup || "other";
    const before = safeLifts.reduce((count, other, otherIndex) => {
      if (otherIndex === index || (other.muscleGroup || "other") !== group) return count;
      return count + getLiftSets(other).filter((set) => Number(set.at) > 0 && Number(set.at) < start).length;
    }, 0);
    const usual = usualSetsBefore(previousWorkouts, getBaseExercise(lift)) ?? plannedSetsBefore(safeLifts, index);
    return { ...lift, sameMuscleSetsBefore: before, preFatigued: before >= usual + PREFATIGUE_EXTRA_SETS };
  });
}

function firstLoggedAt(lift) {
  const times = getLiftSets(lift)
    .map((set) => Number(set.at))
    .filter((time) => time > 0);
  return times.length ? Math.min(...times) : 0;
}

// Median same-muscle sets before this lift in its recent sessions that recorded it, or null.
function usualSetsBefore(workouts, exercise) {
  const values = [];
  const list = Array.isArray(workouts) ? workouts : [];
  for (let index = list.length - 1; index >= 0 && values.length < USUAL_SESSIONS; index -= 1) {
    getWorkoutItems(list[index]).forEach((lift) => {
      if (getBaseExercise(lift) === exercise && typeof lift.sameMuscleSetsBefore === "number") {
        values.push(lift.sameMuscleSetsBefore);
      }
    });
  }
  if (values.length === 0) return null;
  const sorted = values.sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

// Same-muscle sets the program puts before this lift (planned set counts of earlier lifts).
function plannedSetsBefore(lifts, index) {
  const group = lifts[index].muscleGroup || "other";
  return lifts.slice(0, index).reduce((count, other) => {
    if ((other.muscleGroup || "other") !== group) return count;
    return count + (Number.parseInt(other.plannedSets, 10) || getLiftSets(other).length);
  }, 0);
}
