import { MuscleDot } from "./MuscleBar";
import { colors, radii, tint, type } from "../lib/theme";
import { formatVolume, unitLabel } from "../lib/units";

const MAX_MUSCLES = 6;

// Home's "This week" card. `summary` comes from buildWeeklySummary; `plannedDays` is the
// number of lifting days in the Program.
export default function WeekSummary({ summary, plannedDays, units, className }) {
  if (!summary?.hasHistory) return null;
  // Sets and volume compare with last week at this point; muscle ticks show last week's totals.
  const { thisWeek, lastWeek, lastWeekSoFar: soFar, streak } = summary;
  const muscles = summary.muscles.slice(0, MAX_MUSCLES);
  const scale = Math.max(1, ...muscles.map((muscle) => Math.max(muscle.sets, muscle.lastSets)));
  const setChange = thisWeek.sets - soFar.sets;
  const volumeChange = soFar.volume > 0 ? Math.round(((thisWeek.volume - soFar.volume) / soFar.volume) * 100) : null;

  return (
    <section className={className} style={card} aria-label="This week">
      <div style={header}>
        <h2 style={type.sectionTitle}>This week</h2>
        {streak >= 2 && <span style={streakPill}>{streak}-week streak</span>}
      </div>

      <div style={stats}>
        <Stat
          label="Workouts"
          value={thisWeek.workouts}
          suffix={plannedDays > 0 ? `/ ${plannedDays}` : ""}
          note={`${lastWeek.workouts} last wk`}
        />
        <Stat
          label="Sets"
          value={thisWeek.sets}
          note={describeChange(setChange, soFar.sets, `${setChange > 0 ? "+" : ""}${setChange}`)}
          tone={soFar.sets ? setChange : 0}
        />
        <Stat
          label="Volume"
          value={formatVolume(thisWeek.volume, units, { unit: false })}
          suffix={unitLabel(units)}
          note={describeChange(volumeChange, soFar.volume, `${volumeChange > 0 ? "+" : ""}${volumeChange}%`)}
          tone={volumeChange || 0}
        />
      </div>

      <p style={caption}>
        {thisWeek.workouts === 0 ? "Nothing logged yet this week. " : ""}
        Changes compare with last week at this point.
      </p>

      {muscles.length > 0 && (
        <div style={muscleList}>
          {muscles.map((muscle) => (
            <div
              key={muscle.id}
              style={muscleRow}
              role="img"
              aria-label={`${muscle.label}: ${muscle.sets} sets this week, ${muscle.lastSets} last week`}
            >
              <span style={muscleName}>
                <MuscleDot color={muscle.color} size={7} />
                {muscle.label}
              </span>
              <span style={track}>
                <span style={{ ...fill, width: `${(muscle.sets / scale) * 100}%`, background: muscle.color }} />
                {muscle.lastSets > 0 && <span style={{ ...lastTick, left: `${(muscle.lastSets / scale) * 100}%` }} />}
              </span>
              <span style={muscleCount}>{muscle.sets}</span>
            </div>
          ))}
          <p style={legend}>
            Sets this week
            {muscles.some((muscle) => muscle.lastSets > 0) && (
              <>
                {" · "}
                <span style={legendTick} aria-hidden="true" /> last week
              </>
            )}
          </p>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, suffix, note, tone }) {
  const noteColor = tone > 0 ? colors.success : tone < 0 ? colors.warning : colors.muted;
  return (
    <div style={stat}>
      <span style={type.meta}>{label}</span>
      <strong style={statValue}>
        {value}
        {suffix && <span style={statSuffix}> {suffix}</span>}
      </strong>
      <span style={{ ...statNote, color: noteColor }}>{note}</span>
    </div>
  );
}

function describeChange(change, last, text) {
  if (!last) return "none last wk";
  if (change === 0) return "same as last";
  return `${text} vs last`;
}

const card = {
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 16,
  display: "grid",
  gap: 14,
};
const header = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 };
const streakPill = {
  padding: "3px 10px",
  borderRadius: radii.pill,
  color: colors.brand,
  background: tint(colors.brand, 0.12),
  fontSize: 12,
  fontWeight: 600,
  whiteSpace: "nowrap",
};
const stats = { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 };
const stat = {
  display: "grid",
  gap: 2,
  minWidth: 0,
  padding: "10px 12px",
  borderRadius: radii.lg,
  background: colors.surfaceSoft,
  border: `1px solid ${colors.borderSoft}`,
};
const statValue = {
  ...type.number,
  color: colors.text,
  fontSize: 20,
  fontWeight: 650,
  lineHeight: 1.2,
  whiteSpace: "nowrap",
};
const statSuffix = { color: colors.muted, fontSize: 13, fontWeight: 500 };
const statNote = {
  ...type.number,
  fontSize: 12,
  lineHeight: 1.3,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};
const caption = { ...type.meta, margin: "-6px 0 0", fontSize: 12 };
const muscleList = { display: "grid", gap: 8 };
const muscleRow = { display: "grid", gridTemplateColumns: "96px minmax(0, 1fr) 28px", alignItems: "center", gap: 10 };
const muscleName = {
  ...type.meta,
  display: "flex",
  alignItems: "center",
  gap: 8,
  color: colors.textSoft,
  whiteSpace: "nowrap",
};
const track = { position: "relative", height: 8, borderRadius: radii.pill, background: colors.surfaceRaised };
const fill = { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: radii.pill, minWidth: 0 };
const lastTick = {
  position: "absolute",
  top: -3,
  bottom: -3,
  width: 2,
  marginLeft: -1,
  borderRadius: 1,
  background: colors.textSoft,
  opacity: 0.7,
};
const muscleCount = { ...type.number, color: colors.text, fontSize: 13, fontWeight: 600, textAlign: "right" };
const legend = { ...type.meta, display: "flex", alignItems: "center", gap: 6, margin: "2px 0 0", fontSize: 12 };
const legendTick = {
  display: "inline-block",
  width: 2,
  height: 12,
  marginLeft: 4,
  borderRadius: 1,
  background: colors.textSoft,
  opacity: 0.7,
};
