import { inferMuscleGroup } from "./prRecords";
import { muscleColors, tint } from "./theme";

export const MUSCLE_GROUPS = [
  { id: "chest", label: "Chest", color: muscleColors.chest },
  { id: "back", label: "Back", color: muscleColors.back },
  { id: "legs", label: "Legs", color: muscleColors.legs },
  { id: "shoulders", label: "Shoulders", color: muscleColors.shoulders },
  { id: "arms", label: "Arms", color: muscleColors.arms },
  { id: "core", label: "Core", color: muscleColors.core },
  { id: "neck", label: "Neck", color: muscleColors.neck },
  { id: "conditioning", label: "Conditioning", color: muscleColors.conditioning },
  { id: "other", label: "Other", color: muscleColors.other },
];

export function getMuscleGroup(groupId) {
  return MUSCLE_GROUPS.find((group) => group.id === groupId) || MUSCLE_GROUPS[MUSCLE_GROUPS.length - 1];
}
// A lift's muscle group, falling back to the name for lifts saved without one (older logs).
export function getLiftMuscleGroup(lift) {
  const saved = lift?.muscleGroup;
  if (saved && saved !== "other" && MUSCLE_GROUPS.some((group) => group.id === saved)) return getMuscleGroup(saved);
  return getMuscleGroup(inferMuscleGroup(lift?.baseExercise || lift?.exercise || ""));
}

export { tint };
