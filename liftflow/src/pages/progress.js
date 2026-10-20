import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { MuscleDot } from "../components/MuscleBar";
import { getBigThree } from "../lib/bigThree";
import { getLiftMuscleGroup } from "../lib/muscleGroups";
import { getProfile } from "../lib/profile";
import { getManualPRs } from "../lib/manualPRs";
import { buildPRRecords } from "../lib/prRecords";
import { buildLiftTimeline, getLiftTrend } from "../lib/strength";
import { formatShortDate } from "../lib/dates";
import { getWorkoutId, getWorkouts, updateLiftInWorkout } from "../lib/workoutStorage";
import { buildProgressData, getBaseExercise, getWorkoutItems } from "../lib/workoutAnalytics";
import { colors, liftColors, radii, tint, type } from "../lib/theme";
import { displayNumber, formatVolume, formatWeight, unitLabel, useUnits } from "../lib/units";

export default function Progress() {
  const [loaded, setLoaded] = useState(false);
  const [workouts, setWorkouts] = useState([]);
  const [manualPrs, setManualPrs] = useState([]);
  const [profile, setProfile] = useState({});
  const units = useUnits();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setWorkouts(getWorkouts());
      setManualPrs(getManualPRs());
      setProfile(getProfile());
      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const strengthData = useMemo(() => buildProgressData(workouts), [workouts]);
  const strengthPrRecords = useMemo(() => buildPRRecords(workouts, manualPrs), [workouts, manualPrs]);
  const strengthBest = useMemo(() => buildExerciseBestFromPRs(strengthPrRecords), [strengthPrRecords]);
  const strengthDisplayData = useMemo(
    () => ({ ...strengthData, exerciseBest: strengthBest, exerciseColors: buildExerciseColors(strengthPrRecords) }),
    [strengthData, strengthBest, strengthPrRecords],
  );
  const goals = useMemo(() => buildGoals(profile, getBigThree(workouts, manualPrs)), [profile, workouts, manualPrs]);
  const strengthTrend = useMemo(() => buildTrend(strengthData.sessions, units), [strengthData.sessions, units]);

  // Saved data loads after mount; render nothing until then so the page never flashes its empty state.
  if (!loaded) return <div style={wrap} />;

  return (
    <div style={wrap}>
      <header style={pageHeader}>
        <h1 style={type.pageTitle}>Progress</h1>
      </header>

      <StrengthSection
        data={strengthDisplayData}
        goals={goals}
        trend={strengthTrend}
        units={units}
        trends={
          <LiftTrends
            workouts={workouts}
            units={units}
            onSetCount={(point, trend) =>
              setWorkouts(
                updateLiftInWorkout(getWorkoutId(workouts[point.sessionIndex], point.sessionIndex), point.liftIndex, {
                  trend,
                }),
              )
            }
          />
        }
      />
    </div>
  );
}

