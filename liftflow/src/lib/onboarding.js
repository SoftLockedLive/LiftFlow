import { isOldSite } from "../components/MoveNotice";
import { arrivedWithTransfer } from "./backup";
import { getPlan } from "./plan";
import { getProfile } from "./profile";
import { getWorkouts } from "./workoutStorage";

export const ONBOARDING_KEY = "liftflow_onboarding_complete";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Whether Home should open "Set up LiftFlow": only for someone with no plan, workouts or profile.
// Skipped on the old site (people should move instead) and for someone arriving with a move link,
// who is bringing their data; MoveNotice handles both.
export function shouldShowOnboarding() {
  if (typeof window === "undefined" || arrivedWithTransfer || isOldSite()) return false;
  if (localStorage.getItem(ONBOARDING_KEY) === "true") return false;
  const plan = getPlan();
  const workouts = getWorkouts();
  const profile = getProfile();
  const hasPlan = DAYS.some((day) => Array.isArray(plan?.[day]) && plan[day].length > 0);
  const hasWorkouts = Array.isArray(workouts) && workouts.length > 0;
  const hasProfile = Boolean(profile?.bodyweight || profile?.weight || profile?.name);
  return !hasPlan && !hasWorkouts && !hasProfile;
}
