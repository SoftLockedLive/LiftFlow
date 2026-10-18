import { getBaseExercise, getLiftSets, getWorkoutItems, normalizeExerciseName } from "./workoutAnalytics";

// Estimated one-rep max (Epley). Past 12 reps the estimate stops meaning much, so those
// sets don't get one. Weights are whatever unit they come in (stored lb everywhere here).
export const E1RM_MAX_REPS = 12;

export function estimateOneRepMax(weight, reps) {
  const w = Number(weight || 0);
  const r = Math.floor(Number(reps || 0));
  if (!(w > 0) || !(r >= 1) || r > E1RM_MAX_REPS) return 0;
  return r === 1 ? w : w * (1 + r / 30);
}

// One point per logged session of `exercise`, oldest first: the session's top weight and its
// best estimated 1RM (the set that produced it). Sessions without a weighted rep set are skipped.
export function buildLiftTimeline(workouts, exercise) {
  const target = normalizeExerciseName(exercise);
  const points = [];
  if (!target) return points;

  (Array.isArray(workouts) ? workouts : []).forEach((session) => {
    const items = getWorkoutItems(session);
    // Old sessions were bare arrays with the date on each lift.
    const sessionDate = toTime(session?.date || items[0]?.date);
    items.forEach((lift) => {
      if (getBaseExercise(lift) !== target) return;
      let topWeight = 0;
      let best = null;
      getLiftSets(lift).forEach((set) => {
        const weight = Number(set.weight || 0);
        const reps = Number(set.reps || 0);
        if (!(weight > 0) || !(reps > 0)) return;
        topWeight = Math.max(topWeight, weight);
        const e1rm = estimateOneRepMax(weight, reps);
        if (e1rm > (best?.e1rm || 0)) best = { e1rm, weight, reps };
      });
      if (!topWeight) return;
      points.push({
        date: (Array.isArray(session) && toTime(lift?.date)) || sessionDate || null,
        topWeight,
        e1rm: best?.e1rm || 0,
        bestSet: best ? { weight: best.weight, reps: best.reps } : null,
      });
    });
  });

  return markDeloads(points);
}

// A session clearly lighter than anything before it (<= 92% of the heaviest earlier top
// weight) is a deload or light day.
const DELOAD_RATIO = 0.92;

function markDeloads(points) {
  let heaviest = 0;
  return points.map((point) => {
    const deload = heaviest > 0 && point.topWeight <= heaviest * DELOAD_RATIO;
    heaviest = Math.max(heaviest, point.topWeight);
    return { ...point, deload };
  });
}

// A lift has stalled when its best estimated 1RM hasn't been beaten in the last
// STALL_SESSIONS sessions and none of those was already a deload. Returns null when it
// hasn't, or { sessions, best } with the number of sessions since that best.
export const STALL_SESSIONS = 3;

export function detectStall(timeline) {
  const points = (Array.isArray(timeline) ? timeline : []).filter((point) => point.e1rm > 0);
  if (points.length < STALL_SESSIONS + 1) return null;

  let bestIndex = 0;
  points.forEach((point, index) => {
    if (point.e1rm > points[bestIndex].e1rm + 1e-6) bestIndex = index;
  });
  const sessions = points.length - 1 - bestIndex;
  if (sessions < STALL_SESSIONS) return null;
  if (points.slice(-STALL_SESSIONS).some((point) => point.deload)) return null;
  return { sessions, best: points[bestIndex] };
}

// Where a lift stands: "new-best" (latest session set its best), "stalled", "steady"
// (best is recent enough), or "building" (too few sessions to judge).
export function getLiftTrend(timeline) {
  const points = (Array.isArray(timeline) ? timeline : []).filter((point) => point.e1rm > 0);
  if (points.length < 2) return { status: "building", stall: null };
  const stall = detectStall(points);
  if (stall) return { status: "stalled", stall };
  const latest = points[points.length - 1];
  const earlierBest = Math.max(...points.slice(0, -1).map((point) => point.e1rm));
  return { status: latest.e1rm > earlierBest + 1e-6 ? "new-best" : "steady", stall: null };
}

// Rep PRs from a just-finished workout: per exercise, its best estimated-1RM set when that
// beats every earlier session's, for lifts with history that didn't already set a weight PR
// (`weightPrs`, from detectPRs). 215 x 10 after a 225 x 5 best is one.
export function detectRepPRs(previousWorkouts, completedLifts, weightPrs = []) {
  const skip = new Set((Array.isArray(weightPrs) ? weightPrs : []).map((pr) => pr.exercise));
  const best = {};
  (Array.isArray(completedLifts) ? completedLifts : []).forEach((lift) => {
    const exercise = getBaseExercise(lift);
    if (!exercise || skip.has(exercise)) return;
    getLiftSets(lift).forEach((set) => {
      const e1rm = estimateOneRepMax(set.weight, set.reps);
      if (e1rm > (best[exercise]?.e1rm || 0)) {
        best[exercise] = { exercise, weight: Number(set.weight), reps: Number(set.reps), e1rm };
      }
    });
  });

  return Object.values(best).flatMap((pr) => {
    const earlier = buildLiftTimeline(previousWorkouts, pr.exercise).filter((point) => point.e1rm > 0);
    if (earlier.length === 0) return [];
    const previous = Math.max(...earlier.map((point) => point.e1rm));
    return pr.e1rm > previous + 1e-6 ? [{ ...pr, previous }] : [];
  });
}

// Epoch ms from a stored date (timestamp or date string); 0 when missing or invalid.
function toTime(value) {
  if (!value) return 0;
  const number = Number(value);
  if (Number.isFinite(number)) return number;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}
