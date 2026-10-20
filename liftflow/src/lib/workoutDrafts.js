// In-progress workouts, one per weekday, kept until the workout is finished or discarded. Each
// draft maps a lift id to its set rows; keys starting with "__" hold page state (warm-up
// checkmarks, swaps, lifts added mid-workout).
export const DRAFT_KEY = "liftflow_workout_drafts";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function getWorkoutDrafts() {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    return isPlainObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveWorkoutDrafts(drafts) {
  if (typeof window === "undefined") return;
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
}

export function discardWorkoutDraft(day) {
  const drafts = getWorkoutDrafts();
  delete drafts[day];
  saveWorkoutDrafts(drafts);
  return drafts;
}

// A set counts once it has reps, or a time for timed lifts. A row that was typed in and then
// cleared, or has only a weight so far, isn't logged yet.
export function isLoggedSet(set) {
  return Number(set?.reps || 0) > 0 || Boolean(String(set?.duration || "").trim());
}

// What a day's draft holds: logged sets on lifts still in the plan (the Workout page can't show
// the others), and lifts added during the workout. Lifts without an id get the same fallback
// id as in lib/trainingEngine.
export function summarizeDraft(draft, day, dayLifts) {
  const empty = { sets: 0, addedLifts: 0 };
  if (!isPlainObject(draft)) return empty;
  const liftIds = new Set(
    (Array.isArray(dayLifts) ? dayLifts : []).map(
      (lift, index) => lift?.id || `${day}-${index}-${String(lift?.exercise || "lift").replace(/[^a-z0-9]+/gi, "-")}`,
    ),
  );
  const addedLifts = Array.isArray(draft.__extraLifts) ? draft.__extraLifts.filter(Boolean) : [];
  addedLifts.forEach((lift) => liftIds.add(lift.id));
  const sets = Object.entries(draft).reduce((count, [key, value]) => {
    if (key.startsWith("__") || !liftIds.has(key) || !Array.isArray(value)) return count;
    return count + value.filter(isLoggedSet).length;
  }, 0);
  return { sets, addedLifts: addedLifts.length };
}

// The first weekday with a workout in progress, for Home's Resume card.
export function getResumeDraft(plan) {
  const drafts = getWorkoutDrafts();
  for (const day of DAYS) {
    const summary = summarizeDraft(drafts[day], day, plan?.[day]);
    if (summary.sets + summary.addedLifts > 0) return { day, ...summary };
  }
  return null;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