// Goal and lift values are stored lb; `units` is the display unit.
function StrengthSection({ data, goals, trend, units, trends }) {
  const router = useRouter();
  const w = (lb) => formatWeight(lb, units, { unit: false });
  const label = unitLabel(units);
  // The lead card is a strength goal; with none set it asks for one (bodyweight isn't a strength target).
  const leadGoal = goals.find((goal) => goal.target > 0 && goal.label !== "Bodyweight") || null;
  const exerciseBest = Object.entries(data.exerciseBest).slice(0, 6);
  const leadColor = leadGoal ? goalColor(leadGoal) : colors.brand;

  return (
    <>
      <section
        style={{
          ...heroCard,
          background: `linear-gradient(135deg, ${tint(leadColor, 0.12)}, ${tint(leadColor, 0.02)} 60%), ${colors.surface}`,
          border: `1px solid ${tint(leadColor, 0.28)}`,
        }}
      >
        <div style={heroTop}>
          <div style={{ minWidth: 0 }}>
            <p style={type.eyebrow}>{leadGoal ? "Strength goal" : "Strength goals"}</p>
            <h2 style={heroTitle}>{leadGoal ? leadGoal.label : "None set yet"}</h2>
          </div>
          <div style={heroTrend}>
            <span style={type.meta}>Volume trend</span>
            <strong style={{ ...heroTrendValue, color: trend.color }}>{trend.label}</strong>
            <span style={heroMini}>{trend.note}</span>
          </div>
        </div>
        {leadGoal ? (
          <div>
            <p style={heroMeta}>
              {w(leadGoal.current)} / {w(leadGoal.target)} {label} · {goalStatus(leadGoal, units, "left")}
            </p>
            <ProgressBar percent={leadGoal.percent} color={leadColor} />
          </div>
        ) : (
          <button type="button" onClick={() => router.push("/profile#goals")} style={goalButton}>
            Set a bench, squat or deadlift goal
          </button>
        )}
      </section>

      {trends}

      <section style={card}>
        <h2 style={type.sectionTitle}>Strength targets</h2>
        <div style={goalList}>
          {goals.map((goal, index) => (
            <GoalRow key={goal.label} goal={goal} first={index === 0} units={units} />
          ))}
          {goals.length === 0 && (
            <EmptyState copy="Log workouts or add profile goals to build your strength targets." />
          )}
        </div>
      </section>

      <section style={card}>
        <h2 style={type.sectionTitle}>Top lifts</h2>
        <div style={compactList}>
          {exerciseBest.map(([exercise, weight], index) => (
            <div key={exercise} style={{ ...compactRow, ...(index === 0 ? { borderTop: 0 } : {}) }}>
              <span style={compactName}>
                <MuscleDot color={data.exerciseColors[exercise] || colors.muted} />
                {exercise}
              </span>
              <strong style={compactValue}>
                {w(weight)}
                <span style={unit}> {label}</span>
              </strong>
            </div>
          ))}
          {exerciseBest.length === 0 && <EmptyState copy="Log workouts to build this list." />}
        </div>
      </section>
    </>
  );
}

// Lifts with weighted history, most-logged first (the Big 3 lead when present).
const LIFT_TREND_LIMIT = 8;
const CHART_SESSIONS = 16;
const BIG_THREE = ["Bench Press", "Squat", "Deadlift"];

// `onSetCount(point, "skip" | "count")` saves whether a session counts toward the trend and coach.
function LiftTrends({ workouts, units, onSetCount }) {
  const lifts = useMemo(() => buildTrendLifts(workouts), [workouts]);
  const [chosen, setChosen] = useState("");
  const [pointIndex, setPointIndex] = useState(null);
  const selected = lifts.find((lift) => lift.exercise === chosen) || lifts[0];

  if (!selected) {
    return (
      <section style={card}>
        <h2 style={type.sectionTitle}>Lift trends</h2>
        <EmptyState copy="Log a weighted lift and its estimated 1RM trend shows up here." />
      </section>
    );
  }

  const label = unitLabel(units);
  const points = selected.timeline.filter((point) => point.e1rm > 0).slice(-CHART_SESSIONS);
  // Off sessions stay on the chart but don't move the numbers.
  const counted = points.filter((point) => !point.skipped);
  const trend = getLiftTrend(selected.timeline);
  const status = TREND_STATUS[trend.status];
  const latest = counted[counted.length - 1] || points[points.length - 1];
  const first = counted[0];
  const change = latest && first ? displayNumber(latest.e1rm - first.e1rm, units, 0) : 0;
  const active = points[pointIndex ?? points.length - 1] || latest;
  const color = selected.color;

  function choose(exercise) {
    setChosen(exercise);
    setPointIndex(null);
  }

  return (
    <section style={card}>
      <h2 style={type.sectionTitle}>Lift trends</h2>

      <div style={liftChips} role="group" aria-label="Lift">
        {lifts.map((lift) => {
          const on = lift.exercise === selected.exercise;
          return (
            <button
              key={lift.exercise}
              type="button"
              aria-pressed={on}
              onClick={() => choose(lift.exercise)}
              style={{
                ...liftChip,
                ...(on
                  ? { color: colors.text, borderColor: tint(lift.color, 0.5), background: tint(lift.color, 0.12) }
                  : {}),
              }}
            >
              <MuscleDot color={lift.color} size={7} />
              {lift.exercise}
            </button>
          );
        })}
      </div>

      {latest ? (
        <>
          <div style={trendSummary}>
            <div style={{ minWidth: 0 }}>
              <strong style={{ ...trendBig, color }}>
                {displayNumber(latest.e1rm, units, 0)}
                <span style={unit}> {label}</span>
              </strong>
              <span style={trendSub}>
                Estimated 1-rep max
                {latest.bestSet
                  ? ` · from ${displayNumber(latest.bestSet.weight, units)} ${label} × ${latest.bestSet.reps}`
                  : ""}
              </span>
              <span style={trendSub}>
                {counted.length > 1
                  ? `${change > 0 ? "+" : ""}${change} ${label} over ${counted.length} sessions`
                  : "First session logged"}
              </span>
            </div>
            <span style={{ ...statusPill, color: status.color, background: tint(status.color, 0.14) }}>
              {trend.status === "stalled" ? `Stalled ${trend.stall.sessions} sessions` : status.label}
            </span>
          </div>

          <TrendChart
            points={points}
            color={color}
            units={units}
            activeIndex={pointIndex ?? points.length - 1}
            onSelect={setPointIndex}
          />

          {active && (
            <div style={pointDetail}>
              <p style={pointLine}>
                <span>{formatShortDate(active.date)}</span>
                <span>
                  {displayNumber(active.bestSet.weight, units)} {label} × {active.bestSet.reps}
                </span>
                <span>
                  est. 1RM {displayNumber(active.e1rm, units, 0)} {label}
                </span>
                {active.deload && <span style={{ color: colors.warning }}>lighter session</span>}
              </p>
              {active.skipped && (
                <p style={pointNote}>
                  {active.skipReason === "manual"
                    ? "Not counted: you marked this session."
                    : `Not counted: done after ${active.sameMuscleSetsBefore} other ${selected.muscle} sets, more than usual.`}
                </p>
              )}
              <button
                type="button"
                className="ghost"
                onClick={() => onSetCount(active, active.skipped ? "count" : "skip")}
                style={pointToggle}
              >
                {active.skipped ? "Count this session" : "Don't count this session"}
              </button>
            </div>
          )}

          {trend.status === "stalled" && (
            <p style={stallNote}>
              No new best since {formatShortDate(trend.stall.best.date) || "a few sessions ago"}. The coach will suggest
              one lighter session the next time it would hold or drop the weight.
            </p>
          )}
        </>
      ) : (
        <EmptyState copy={`Log ${selected.exercise} with 12 reps or fewer to estimate a 1RM.`} />
      )}
    </section>
  );
}

