import { getLiftMuscleGroup } from "../lib/muscleGroups";
import { radii } from "../lib/theme";
import { getLiftSets } from "../lib/workoutAnalytics";

// A thin bar split by each muscle group's share of the logged sets ("what you trained").
export default function MuscleBar({ lifts, height = 4, style }) {
  const segments = buildSegments(lifts);
  if (segments.length === 0) return null;
  const label = segments.map((segment) => `${segment.label} ${segment.sets}`).join(", ");

  return (
    <div style={{ ...bar, height, ...style }} role="img" aria-label={`Sets by muscle group: ${label}`}>
      {segments.map((segment) => (
        <span
          key={segment.id}
          title={`${segment.label}: ${segment.sets} set${segment.sets === 1 ? "" : "s"}`}
          style={{ flex: segment.sets, background: segment.color, borderRadius: radii.pill }}
        />
      ))}
    </div>
  );
}

export function MuscleDot({ color, size = 8 }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: radii.pill,
        background: color,
        flex: "0 0 auto",
      }}
    />
  );
}

function buildSegments(lifts) {
  const groups = new Map();
  (Array.isArray(lifts) ? lifts : []).forEach((lift) => {
    const sets =
      getLiftSets(lift).length || (lift?.sets && !Array.isArray(lift.sets) ? Number.parseInt(lift.sets, 10) || 0 : 0);
    if (!sets) return;
    const group = getLiftMuscleGroup(lift);
    const current = groups.get(group.id) || { id: group.id, label: group.label, color: group.color, sets: 0 };
    current.sets += sets;
    groups.set(group.id, current);
  });
  return [...groups.values()].sort((a, b) => b.sets - a.sets);
}

const bar = {
  display: "flex",
  gap: 2,
  width: "100%",
  overflow: "hidden",
  borderRadius: radii.pill,
};
