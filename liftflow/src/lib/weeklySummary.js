import { getLiftMuscleGroup } from "./muscleGroups";
import { calculateLiftVolume, getLiftSets, getWorkoutItems } from "./workoutAnalytics";

// Weeks run Monday to Sunday in local time, like the Program.
export function startOfWeek(time) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.getTime();
}

function previousWeek(weekStart) {
  return startOfWeek(weekStart - 1);
}

// This week against last week: workouts, sets, volume (stored lb), sets per muscle group,
// and the streak of consecutive weeks with at least one workout. A streak still counts while
// this week is empty, as long as last week wasn't.
export function buildWeeklySummary(workouts, now = Date.now()) {
  const thisStart = startOfWeek(now);
  const lastStart = previousWeek(thisStart);
  const thisWeek = emptyWeek(thisStart);
  const lastWeek = emptyWeek(lastStart);
  // Last week up to the same day and time, so a Wednesday isn't measured against a full week.
  const lastWeekSoFar = emptyWeek(lastStart);
  const elapsed = now - thisStart;
  const activeWeeks = new Set();

  (Array.isArray(workouts) ? workouts : []).forEach((session) => {
    const lifts = getWorkoutItems(session);
    const time = toTime(session?.date || lifts[0]?.date);
    if (!time || lifts.length === 0 || time > now) return;
    const weekStart = startOfWeek(time);
    activeWeeks.add(weekStart);
    if (weekStart === thisStart) addSession(thisWeek, lifts);
    if (weekStart === lastStart) {
      addSession(lastWeek, lifts);
      if (time - lastStart <= elapsed) addSession(lastWeekSoFar, lifts);
    }
  });

  let streak = 0;
  let cursor = activeWeeks.has(thisStart) ? thisStart : lastStart;
  while (activeWeeks.has(cursor)) {
    streak += 1;
    cursor = previousWeek(cursor);
  }

  const groupIds = new Set([...Object.keys(thisWeek.muscles), ...Object.keys(lastWeek.muscles)]);
  const muscles = [...groupIds]
    .map((id) => {
      const group = getLiftMuscleGroup({ muscleGroup: id });
      return {
        id,
        label: group.label,
        color: group.color,
        sets: thisWeek.muscles[id] || 0,
        lastSets: lastWeek.muscles[id] || 0,
      };
    })
    .sort((a, b) => b.sets - a.sets || b.lastSets - a.lastSets);

  return { thisWeek, lastWeek, lastWeekSoFar, muscles, streak, hasHistory: activeWeeks.size > 0 };
}

function addSession(week, lifts) {
  week.workouts += 1;
  lifts.forEach((lift) => {
    const sets = getLiftSets(lift).length;
    if (!sets) return;
    week.sets += sets;
    week.volume += calculateLiftVolume(lift);
    const group = getLiftMuscleGroup(lift);
    week.muscles[group.id] = (week.muscles[group.id] || 0) + sets;
  });
}

function emptyWeek(start) {
  return { start, workouts: 0, sets: 0, volume: 0, muscles: {} };
}

// Epoch ms from a stored date (timestamp or date string); 0 when missing or invalid.
function toTime(value) {
  if (!value) return 0;
  const number = Number(value);
  if (Number.isFinite(number)) return number;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}
