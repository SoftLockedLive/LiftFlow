import { migrateStoredJson, repairPlanLoadProfiles, runStorageMigration } from "./loadProfiles";
import { replaceRetiredCues } from "./programTemplates";

const STORAGE_KEY = "liftflow_plan";
const SAVED_SPLITS_KEY = "liftflow_saved_splits";

// One-time repair of loadType/minimumLoad written by older inference (see repairStoredLoadProfile).
// Then swaps the old Peytonium coaching notes for warm-up cues (see replaceRetiredCues).
function migratePlanStorage() {
  runStorageMigration("load-types-v1:plan", () => migrateStoredJson(STORAGE_KEY, repairPlanLoadProfiles));
  runStorageMigration("template-cues-v1:plan", () => migrateStoredJson(STORAGE_KEY, replaceRetiredCues));
}

function migrateSavedSplitStorage() {
  runStorageMigration("load-types-v1:saved_splits", () =>
    migrateStoredJson(SAVED_SPLITS_KEY, (splits) => mapSplitPlans(splits, repairPlanLoadProfiles)),
  );
  runStorageMigration("template-cues-v1:saved_splits", () =>
    migrateStoredJson(SAVED_SPLITS_KEY, (splits) => mapSplitPlans(splits, replaceRetiredCues)),
  );
}

// `transform` over each saved split's plan, keeping the same array when nothing changed.
function mapSplitPlans(splits, transform) {
  if (!Array.isArray(splits)) return splits;
  const next = splits.map((split) => {
    if (!split || typeof split !== "object") return split;
    const plan = transform(split.plan);
    return plan === split.plan ? split : { ...split, plan };
  });
  return next.some((split, index) => split !== splits[index]) ? next : splits;
}

/**
 * Get training plan
 */
export function getPlan() {
  if (typeof window === "undefined") return {};
  migratePlanStorage();
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Save training plan
 */
export function savePlan(plan) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
}

export function getSavedSplits() {
  if (typeof window === "undefined") return [];
  migrateSavedSplitStorage();
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVED_SPLITS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCurrentSplit(plan, name = "") {
  if (typeof window === "undefined") return [];
  const trimmedName = String(name || "").trim();
  const savedSplit = {
    id: crypto.randomUUID(),
    name: trimmedName || `Saved Split ${new Date().toLocaleDateString()}`,
    plan,
    createdAt: new Date().toISOString(),
  };
  const updated = [savedSplit, ...getSavedSplits()];
  localStorage.setItem(SAVED_SPLITS_KEY, JSON.stringify(updated));
  return updated;
}

export function deleteSavedSplit(id) {
  const updated = getSavedSplits().filter((split) => split.id !== id);
  if (typeof window !== "undefined") {
    localStorage.setItem(SAVED_SPLITS_KEY, JSON.stringify(updated));
  }
  return updated;
}

export const PLAN_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Whether any day has lifts. A day without lifts in such a plan is a planned rest day.
export function hasTrainingDays(plan) {
  return PLAN_DAYS.some((day) => Array.isArray(plan?.[day]) && plan[day].length > 0);
}

// The first day after `day` (wrapping round the week) with lifts, as { day, name, label }:
// label reads "Push A on Monday", or just "Monday" for an unnamed day. Null when there's none.
export function getNextTrainingDay(plan, day) {
  const start = PLAN_DAYS.indexOf(day);
  for (let offset = 1; offset <= PLAN_DAYS.length; offset += 1) {
    const next = PLAN_DAYS[(start + offset) % PLAN_DAYS.length];
    if (Array.isArray(plan?.[next]) && plan[next].length > 0) {
      const name = String(plan.__meta?.[next]?.name || "").trim();
      return { day: next, name, label: name && name !== next ? `${name} on ${next}` : next };
    }
  }
  return null;
}