const TREND_STATUS = {
  "new-best": { label: "New best", color: colors.success },
  stalled: { label: "Stalled", color: colors.warning },
  steady: { label: "Holding", color: colors.muted },
  building: { label: "Building", color: colors.muted },
};

// The line and fill stretch to the box (non-scaling strokes); dots and labels are HTML so
// they stay round and readable at any width.
function TrendChart({ points, color, units, activeIndex, onSelect }) {
  const values = points.map((point) => displayNumber(point.e1rm, units, 1));
  const max = Math.max(...values);
  const min = Math.min(...values);
  // At least ~16% of the lift's weight tall, so an ordinary off day doesn't look like a cliff.
  const pad = Math.max((max - min) * 0.2, max * 0.08, 1);
  const hi = max + pad;
  const lo = Math.max(0, min - pad);
  const x = (index) => (points.length === 1 ? 50 : (index / (points.length - 1)) * 100);
  const y = (value) => (1 - (value - lo) / (hi - lo)) * 100;
  // The line joins counted sessions; off sessions sit beside it as hollow dots.
  const linePoints = values.map((value, index) => ({ value, index })).filter(({ index }) => !points[index].skipped);
  const line = linePoints.map(({ value, index }, i) => `${i ? "L" : "M"}${x(index)},${y(value)}`).join(" ");
  const area = linePoints.length
    ? `${line} L${x(linePoints[linePoints.length - 1].index)},100 L${x(linePoints[0].index)},100 Z`
    : "";
  const label = unitLabel(units);

  return (
    <div>
      <div
        style={chartBox}
        role="img"
        aria-label={`Estimated 1RM from ${Math.round(values[0])} to ${Math.round(values[values.length - 1])} ${label} over ${points.length} sessions`}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={chartSvg} aria-hidden="true">
          {[0, 50, 100].map((gridY) => (
            <line
              key={gridY}
              x1="0"
              x2="100"
              y1={gridY}
              y2={gridY}
              stroke={colors.borderSoft}
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {linePoints.length > 1 && (
            <>
              <path d={area} fill={tint(color, 0.1)} />
              <path
                d={line}
                fill="none"
                stroke={color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
        </svg>
        <span style={{ ...axisLabel, top: 0 }}>{Math.round(hi)}</span>
        <span style={{ ...axisLabel, bottom: 0 }}>{Math.round(lo)}</span>
        {points.map((point, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={`${point.date}-${index}`}
              type="button"
              onClick={() => onSelect(index)}
              aria-label={`${formatShortDate(point.date)}: est. 1RM ${Math.round(values[index])} ${label}${point.skipped ? ", not counted" : ""}`}
              aria-pressed={active}
              style={{ ...dotHit, left: `${x(index)}%`, top: `${y(values[index])}%` }}
            >
              <span
                style={{
                  ...dot,
                  ...(active ? dotActive : {}),
                  background: point.deload || point.skipped ? colors.surface : color,
                  borderColor: point.skipped
                    ? colors.mutedStrong
                    : point.deload
                      ? colors.warning
                      : active
                        ? colors.text
                        : color,
                }}
              />
            </button>
          );
        })}
      </div>
      <div style={chartDates}>
        <span>{formatShortDate(points[0].date)}</span>
        {points.length > 1 && <span>{formatShortDate(points[points.length - 1].date)}</span>}
      </div>
    </div>
  );
}

function buildTrendLifts(workouts) {
  const counts = new Map();
  const samples = new Map();
  (Array.isArray(workouts) ? workouts : []).forEach((session) => {
    getWorkoutItems(session).forEach((lift) => {
      const exercise = getBaseExercise(lift);
      if (!exercise || !lift.sets?.some?.((set) => Number(set?.weight) > 0 && Number(set?.reps) > 0)) return;
      counts.set(exercise, (counts.get(exercise) || 0) + 1);
      if (!samples.has(exercise)) samples.set(exercise, lift);
    });
  });

  return [...counts.entries()]
    .sort((a, b) => {
      const bigA = BIG_THREE.indexOf(a[0]);
      const bigB = BIG_THREE.indexOf(b[0]);
      if (bigA !== -1 || bigB !== -1) return (bigA === -1 ? 9 : bigA) - (bigB === -1 ? 9 : bigB);
      return b[1] - a[1];
    })
    .slice(0, LIFT_TREND_LIMIT)
    .map(([exercise]) => ({
      exercise,
      color: getLiftMuscleGroup(samples.get(exercise)).color,
      muscle: getLiftMuscleGroup(samples.get(exercise)).label.toLowerCase(),
      timeline: buildLiftTimeline(workouts, exercise),
    }));
}

function GoalRow({ goal, first, units }) {
  const w = (lb) => formatWeight(lb, units, { unit: false });
  const hasTarget = goal.target > 0;
  const hit = hasTarget && goal.percent >= 100;

  return (
    <article style={{ ...goalRow, ...(first ? { borderTop: 0, paddingTop: 0 } : {}) }}>
      <div style={goalTop}>
        <div style={{ minWidth: 0 }}>
          <h3 style={goalTitle}>{goal.label}</h3>
          <p style={goalMeta}>
            {hasTarget
              ? `${goal.noCurrent ? "--" : w(goal.current)} / ${w(goal.target)} ${unitLabel(units)}`
              : formatWeight(goal.current, units)}
          </p>
        </div>
        {hasTarget ? (
          <strong style={{ ...goalPercent, color: hit ? colors.accent : colors.text }}>{goal.percent}%</strong>
        ) : (
          <Link href="/profile#goals" style={goalLink}>
            Set goal
          </Link>
        )}
      </div>
      {hasTarget && (
        <>
          <ProgressBar percent={goal.percent} color={goalColor(goal)} />
          <p style={goalCopy}>{goalStatus(goal, units, "to go")}</p>
        </>
      )}
    </article>
  );
}

function goalStatus(goal, units, suffix) {
  if (goal.noCurrent) return "Add your bodyweight in Profile";
  return goal.remaining > 0 ? `${formatWeight(goal.remaining, units)} ${suffix}` : "Goal hit";
}

function goalColor(goal) {
  return liftColors[String(goal?.label || "").toLowerCase()] || colors.brand;
}

function ProgressBar({ percent, color }) {
  const hit = percent >= 100;
  return (
    <div
      style={barTrack}
      role="progressbar"
      aria-valuenow={Math.min(100, percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div style={{ ...barFill, width: `${Math.min(100, percent)}%`, background: hit ? colors.accent : color }} />
    </div>
  );
}

function EmptyState({ copy }) {
  return <div style={emptyState}>{copy}</div>;
}

function buildGoals(profile, bigThree) {
  const lift = (label) => bigThree.lifts.find((item) => item.label === label)?.value || 0;
  const goals = [
    { label: "Bench", current: lift("Bench"), target: Number(profile.goalBench || 0) },
    { label: "Squat", current: lift("Squat"), target: Number(profile.goalSquat || 0) },
    { label: "Deadlift", current: lift("Deadlift"), target: Number(profile.goalDeadlift || 0) },
    {
      label: "Bodyweight",
      current: Number(profile.weight || profile.bodyweight || 0),
      target: Number(profile.goalWeight || 0),
      start: Number(profile.startWeight || 0),
    },
  ];

  return goals.filter((goal) => goal.target > 0 || goal.current > 0).map(withProgress);
}

function withProgress(goal) {
  const { current, target, start } = goal;
  if (!(target > 0)) return { ...goal, percent: 0, remaining: 0 };
  // A bodyweight goal can't be measured without a current bodyweight (0 would read as a finished cut).
  if (goal.label === "Bodyweight" && !(current > 0)) return { ...goal, percent: 0, remaining: 0, noCurrent: true };

  // A bodyweight goal below the current (or starting) weight is a cut: progress means going down.
  const losing = goal.label === "Bodyweight" && (target < current || start > target);
  if (!losing) {
    return {
      ...goal,
      percent: Math.min(999, Math.round((current / target) * 100)),
      remaining: Math.max(0, target - current),
    };
  }

  const percent =
    current <= target
      ? 100
      : start > current
        ? Math.round(((start - current) / (start - target)) * 100)
        : Math.round((target / current) * 100);
  return { ...goal, percent, remaining: Math.max(0, current - target) };
}

function buildExerciseBestFromPRs(prs) {
  return (prs || []).reduce((best, pr) => {
    const weight = Number(pr.weight || 0);
    if (pr.exercise && weight > 0) best[pr.exercise] = weight;
    return best;
  }, {});
}

function buildExerciseColors(prs) {
  return (prs || []).reduce((map, pr) => {
    if (pr.exercise) map[pr.exercise] = getLiftMuscleGroup(pr).color;
    return map;
  }, {});
}

// Total volume of the last 3 workouts against the 3 before. `note` says what's compared.
function buildTrend(sessions, units) {
  if (sessions.length < 2) return { label: "Building baseline", color: colors.muted, note: "Shows after 2 workouts" };

  const recent = sessions.slice(-3).reduce((sum, session) => sum + session.volume, 0);
  const previous = sessions.slice(-6, -3).reduce((sum, session) => sum + session.volume, 0);
  // Comparing 3 sessions against 1 or 2 would report a fake jump.
  if (sessions.length < 6 || !previous) {
    return {
      label: "Baseline set",
      color: colors.text,
      note: `${formatVolume(recent, units)} in your last ${Math.min(3, sessions.length)}. Compares from 6 workouts.`,
    };
  }

  const change = Math.round(((recent - previous) / previous) * 100);
  const note = "Last 3 vs previous 3 workouts";
  if (change > 5) return { label: `Up ${change}%`, color: colors.success, note };
  if (change < -5) return { label: `Down ${Math.abs(change)}%`, color: colors.warning, note };
  return { label: "Steady", color: colors.muted, note };
}

// minmax(0, 1fr): a wide child (the lift chip row) scrolls instead of widening the page.
const wrap = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 };
const pageHeader = { display: "grid", gap: 6, padding: "8px 0 4px" };
const card = {
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 16,
};

const heroCard = { ...card, display: "grid", gap: 12 };
const heroTop = { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 };
const heroTitle = { ...type.pageTitle, fontSize: 24, marginTop: 2 };
const heroMeta = { ...type.meta, ...type.number, margin: 0 };
const heroTrend = { flex: "0 1 auto", minWidth: 0, display: "grid", gap: 2, justifyItems: "end", textAlign: "right" };
const heroTrendValue = { ...type.number, fontSize: 22, fontWeight: 650, lineHeight: 1.2 };
const heroMini = { maxWidth: 150, color: colors.mutedStrong, fontSize: 12, lineHeight: 1.35 };
const goalList = { display: "grid", marginTop: 12 };
const goalRow = { paddingTop: 12, paddingBottom: 12, borderTop: `1px solid ${colors.borderSoft}` };
const goalTop = { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 };
const goalTitle = { margin: 0, color: colors.text, fontSize: 15, fontWeight: 550, lineHeight: 1.3 };
const goalMeta = { ...type.meta, ...type.number, margin: "2px 0 0" };
const goalPercent = { ...type.number, fontSize: 17, fontWeight: 650 };
const barTrack = {
  height: 6,
  borderRadius: radii.pill,
  background: colors.surfaceRaised,
  overflow: "hidden",
  marginTop: 8,
};

const barFill = { height: "100%", borderRadius: radii.pill };
const goalCopy = { ...type.meta, ...type.number, margin: "6px 0 0", fontSize: 12 };
const compactList = { display: "grid", marginTop: 8 };
const compactRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  padding: "10px 0",
  borderTop: `1px solid ${colors.borderSoft}`,
};

const compactName = {
  ...type.body,
  display: "flex",
  alignItems: "center",
  gap: 10,
  color: colors.text,
  minWidth: 0,
  overflowWrap: "anywhere",
};
const compactValue = { ...type.number, color: colors.textSoft, fontSize: 14, fontWeight: 500, whiteSpace: "nowrap" };
const unit = { color: colors.muted, fontWeight: 400 };
const emptyState = {
  ...type.meta,
  marginTop: 4,
  padding: "16px 12px",
  borderRadius: radii.lg,
  background: colors.surfaceSoft,
  border: `1px solid ${colors.borderSoft}`,
  textAlign: "center",
};

const liftChips = { display: "flex", gap: 6, overflowX: "auto", margin: "12px -16px 0", padding: "0 16px 2px" };
const liftChip = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  flex: "0 0 auto",
  padding: "6px 10px",
  borderRadius: radii.pill,
  background: "transparent",
  color: colors.muted,
  fontSize: 13,
  fontWeight: 550,
  whiteSpace: "nowrap",
};
const trendSummary = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  marginTop: 14,
};
const trendBig = { ...type.number, display: "block", fontSize: 26, fontWeight: 650, lineHeight: 1.15 };
const trendSub = { ...type.meta, ...type.number, display: "block", marginTop: 2 };
const statusPill = {
  flex: "0 0 auto",
  padding: "3px 10px",
  borderRadius: radii.pill,
  fontSize: 12,
  fontWeight: 600,
  whiteSpace: "nowrap",
};
const chartBox = { position: "relative", height: 150, margin: "14px 4px 0 28px" };
const chartSvg = { position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" };
const axisLabel = {
  position: "absolute",
  left: -28,
  width: 24,
  textAlign: "right",
  transform: "translateY(-50%)",
  color: colors.mutedStrong,
  fontSize: 11,
  lineHeight: 1,
  ...type.number,
};
const dotHit = {
  position: "absolute",
  width: 26,
  height: 26,
  padding: 0,
  margin: 0,
  border: 0,
  borderRadius: radii.pill,
  background: "transparent",
  transform: "translate(-50%, -50%)",
  display: "grid",
  placeItems: "center",
};
const dot = {
  width: 9,
  height: 9,
  borderRadius: radii.pill,
  borderWidth: 2,
  borderStyle: "solid",
  boxSizing: "border-box",
};
const dotActive = { width: 13, height: 13 };
const chartDates = {
  display: "flex",
  justifyContent: "space-between",
  margin: "8px 4px 0 28px",
  color: colors.mutedStrong,
  fontSize: 11,
};
const pointLine = {
  margin: 0,
  display: "flex",
  flexWrap: "wrap",
  gap: "4px 12px",
};
const pointNote = { margin: 0, color: colors.textSoft, fontSize: 12.5 };
const pointToggle = { justifySelf: "start", padding: "4px 8px", fontSize: 12.5, color: colors.brand };
const goalButton = { justifySelf: "start", fontSize: 13.5 };
const goalLink = { color: colors.brand, fontSize: 13, fontWeight: 550, whiteSpace: "nowrap" };
const pointDetail = {
  ...type.meta,
  ...type.number,
  display: "grid",
  gap: 6,
  margin: "12px 0 0",
  padding: "8px 10px",
  borderRadius: radii.md,
  background: colors.surfaceSoft,
};
const stallNote = { ...type.meta, margin: "10px 0 0" };
