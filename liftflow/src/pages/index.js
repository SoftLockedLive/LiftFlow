import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { ColorModeChoices } from "../components/ColorMode";
import ConfirmDialog from "../components/ConfirmDialog";
import MuscleBar, { MuscleDot } from "../components/MuscleBar";
import WeekSummary from "../components/WeekSummary";
import WorkoutRecap, { getWorkoutRecap } from "../components/WorkoutRecap";
import { getBigThree } from "../lib/bigThree";
import { SUPPORT_EMAIL } from "../lib/feedback";
import { applyColorMode, getColorMode, resolveColorMode, saveColorMode } from "../lib/colorMode";
import { getManualPRs } from "../lib/manualPRs";
import { ONBOARDING_KEY, shouldShowOnboarding } from "../lib/onboarding";
import { getNextTrainingDay, getPlan, hasTrainingDays, savePlan } from "../lib/plan";
import { getProfile, saveProfile } from "../lib/profile";
import { buildPlanFromTemplate, PROGRAM_TEMPLATES } from "../lib/programTemplates";
import { buildPRMap, formatPR } from "../lib/prRecords";
import { getTodayName } from "../lib/today";
import { buildWeeklySummary } from "../lib/weeklySummary";
import { discardWorkoutDraft, getResumeDraft } from "../lib/workoutDrafts";
import { getWorkouts } from "../lib/workoutStorage";
import {
  calculateLiftVolume,
  calculateSessionSummary,
  getBaseExercise,
  getLiftSets,
  getWorkoutItems,
} from "../lib/workoutAnalytics";
import { getLiftMuscleGroup } from "../lib/muscleGroups";
import { colors, dayColors, liftColors, radii, tint, type } from "../lib/theme";
import { formatVolume, formatWeight, fromInputValue, unitLabel, useUnits } from "../lib/units";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function Home() {
  const router = useRouter();
  const [workouts, setWorkouts] = useState([]);
  const [manualPrs, setManualPrs] = useState([]);
  const [profile, setProfile] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [plan, setPlan] = useState({});
  const [today, setToday] = useState("Monday");
  const [dateLabel, setDateLabel] = useState("");
  const [openRecent, setOpenRecent] = useState("");
  const [flowIndex, setFlowIndex] = useState(0);
  const [touchStart, setTouchStart] = useState(null);
  const [flowMotion, setFlowMotion] = useState("");
  const [resumeDraft, setResumeDraft] = useState(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [recap, setRecap] = useState(null);
  // Today's finished session, if there is one: the Today card then shows it as done.
  const [todaySession, setTodaySession] = useState(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingDraft, setOnboardingDraft] = useState(createOnboardingDraft());
  // New users pick a theme here instead of in a second welcome dialog (see components/ColorMode.js).
  const [askColorMode, setAskColorMode] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setWorkouts(getWorkouts());
      setManualPrs(getManualPRs());
      setProfile(getProfile());
      const savedPlan = getPlan();
      setPlan(savedPlan);
      const currentDay = getTodayName();
      setToday(currentDay);
      setDateLabel(
        new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" }).format(new Date()),
      );
      setFlowIndex(Math.max(0, DAYS.indexOf(currentDay)));
      setResumeDraft(getResumeDraft(savedPlan));
      setRecap(getWorkoutRecap());
      setTodaySession(findTodaySession(getWorkouts(), currentDay));
      if (shouldShowOnboarding()) {
        setOnboardingOpen(true);
        setAskColorMode(getColorMode() === null);
        // Start on what the device prefers, which is also what's on screen.
        setOnboardingDraft((draft) => ({ ...draft, colorMode: resolveColorMode(null) }));
      }
      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // The theme shown when setup closes is the one the user keeps, however they close it.
  function keepColorMode() {
    if (!askColorMode) return;
    saveColorMode(onboardingDraft.colorMode);
    setAskColorMode(false);
  }

  const week = useMemo(
    () =>
      DAYS.map((day) => {
        const lifts = Array.isArray(plan[day]) ? plan[day] : [];
        const name = plan.__meta?.[day]?.name?.trim() || "";
        const recovery = plan.__meta?.[day]?.recovery || null;
        return {
          day,
          lifts,
          name,
          recovery,
          accent: dayColors[day] || colors.brand,
          isToday: day === today,
        };
      }),
    [plan, today],
  );

  const flowItem = week[flowIndex] || week.find((day) => day.isToday) || week[0];
  const flowHasPlan = flowItem?.lifts?.length > 0 || flowItem?.recovery;
  const flowAccent = getFlowAccent(flowItem);
  const flowDone = Boolean(flowItem?.isToday && todaySession);
  const nextTraining = !flowHasPlan && hasTrainingDays(plan) ? getNextTrainingDay(plan, flowItem?.day) : null;
  const recentSessions = useMemo(() => buildRecentSessions(workouts).slice(0, 5), [workouts]);
  const prs = useMemo(() => buildPRMap(workouts, manualPrs), [workouts, manualPrs]);
  const bigThree = useMemo(() => getBigThree(workouts, manualPrs), [workouts, manualPrs]);
  const weekSummary = useMemo(() => buildWeeklySummary(workouts), [workouts]);
  const plannedDays = week.filter((day) => day.lifts.length > 0 && !day.recovery).length;
  const units = useUnits();
  const firstName = String(profile.name || "")
    .trim()
    .split(/\s+/)[0];

  function moveFlow(direction) {
    setFlowMotion(direction > 0 ? "next" : "prev");
    setFlowIndex((current) => (current + direction + DAYS.length) % DAYS.length);
  }

  function showFlowDay(day) {
    const index = DAYS.indexOf(day);
    if (index === -1) return;
    setFlowMotion(index > flowIndex ? "next" : "prev");
    setFlowIndex(index);
  }

  function finishSwipe(end) {
    if (touchStart === null) return;
    const distanceX = end.x - touchStart.x;
    const distanceY = Math.abs(end.y - touchStart.y);
    setTouchStart(null);
    if (Math.abs(distanceX) < 76 || Math.abs(distanceX) < distanceY * 1.45) return;
    moveFlow(distanceX < 0 ? 1 : -1);
  }

  // Saved data loads after mount; render nothing until then so the page never flashes its empty state.
  if (!loaded) return <div style={homeWrap} />;

  return (
    <div className="home-grid" style={homeWrap}>
      <header style={pageHeader}>
        <p style={{ ...type.eyebrow, color: colors.brand }}>{dateLabel || " "}</p>
        <h1 style={type.pageTitle}>{firstName ? `Hey, ${firstName}` : "Ready to train?"}</h1>
      </header>

      {recap && <WorkoutRecap recap={recap} units={units} onChange={setRecap} />}

      {resumeDraft && (
        <section style={resumeCard}>
          <div style={{ minWidth: 0 }}>
            <p style={{ ...type.eyebrow, color: colors.brand }}>In progress</p>
            <h2 style={resumeTitle}>{resumeDraft.day}</h2>
            <p style={resumeCopy}>{describeDraft(resumeDraft)}</p>
          </div>
          <div style={resumeActions}>
            <button type="button" className="ghost" onClick={() => setConfirmDiscard(true)} style={resumeButton}>
              Discard
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => router.push(`/workout?day=${encodeURIComponent(resumeDraft.day)}`)}
              style={resumeButton}
            >
              Resume
            </button>
          </div>
          {/* Inside the card: it only renders while there's a draft to name. */}
          <ConfirmDialog
            open={confirmDiscard}
            title={`Discard ${resumeDraft.day}'s workout?`}
            message={`Everything you've logged for ${resumeDraft.day} will be deleted.`}
            confirmLabel="Discard"
            danger
            onCancel={() => setConfirmDiscard(false)}
            onConfirm={() => {
              discardWorkoutDraft(resumeDraft.day);
              setResumeDraft(getResumeDraft(plan));
              setConfirmDiscard(false);
            }}
          />
        </section>
      )}

      <section
        className={`home-main${flowMotion ? ` home-flow-${flowMotion}` : ""}`}
        style={{
          ...focusCard,
          border: `1px solid ${tint(flowAccent, 0.3)}`,
          background: `linear-gradient(135deg, ${tint(flowAccent, 0.13)}, ${tint(flowAccent, 0.02)} 60%), ${colors.surface}`,
        }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          setTouchStart(touch ? { x: touch.clientX, y: touch.clientY } : null);
        }}
        onTouchEnd={(event) => {
          const touch = event.changedTouches[0];
          finishSwipe(touch ? { x: touch.clientX, y: touch.clientY } : touchStart);
        }}
        onAnimationEnd={() => setFlowMotion("")}
      >
        <div style={flowTop}>
          <div style={{ minWidth: 0 }}>
            <p style={{ ...type.eyebrow, color: flowDone ? colors.success : flowAccent }}>
              {getFlowLabel(flowItem?.day, today)}
              {flowDone ? " · Done ✓" : ""}
            </p>
            <h2 style={focusTitle}>{getDayTitle(flowItem)}</h2>
            <p style={focusCopy}>
              {flowDone
                ? `${todaySession.sets} set${todaySession.sets === 1 ? "" : "s"} · ${formatVolume(todaySession.volume, units)} logged`
                : flowItem?.recovery
                  ? `${flowItem.recovery.activity} · ${flowItem.recovery.duration} · ${flowItem.recovery.intensity || "Easy"}`
                  : flowItem?.lifts?.length > 0
                    ? `${flowItem.day} · ${flowItem.lifts.length} exercise${flowItem.lifts.length === 1 ? "" : "s"}`
                    : `${flowItem?.day || "Today"} is open`}
            </p>
          </div>
          <div style={flowNav}>
            <button type="button" onClick={() => moveFlow(-1)} style={iconButton} aria-label="Previous day">
              <Chevron direction="left" />
            </button>
            <button type="button" onClick={() => moveFlow(1)} style={iconButton} aria-label="Next day">
              <Chevron direction="right" />
            </button>
          </div>
        </div>

        {flowItem?.recovery ? (
          <div style={flowRecovery}>
            <strong style={{ color: colors.text, fontWeight: 600 }}>{flowItem.recovery.activity}</strong>
            {flowItem.recovery.notes && <span>{flowItem.recovery.notes}</span>}
          </div>
        ) : flowItem?.lifts?.length > 0 ? (
          <FlowLiftList
            key={flowItem.day}
            lifts={flowItem.lifts}
            prs={prs}
            units={units}
            logged={flowDone ? todaySession.best : null}
          />
        ) : (
          <div style={flowRecovery}>
            <span>
              {nextTraining
                ? `Rest day. Next up: ${nextTraining.label}.`
                : "Nothing scheduled. Rest up, or add lifts to this day in your program."}
            </span>
          </div>
        )}

        {flowDone ? (
          <button
            type="button"
            onClick={() => router.push(`/workout?day=${encodeURIComponent(flowItem.day)}`)}
            style={flowCta}
          >
            Log more
          </button>
        ) : flowHasPlan ? (
          <button
            type="button"
            className="primary"
            onClick={() => router.push(`/workout?day=${encodeURIComponent(flowItem.day)}`)}
            style={flowCta}
          >
            {flowItem?.isToday ? "Start workout" : `Open ${flowItem.day}`}
          </button>
        ) : nextTraining ? (
          <button type="button" onClick={() => showFlowDay(nextTraining.day)} style={flowCta}>
            See {nextTraining.day}
          </button>
        ) : (
          <button type="button" onClick={() => router.push("/plan")} style={flowCta}>
            Build program
          </button>
        )}
      </section>

      <WeekSummary className="home-side" summary={weekSummary} plannedDays={plannedDays} units={units} />

      <section className="home-side" style={card} aria-label="Big 3">
        <div style={bigThreeHeader}>
          <h2 style={type.sectionTitle}>Big 3</h2>
          <span style={bigThreeTotal}>
            {bigThree.total > 0 ? formatWeight(bigThree.total, units, { grouping: true }) : "--"}
            <span style={bigThreeTotalLabel}>total</span>
          </span>
        </div>
        <div style={bigThreeGrid}>
          {bigThree.lifts.map((lift) => (
            <div
              key={lift.label}
              style={{
                ...bigThreeCell,
                borderColor: `${lift.value ? BIG_THREE_COLORS[lift.label] : colors.borderSoft} ${colors.borderSoft} ${colors.borderSoft}`,
              }}
            >
              <span style={type.meta}>{lift.label}</span>
              <strong
                style={{ ...bigThreeValue, color: lift.value ? BIG_THREE_COLORS[lift.label] : colors.mutedStrong }}
              >
                {lift.value ? formatWeight(lift.value, units, { unit: false }) : "--"}
                {lift.value ? <span style={bigThreeUnit}> {unitLabel(units)}</span> : null}
              </strong>
              <span style={bigThreeHint}>
                {lift.value && lift.reps ? `× ${lift.reps}` : lift.value ? "tracked" : "not logged"}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section style={{ display: "grid", gap: 10 }}>
        <div style={sectionHeader}>
          <h2 style={type.sectionTitle}>Recent workouts</h2>
          {recentSessions.length > 0 && (
            <button type="button" className="ghost" onClick={() => router.push("/history")} style={linkButton}>
              View all
            </button>
          )}
        </div>
        {recentSessions.length === 0 ? (
          <div style={{ ...card, ...emptyState }}>
            <span>No workouts logged yet. Your sessions show up here.</span>
          </div>
        ) : (
          <div style={recentList}>
            {recentSessions.map((session, sessionIndex) => {
              const expanded = openRecent === session.id;

              return (
                <article key={session.id} style={{ ...recentItem, ...(sessionIndex === 0 ? { borderTop: 0 } : {}) }}>
                  <button
                    type="button"
                    onClick={() => setOpenRecent(expanded ? "" : session.id)}
                    style={recentSummary}
                    aria-expanded={expanded}
                  >
                    <div style={{ minWidth: 0 }}>
                      <h3 style={recentName}>{session.name}</h3>
                      <p style={recentDate}>
                        {session.date} · {session.sets} {session.sets === 1 ? "set" : "sets"}
                      </p>
                      <MuscleBar lifts={session.lifts} style={recentBar} />
                    </div>
                    <span style={recentLoad}>{formatVolume(session.volume, units)}</span>
                  </button>

                  {expanded && (
                    <div style={recentDetails}>
                      {session.lifts.map((lift, index) => (
                        <div key={`${session.id}-${lift.exercise}-${index}`} style={recentLift}>
                          <div style={{ minWidth: 0 }}>
                            <strong style={recentLiftName}>{getBaseExercise(lift)}</strong>
                            <p style={recentDate}>
                              {lift.variation ? `${lift.variation} · ` : ""}
                              {getLiftSets(lift)
                                .map((set) => formatRecentSet(set, units))
                                .join(", ") || "No sets logged"}
                            </p>
                          </div>
                          <span style={recentLiftVolume}>{formatVolume(calculateLiftVolume(lift), units)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {onboardingOpen && (
        <div
          style={modalOverlay}
          onClick={() => {
            keepColorMode();
            setOnboardingOpen(false);
          }}
        >
          <section
            style={modalPanel}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="onboarding-title"
          >
            <div style={modalHeader}>
              <div>
                <p style={type.eyebrow}>Welcome</p>
                <h2 id="onboarding-title" style={modalTitle}>
                  Set up LiftFlow
                </h2>
              </div>
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  keepColorMode();
                  skipOnboarding(setOnboardingOpen);
                }}
                style={closeBtn}
                aria-label="Skip setup"
              >
                ✕
              </button>
            </div>
            <div style={modalBody}>
              {askColorMode && (
                <div style={field}>
                  <span style={fieldLabel}>Appearance</span>
                  <ColorModeChoices
                    value={onboardingDraft.colorMode}
                    onChange={(colorMode) => {
                      setOnboardingDraft({ ...onboardingDraft, colorMode });
                      applyColorMode(colorMode);
                    }}
                  />
                </div>
              )}
              <label style={field}>
                <span style={fieldLabel}>Your name</span>
                <input
                  placeholder="First name"
                  autoComplete="given-name"
                  value={onboardingDraft.name}
                  onChange={(event) => setOnboardingDraft({ ...onboardingDraft, name: event.target.value })}
                />
              </label>
              <div style={setupRow}>
                <div style={field}>
                  <span style={fieldLabel}>Weigh in</span>
                  <div style={unitToggle} role="group" aria-label="Units">
                    {[
                      ["lbs", "lb"],
                      ["kg", "kg"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={onboardingDraft.units === value}
                        onClick={() => setOnboardingDraft({ ...onboardingDraft, units: value })}
                        style={{ ...unitOption, ...(onboardingDraft.units === value ? unitOptionOn : {}) }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <label style={field}>
                  <span style={fieldLabel}>Bodyweight (optional)</span>
                  <input
                    placeholder={onboardingDraft.units === "kg" ? "e.g. 80" : "e.g. 180"}
                    inputMode="decimal"
                    value={onboardingDraft.bodyweight}
                    onChange={(event) => setOnboardingDraft({ ...onboardingDraft, bodyweight: event.target.value })}
                  />
                </label>
              </div>
              <label style={field}>
                <span style={fieldLabel}>Starter program</span>
                <select
                  value={onboardingDraft.templateId}
                  onChange={(event) => setOnboardingDraft({ ...onboardingDraft, templateId: event.target.value })}
                >
                  <option value="">None, I&apos;ll build my own</option>
                  {PROGRAM_TEMPLATES.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name} · {countTrainingDays(template)} days/wk
                    </option>
                  ))}
                </select>
                {PROGRAM_TEMPLATES.find((template) => template.id === onboardingDraft.templateId)?.summary && (
                  <span style={fieldHint}>
                    {PROGRAM_TEMPLATES.find((template) => template.id === onboardingDraft.templateId).summary} You can
                    change any of it in Program.
                  </span>
                )}
              </label>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  keepColorMode();
                  completeOnboarding(onboardingDraft, setPlan, setOnboardingOpen);
                  setProfile(getProfile());
                }}
                style={fullButton}
              >
                Finish setup
              </button>
              <p style={supportNote}>
                Found a bug or have a question? Email{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} style={supportLink}>
                  {SUPPORT_EMAIL}
                </a>
                . It&apos;s also in Settings.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

// The day's lifts. Past FLOW_LIST_CAP they scroll inside the card so a long day doesn't push the
// rest of Home down; the bottom fades while there's more, since scrollbars are hidden app-wide.
// `logged` (exercise -> best set) marks what today's finished session covered.
const FLOW_LIST_CAP = 4;

function FlowLiftList({ lifts, prs, units, logged }) {
  const [moreBelow, setMoreBelow] = useState(false);
  const capped = lifts.length > FLOW_LIST_CAP;

  function measure(node) {
    if (node && capped) setMoreBelow(node.scrollHeight - node.scrollTop - node.clientHeight > 4);
  }

  return (
    <ol
      ref={measure}
      onScroll={(event) => measure(event.currentTarget)}
      className={capped ? "home-flow-list-capped" : undefined}
      style={{ ...flowList, ...(capped && moreBelow ? flowListFade : {}) }}
    >
      {lifts.map((lift, index) => {
        const group = getLiftMuscleGroup(lift);
        const best = logged?.[getBaseExercise(lift)];
        return (
          <li key={lift.id || lift.exercise} style={{ ...flowLiftRow, ...(index === 0 ? { borderTop: 0 } : {}) }}>
            <div style={flowLiftMain}>
              <MuscleDot color={group.color} />
              <div style={{ minWidth: 0 }}>
                <strong style={flowLiftName}>{lift.exercise}</strong>
                <p style={flowLiftMeta}>
                  {group.label} · {lift.sets || "--"} × {lift.reps || "--"}
                </p>
              </div>
            </div>
            {logged ? (
              <span style={best ? flowLiftDone : flowLiftPr}>
                {best ? `✓ ${formatRecentSet(best, units)}` : "Skipped"}
              </span>
            ) : (
              <span style={flowLiftPr}>{getLiftPR(lift, prs, units)}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Chevron({ direction }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

function createOnboardingDraft() {
  return {
    name: "",
    units: "lbs",
    bodyweight: "",
    templateId: "upper-lower-4",
    colorMode: "dark",
  };
}

// Days with lifts. Rest and recovery days don't count toward "days/wk".
function countTrainingDays(template) {
  return Object.values(template.days || {}).filter((config) => config?.lifts?.length > 0).length;
}

function completeOnboarding(draft, setPlan, setOnboardingOpen) {
  const profile = getProfile();
  // Profile weights are stored in lb.
  const bodyweight = fromInputValue(draft.bodyweight, draft.units);
  saveProfile({
    ...profile,
    name: draft.name.trim() || profile.name,
    units: draft.units,
    bodyweight: bodyweight || profile.bodyweight,
    weight: bodyweight || profile.weight,
  });
  if (draft.templateId) {
    const nextPlan = buildPlanFromTemplate(draft.templateId);
    savePlan(nextPlan);
    setPlan(nextPlan);
  }
  localStorage.setItem(ONBOARDING_KEY, "true");
  window.dispatchEvent(new Event("liftflow-profile-updated"));
  setOnboardingOpen(false);
}

function skipOnboarding(setOnboardingOpen) {
  localStorage.setItem(ONBOARDING_KEY, "true");
  setOnboardingOpen(false);
}

// The latest session finished today for `day`, with its sets, volume and best set per lift.
function findTodaySession(workouts, day) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const session = [...(Array.isArray(workouts) ? workouts : [])]
    .reverse()
    .find((item) => item?.day === day && Number(item?.date) >= start.getTime());
  if (!session) return null;
  const lifts = getWorkoutItems(session);
  const best = {};
  lifts.forEach((lift) => {
    getLiftSets(lift).forEach((set) => {
      const key = getBaseExercise(lift);
      const current = best[key];
      if (!current || Number(set.weight || 0) > Number(current.weight || 0)) best[key] = set;
    });
    // A swapped lift still covers the planned one.
    if (lift.plannedExercise && best[getBaseExercise(lift)]) {
      best[getBaseExercise({ exercise: lift.plannedExercise })] = best[getBaseExercise(lift)];
    }
  });
  return { ...calculateSessionSummary(lifts), best };
}

function describeDraft({ sets, addedLifts }) {
  return [
    sets > 0 && `${sets} set${sets === 1 ? "" : "s"} logged`,
    addedLifts > 0 && `${addedLifts} lift${addedLifts === 1 ? "" : "s"} added`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function getDayTitle(day) {
  if (!day) return "Today";
  if (day.name) return day.name;
  if (day.recovery) return "Recovery";
  if (day.lifts.length === 0) return "Rest day";
  if (day.lifts.length === 1) return day.lifts[0].exercise;
  return `${day.lifts.length} Exercises`;
}

function getFlowLabel(day, today) {
  if (!day) return "Today";
  const dayIndex = DAYS.indexOf(day);
  const todayIndex = DAYS.indexOf(today);
  if (dayIndex === todayIndex) return "Today";
  if (dayIndex === (todayIndex + 1) % DAYS.length) return "Tomorrow";
  if (dayIndex === (todayIndex + DAYS.length - 1) % DAYS.length) return "Yesterday";
  return day;
}

const BIG_THREE_COLORS = { Bench: liftColors.bench, Squat: liftColors.squat, Deadlift: liftColors.deadlift };

// A training day takes the color of the muscle group with the most planned sets.
function getFlowAccent(day) {
  if (day?.recovery) return dayColors.recovery;
  const totals = {};
  (day?.lifts || []).forEach((lift) => {
    const group = getLiftMuscleGroup(lift);
    totals[group.color] = (totals[group.color] || 0) + (Number.parseInt(lift.sets, 10) || 1);
  });
  const [top] = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  return top ? top[0] : colors.brand;
}

function getLiftPR(lift, prs, units) {
  const base = getBaseExercise(lift);
  const record = prs[base] || prs[lift?.exercise];
  return record ? formatPR(record, units) : "";
}

function buildRecentSessions(workouts) {
  return workouts
    .map((session, index) => {
      const lifts = getWorkoutItems(session);
      const summary = calculateSessionSummary(lifts);
      const date = session?.date || lifts[0]?.date || null;

      return {
        id: session?.id || `${date || "session"}-${index}`,
        name: session?.focus || session?.day || lifts[0]?.exercise || "Workout",
        date: formatDate(date),
        lifts,
        sets: summary.sets,
        volume: summary.volume,
      };
    })
    .filter((session) => session.lifts.length > 0)
    .reverse();
}

// "185 × 5"; timed sets show their time ("25 × 45s", or "45s" with no weight).
function formatRecentSet(set, units) {
  const weight = Number(set?.weight) > 0 ? formatWeight(set.weight, units, { unit: false }) : "";
  const rawDuration = String(set?.duration || "").trim();
  if (rawDuration) {
    const duration = /^\d+(\.\d+)?$/.test(rawDuration) ? `${rawDuration}s` : rawDuration;
    return weight ? `${weight} × ${duration}` : duration;
  }
  return `${weight || "--"} × ${set?.reps || "--"}`;
}

function formatDate(date) {
  if (!date) return "Logged";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Logged";
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

const homeWrap = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: 16,
};

const pageHeader = {
  display: "grid",
  gap: 6,
  padding: "8px 0 4px",
};

const card = {
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 16,
};

const resumeCard = {
  ...card,
  border: `1px solid ${tint(colors.brand, 0.35)}`,
  background: tint(colors.brand, 0.06),
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
};

const resumeTitle = {
  ...type.sectionTitle,
  marginTop: 4,
};

const resumeCopy = {
  ...type.meta,
  margin: "2px 0 0",
};

const resumeActions = {
  display: "flex",
  gap: 6,
  flex: "0 0 auto",
};

const resumeButton = {
  flex: "0 0 auto",
};

const focusCard = {
  ...card,
  display: "grid",
  gap: 12,
  touchAction: "pan-y",
};

const flowTop = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: 12,
};

const focusTitle = {
  ...type.pageTitle,
  fontSize: 22,
  margin: "4px 0 2px",
  overflowWrap: "anywhere",
};

const focusCopy = {
  ...type.meta,
  margin: 0,
};

const flowNav = {
  display: "flex",
  gap: 6,
  flex: "0 0 auto",
};

const iconButton = {
  width: 34,
  height: 34,
  padding: 0,
  display: "grid",
  placeItems: "center",
  color: colors.muted,
  background: "transparent",
};

const flowList = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "grid",
  overscrollBehavior: "contain",
  borderTop: `1px solid ${colors.borderSoft}`,
  borderBottom: `1px solid ${colors.borderSoft}`,
};

const flowLiftDone = {
  ...type.number,
  flex: "0 0 auto",
  color: colors.success,
  fontSize: 12.5,
  fontWeight: 600,
  whiteSpace: "nowrap",
};

const flowListFade = {
  maskImage: "linear-gradient(to bottom, #000 calc(100% - 36px), transparent)",
  WebkitMaskImage: "linear-gradient(to bottom, #000 calc(100% - 36px), transparent)",
};

const flowLiftRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  padding: "8px 0",
  borderTop: `1px solid ${colors.borderSoft}`,
};

const flowLiftName = {
  display: "block",
  color: colors.text,
  fontSize: 15,
  fontWeight: 550,
  lineHeight: 1.3,
};

const flowLiftMeta = {
  ...type.meta,
  ...type.number,
  margin: "2px 0 0",
};

const flowLiftPr = {
  ...type.number,
  flex: "0 0 auto",
  color: colors.muted,
  fontSize: 12,
  fontWeight: 500,
  whiteSpace: "nowrap",
};

const flowRecovery = {
  ...type.body,
  display: "grid",
  gap: 4,
  padding: "12px 0",
  borderTop: `1px solid ${colors.borderSoft}`,
  borderBottom: `1px solid ${colors.borderSoft}`,
  color: colors.muted,
};

const flowCta = {
  width: "100%",
  padding: "10px 16px",
  fontSize: 15,
};

const bigThreeHeader = {
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 14,
};

const bigThreeTotal = {
  ...type.number,
  color: colors.text,
  fontSize: 17,
  fontWeight: 650,
};

const bigThreeTotalLabel = {
  marginLeft: 6,
  color: colors.muted,
  fontSize: 13,
  fontWeight: 400,
};

const bigThreeGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 8,
};

const bigThreeCell = {
  display: "grid",
  gap: 2,
  padding: "10px 12px",
  borderRadius: radii.lg,
  background: colors.surfaceSoft,
  borderStyle: "solid",
  borderWidth: "3px 1px 1px",
  minWidth: 0,
};

const bigThreeValue = {
  ...type.number,
  fontSize: 22,
  fontWeight: 650,
  lineHeight: 1.2,
  whiteSpace: "nowrap",
};

const bigThreeUnit = {
  color: colors.muted,
  fontSize: 13,
  fontWeight: 500,
};

const bigThreeHint = {
  ...type.number,
  color: colors.mutedStrong,
  fontSize: 12,
};

const sectionHeader = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
};

const linkButton = {
  padding: "6px 8px",
  fontSize: 13,
  color: colors.brand,
};

const emptyState = {
  display: "grid",
  justifyItems: "center",
  gap: 12,
  padding: "28px 16px",
  color: colors.muted,
  textAlign: "center",
};

const recentList = {
  ...card,
  padding: 0,
  overflow: "hidden",
};

const recentItem = {
  borderTop: `1px solid ${colors.borderSoft}`,
};

const recentSummary = {
  width: "100%",
  border: 0,
  borderRadius: 0,
  background: "transparent",
  padding: "13px 16px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
  textAlign: "left",
  fontWeight: 400,
};

const recentName = {
  margin: 0,
  color: colors.text,
  fontSize: 15,
  fontWeight: 550,
};

const recentDate = {
  ...type.meta,
  ...type.number,
  margin: "2px 0 0",
};

const recentLoad = {
  ...type.number,
  color: colors.textSoft,
  fontSize: 14,
  fontWeight: 500,
  whiteSpace: "nowrap",
};

const recentDetails = {
  display: "grid",
  padding: "0 16px 8px",
  background: colors.surfaceSoft,
  borderTop: `1px solid ${colors.borderSoft}`,
};

const recentLift = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  padding: "10px 0",
  borderBottom: `1px solid ${colors.borderSoft}`,
};

const recentLiftName = {
  color: colors.textSoft,
  fontSize: 14,
  fontWeight: 550,
};

const recentLiftVolume = {
  ...type.number,
  color: colors.muted,
  fontSize: 13,
  whiteSpace: "nowrap",
};

const modalOverlay = {
  position: "fixed",
  inset: 0,
  zIndex: 230,
  background: colors.overlay,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const modalPanel = {
  width: "min(440px, 100%)",
  maxHeight: "88vh",
  overflow: "auto",
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  boxShadow: `0 24px 60px ${colors.shadow}`,
};

const modalHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  padding: "18px 18px 0",
};

const modalTitle = {
  ...type.pageTitle,
  fontSize: 22,
  marginTop: 4,
};

const closeBtn = {
  width: 34,
  height: 34,
  padding: 0,
};

const modalBody = {
  display: "grid",
  gap: 14,
  padding: 18,
};

const field = {
  display: "grid",
  gap: 6,
};

const setupRow = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  gap: 10,
  alignItems: "end",
};

const unitToggle = {
  display: "flex",
  gap: 4,
  padding: 3,
  borderRadius: radii.md,
  border: `1px solid ${colors.border}`,
  background: colors.surfaceSoft,
};

const unitOption = {
  minWidth: 44,
  minHeight: 36,
  padding: "6px 10px",
  border: 0,
  borderRadius: radii.sm,
  background: "transparent",
  color: colors.muted,
};

const unitOptionOn = {
  background: tint(colors.brand, 0.14),
  color: colors.brand,
  fontWeight: 650,
};

const fieldHint = {
  ...type.meta,
  fontSize: 12.5,
};

const fieldLabel = {
  color: colors.textSoft,
  fontSize: 13,
  fontWeight: 500,
};

const fullButton = {
  width: "100%",
  padding: "12px 16px",
  marginTop: 4,
};

const supportNote = {
  ...type.meta,
  fontSize: 12.5,
  margin: 0,
  textAlign: "center",
};

const supportLink = {
  color: colors.brand,
  fontWeight: 550,
  overflowWrap: "anywhere",
};

const flowLiftMain = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  minWidth: 0,
};

const recentBar = {
  marginTop: 8,
  maxWidth: 160,
};
