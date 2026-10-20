import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import ConfirmDialog from "../components/ConfirmDialog";
import PlateCalculator from "../components/PlateCalculator";
import { upsertCustomExercise } from "../lib/customExercises";
import { MuscleDot } from "../components/MuscleBar";
import { getLiftMuscleGroup, getMuscleGroup } from "../lib/muscleGroups";
import { getManualPRs } from "../lib/manualPRs";
import { getNextTrainingDay, getPlan, hasTrainingDays } from "../lib/plan";
import { buildPRMap, detectPRs, formatPR } from "../lib/prRecords";
import { isTemplateCue } from "../lib/programTemplates";
import { buildTodaysWorkout } from "../lib/trainingEngine";
import { getTodayName } from "../lib/today";
import { getWorkouts, saveWorkout } from "../lib/workoutStorage";
import { calculateSessionSummary, normalizeExerciseName } from "../lib/workoutAnalytics";
import { buildCoachRecommendation, buildLiveSetRecommendation } from "../lib/coach";
import { useRestAlert } from "../lib/restAlert";
import { annotateLiftOrder } from "../lib/liftOrder";
import { detectRepPRs } from "../lib/strength";
import { getLoadProfile } from "../lib/loadProfiles";
import { colors, dayColors, radii, tint, type } from "../lib/theme";
import { fromDisplay, toInputValue, unitLabel, useUnits } from "../lib/units";
import { formatShortDate } from "../lib/dates";
import { getWorkoutDrafts, isLoggedSet, saveWorkoutDrafts } from "../lib/workoutDrafts";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const LAST_DAY_KEY = "liftflow_last_workout_day";
const RECAP_KEY = "liftflow_last_workout_recap";

export default function Workout() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [plan, setPlan] = useState({});
  const [selectedDay, setSelectedDay] = useState("Monday");
  const [session, setSession] = useState({});
  const [drafts, setDrafts] = useState({});
  const [workouts, setWorkouts] = useState([]);
  const [manualPrs, setManualPrs] = useState([]);
  const [restEndsAt, setRestEndsAt] = useState(0);
  const [restNow, setRestNow] = useState(0);
  const [restPreset, setRestPreset] = useState(90);
  const [finishMessage, setFinishMessage] = useState("");
  const [finishCheck, setFinishCheck] = useState(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addDraft, setAddDraft] = useState(createEmptyAddDraft());
  const [addSearch, setAddSearch] = useState("");
  const [plateFor, setPlateFor] = useState(null);
  // The floating rest countdown only shows once the rest card has scrolled out of view.
  const timerRef = useRef(null);
  const [timerInView, setTimerInView] = useState(true);
  const restAlert = useRestAlert();
  const units = useUnits();

  // Remaining rest is derived from an end timestamp, so throttled or paused
  // intervals (backgrounded mobile tabs) can't make the timer run slow.
  useEffect(() => {
    if (!restEndsAt) return undefined;

    function tick() {
      const now = Date.now();
      setRestNow(now);
      if (now >= restEndsAt) setRestEndsAt(0);
    }

    const timer = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [restEndsAt]);

  useEffect(() => {
    const node = timerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => setTimerInView(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, [loaded, selectedDay]);

  function startRest() {
    const now = Date.now();
    setRestNow(now);
    setRestEndsAt(now + restPreset * 1000);
    restAlert.schedule(restPreset);
  }

  // The timer bar's Plates button starts from the first barbell lift's coach weight.
  function openPlates() {
    const barbell = program.find((lift) => getLoadProfile(lift).type === "barbell");
    const coach = barbell?.coachRecommendation;
    setPlateFor({
      exercise: barbell?.exercise || "Barbell",
      weight: coach?.workingWeight || 0,
      bar: coach && coach.units === units ? coach.minimumLoad : 0,
    });
  }

  function resetRest() {
    setRestEndsAt(0);
    restAlert.cancel();
  }

  useEffect(() => {
    if (!router.isReady) return undefined;

    const timer = window.setTimeout(() => {
      const savedPlan = getPlan();
      const requestedDay = getRequestedDay(router.query.day);
      const savedDay = getLastWorkoutDay();
      const initialDay = requestedDay || (DAYS.includes(savedDay) ? savedDay : getTodayName());
      const savedDrafts = getWorkoutDrafts();

      setPlan(savedPlan);
      setSelectedDay(initialDay);
      setDrafts(savedDrafts);
      setSession(getSafeSession(savedDrafts[initialDay]));
      setWorkouts(getWorkouts());
      setManualPrs(getManualPRs());
      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [router.isReady, router.query.day]);

  function chooseDay(day) {
    setSelectedDay(day);
    setFinishMessage("");
    saveLastWorkoutDay(day);
    setSession(getSafeSession(drafts[day]));

    if (router.query.day) {
      router.replace("/workout", undefined, { shallow: true, scroll: false });
    }
  }

  function updateSet(exerciseId, setIndex, field, value) {
    setFinishMessage("");
    // Taken here, not in the updater: React may run updaters more than once.
    const now = Date.now();
    setSession((prev) => {
      const copy = { ...getSafeSession(prev) };

      // Planned rows show before they hold anything, so typing in row 3 can come first.
      const list = padSets(copy[exerciseId], setIndex);
      const previous = list[setIndex] || {};
      // Drafts keep weight in lb like saved workouts. The typed text is kept too, tagged
      // with its unit, so the input shows exactly what was typed ("102." mid-entry) and
      // a draft stays unambiguous if the unit changes before the workout is finished.
      list[setIndex] = stampLogged(
        field === "weight"
          ? { ...previous, weight: fromDisplay(value, units), weightInput: value, weightUnits: units }
          : field === "duration"
            ? { ...previous, duration: value }
            : // Reps are never negative (a "-5" would subtract from volume).
              { ...previous, [field]: Math.max(0, Number(value) || 0) },
        now,
      );
      copy[exerciseId] = list;

      const updatedDrafts = {
        ...drafts,
        [selectedDay]: copy,
      };

      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);

      return copy;
    });
  }

  function addSet(exerciseId) {
    setSession((prev) => {
      const current = getSafeSession(prev);
      const nextSets = [...(Array.isArray(current[exerciseId]) ? current[exerciseId] : []), {}];
      const copy = { ...current, [exerciseId]: nextSets };
      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });
  }

  // The row's ✓: fills whatever is empty from the suggestion (the previous set, or the coach for
  // the first), logs the set and starts rest. Without reps to fill in, it moves to the reps box.
  function completeSet(lift, setIndex, suggestion) {
    const now = Date.now();
    const isTime = lift.targetType === "time";
    if (!isSetDone(fillSet(getSafeSession(session)[lift.id]?.[setIndex], suggestion, isTime), isTime)) {
      document.getElementById(setInputId(lift.id, setIndex, isTime ? "time" : "reps"))?.focus();
      return;
    }
    setSession((prev) => {
      const copy = { ...getSafeSession(prev) };
      const list = padSets(copy[lift.id], setIndex);
      list[setIndex] = stampLogged(fillSet(list[setIndex], suggestion, isTime), now);
      copy[lift.id] = list;
      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });
    setFinishMessage("");
    startRest();
  }

  function addRestTime(seconds) {
    const remaining = Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000)) + seconds;
    setRestNow(Date.now());
    setRestEndsAt(Date.now() + remaining * 1000);
    restAlert.cancel();
    restAlert.schedule(remaining);
  }

  function toggleWarmup(movementId) {
    setSession((prev) => {
      const current = getSafeSession(prev);
      const warmupState = { ...(isPlainObject(current.__warmup) ? current.__warmup : {}) };
      warmupState[movementId] = !warmupState[movementId];
      const copy = { ...current, __warmup: warmupState };
      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });
  }

  function toggleRampSet(exerciseId, setIndex) {
    setSession((prev) => {
      const current = getSafeSession(prev);
      const rampState = { ...(isPlainObject(current.__ramp) ? current.__ramp : {}) };
      const liftRamp = { ...(isPlainObject(rampState[exerciseId]) ? rampState[exerciseId] : {}) };
      liftRamp[setIndex] = !liftRamp[setIndex];
      rampState[exerciseId] = liftRamp;

      const copy = { ...current, __ramp: rampState };
      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });
  }

  function toggleCoachDetails(exerciseId) {
    setSession((prev) => {
      const current = getSafeSession(prev);
      const coachState = { ...(isPlainObject(current.__coach) ? current.__coach : {}) };
      coachState[exerciseId] = !coachState[exerciseId];

      const copy = { ...current, __coach: coachState };
      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });
  }

  function updateVariation(exerciseId, patch) {
    setSession((prev) => {
      const currentSession = getSafeSession(prev);
      const variations = { ...(isPlainObject(currentSession.__variations) ? currentSession.__variations : {}) };
      const currentDraft = normalizeVariationDraft(variations[exerciseId]);
      const next = { ...currentDraft, ...patch };

      if (!next.open && !next.value && !next.custom) {
        delete variations[exerciseId];
      } else {
        variations[exerciseId] = next;
      }

      const copy = { ...currentSession, __variations: variations };
      // Ramp checkmarks belong to the old exercise's ramp; a swap gets a fresh one.
      if (
        getSelectedVariation(next) !== getSelectedVariation(currentDraft) &&
        isPlainObject(copy.__ramp) &&
        copy.__ramp[exerciseId]
      ) {
        const ramp = { ...copy.__ramp };
        delete ramp[exerciseId];
        copy.__ramp = ramp;
      }
      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });
  }

  // Finishing ends the session, so ask first: an accidental tap mid-workout shouldn't end it.
  function requestFinish() {
    const currentSession = getSafeSession(session);
    const progress = program.map((lift) => ({
      name: getPerformedExercise(lift, currentSession.__variations?.[lift.id]),
      logged: getLoggedSets(currentSession[lift.id]).length,
      planned: Number.parseInt(lift.sets, 10) || 0,
    }));
    const started = progress.filter((lift) => lift.logged > 0);
    if (started.length === 0) {
      setFinishMessage("Log at least one set before finishing. Your workout is still saved as a draft.");
      return;
    }
    setFinishCheck({
      sets: started.reduce((sum, lift) => sum + lift.logged, 0),
      started: started.length,
      total: progress.length,
      skipped: progress.filter((lift) => lift.logged === 0).map((lift) => lift.name),
      short: progress.filter((lift) => lift.logged > 0 && lift.logged < lift.planned).map((lift) => lift.name),
    });
  }

  function finishWorkout() {
    setFinishCheck(null);
    const previousWorkouts = getWorkouts();
    const currentSession = getSafeSession(session);
    const completedWorkout = program
      .map((lift) => {
        const performedExercise = getPerformedExercise(lift, currentSession.__variations?.[lift.id]);
        const swapped = performedExercise !== lift.exercise;
        const loadProfile = getLoadProfile(swapped ? { exercise: performedExercise } : lift);

        return {
          exercise: performedExercise,
          baseExercise: normalizeExerciseName(performedExercise),
          loadType: loadProfile.type,
          minimumLoad: loadProfile.minimumLoad,
          // History and Home still display `variation`; the coach ignores the "Planned:" marker.
          variation: swapped ? `Planned: ${lift.exercise}` : "",
          plannedExercise: swapped ? lift.exercise : "",
          muscleGroup: lift.muscleGroup || "other",
          plannedSets: lift.sets || "",
          plannedReps: lift.reps || "",
          targetType: lift.targetType || "reps",
          plannedDuration: lift.duration || "",
          addedDuringWorkout: Boolean(lift.addedDuringWorkout),
          sets: getLoggedSets(currentSession[lift.id]),
          date: Date.now(),
          note: lift.note || lift.stretches || "",
          stretches: lift.stretches || "",
        };
      })
      .filter((lift) => lift.sets.length > 0);
    // Which lifts came after extra work for the same muscle (from when their sets were logged),
    // so a weaker result there doesn't count against them in trends or the coach.
    const orderedWorkout = annotateLiftOrder(completedWorkout, previousWorkouts);

    if (completedWorkout.length === 0) {
      setFinishMessage("Log at least one set before finishing. Your workout is still saved as a draft.");
      return;
    }

    const workoutSummary = calculateSessionSummary(completedWorkout);
    const prs = detectPRs(previousWorkouts, completedWorkout, getManualPRs());
    const repPrs = detectRepPRs(previousWorkouts, completedWorkout, prs);

    saveWorkout(orderedWorkout, {
      day: selectedDay,
      focus: plan.__meta?.[selectedDay]?.name || selectedDay,
      summary: workoutSummary,
      prs,
    });

    const updatedDrafts = { ...drafts };
    delete updatedDrafts[selectedDay];
    setDrafts(updatedDrafts);
    saveWorkoutDrafts(updatedDrafts);

    saveWorkoutRecap({
      focus: plan.__meta?.[selectedDay]?.name || selectedDay,
      day: selectedDay,
      addedLifts: completedWorkout.filter((lift) => lift.addedDuringWorkout).length,
      lifts: completedWorkout.length,
      ...workoutSummary,
      prs,
      repPrs,
    });
    setPlan(getPlan());
    setWorkouts(getWorkouts());
    setManualPrs(getManualPRs());
    setSession({});
    // Home shows the recap and today's workout as done.
    router.push("/");
  }

  function discardWorkout() {
    setConfirmDiscard(false);
    const updatedDrafts = { ...drafts };
    delete updatedDrafts[selectedDay];
    setDrafts(updatedDrafts);
    saveWorkoutDrafts(updatedDrafts);
    setSession({});
    setFinishMessage("");
    resetRest();
  }

  function openAddExercise() {
    setAddDraft(createEmptyAddDraft());
    setAddSearch("");
    setAddOpen(true);
  }

  function addExerciseToWorkout(lift, saveCustom = false) {
    const prepared = prepareWorkoutLift(lift);
    if (!prepared.exercise || !prepared.sets || !prepared.reps) return;

    setSession((prev) => {
      const current = getSafeSession(prev);
      const extraLifts = Array.isArray(current.__extraLifts) ? current.__extraLifts : [];
      const copy = { ...current, __extraLifts: [...extraLifts, prepared] };
      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });

    if (saveCustom) {
      upsertCustomExercise(prepared);
    }

    setAddOpen(false);
    setAddDraft(createEmptyAddDraft());
  }

  function removeWorkoutExercise(lift) {
    if (!lift.addedDuringWorkout) return;

    setSession((prev) => {
      const current = getSafeSession(prev);
      const extraLifts = (Array.isArray(current.__extraLifts) ? current.__extraLifts : []).filter(
        (item) => item.id !== lift.id,
      );
      const copy = { ...current, __extraLifts: extraLifts };
      delete copy[lift.id];

      if (isPlainObject(copy.__variations)) {
        const variations = { ...copy.__variations };
        delete variations[lift.id];
        copy.__variations = variations;
      }
      if (isPlainObject(copy.__coach)) {
        const coach = { ...copy.__coach };
        delete coach[lift.id];
        copy.__coach = coach;
      }
      if (isPlainObject(copy.__ramp)) {
        const ramp = { ...copy.__ramp };
        delete ramp[lift.id];
        copy.__ramp = ramp;
      }

      const updatedDrafts = { ...drafts, [selectedDay]: copy };
      setDrafts(updatedDrafts);
      saveWorkoutDrafts(updatedDrafts);
      return copy;
    });
  }

  function addCustomDraftToWorkout() {
    const targetValue = addDraft.targetType === "time" ? addDraft.duration : addDraft.reps;
    addExerciseToWorkout({ ...addDraft, reps: targetValue }, true);
  }

  const safeSession = getSafeSession(session);
  const prMap = buildPRMap(workouts, manualPrs);
  const baseProgram = buildTodaysWorkout(selectedDay, plan, workouts, manualPrs, units);
  const extraProgram = buildExtraWorkoutProgram(safeSession.__extraLifts, workouts, prMap, units);
  const program = [...baseProgram, ...extraProgram];
  const restSeconds = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - restNow) / 1000)) : 0;
  const focusName = plan.__meta?.[selectedDay]?.name || selectedDay;
  const recovery = plan.__meta?.[selectedDay]?.recovery;
  const warmup = Array.isArray(plan.__meta?.[selectedDay]?.warmup)
    ? plan.__meta[selectedDay].warmup.filter(Boolean)
    : [];
  const emphasis = plan.__meta?.[selectedDay]?.emphasis || "";
  const splitExerciseOptions = getSplitExerciseOptions(plan, selectedDay, addSearch);

  // Saved data loads after mount; render nothing until then so the page never flashes its empty state.
  if (!loaded) return <div style={wrap} />;

  return (
    <div style={wrap}>
      <header style={header}>
        <div style={{ minWidth: 0 }}>
          <p style={{ ...type.eyebrow, color: colors.brand }}>
            {selectedDay} · {program.length} lift{program.length === 1 ? "" : "s"}
          </p>
          <h1 style={title}>{focusName}</h1>
        </div>
        {!recovery && (
          <button type="button" onClick={openAddExercise} style={addWorkoutBtn}>
            + Add exercise
          </button>
        )}
      </header>

      <div style={dayRow}>
        {DAYS.map((day) => {
          const selected = selectedDay === day;
          const dayAccent = getDayAccent(day, plan);
          return (
            <button
              key={day}
              type="button"
              onClick={() => chooseDay(day)}
              aria-pressed={selected}
              style={{
                ...dayBtn,
                ...(selected
                  ? { background: tint(dayAccent, 0.14), color: dayAccent, borderColor: tint(dayAccent, 0.4) }
                  : {}),
              }}
            >
              {day.slice(0, 3)}
            </button>
          );
        })}
      </div>

      {recovery ? (
        <section style={card}>
          <p style={{ ...type.eyebrow, color: colors.success }}>Recovery day</p>
          <h2 style={recoveryTitle}>{focusName}</h2>
          <p style={recoveryMeta}>
            {recovery.activity} · {recovery.duration} · {recovery.intensity}
          </p>
          {recovery.notes && <p style={recoveryNotes}>{recovery.notes}</p>}
        </section>
      ) : program.length === 0 ? (
        hasTrainingDays(plan) ? (
          // A day without lifts in a program that has other days is a planned rest day.
          <section style={{ ...card, ...empty }}>
            <strong style={restDayTitle}>Rest day</strong>
            <span>
              Nothing planned for {selectedDay}
              {getNextTrainingDay(plan, selectedDay) ? `. Next up: ${getNextTrainingDay(plan, selectedDay).label}` : ""}
              .
            </span>
            <div style={emptyActions}>
              <button type="button" onClick={openAddExercise}>
                Train anyway
              </button>
            </div>
          </section>
        ) : (
          <section style={{ ...card, ...empty }}>
            <span>No workout planned for {selectedDay}.</span>
            <div style={emptyActions}>
              <button type="button" className="primary" onClick={() => router.push("/plan")}>
                Build program
              </button>
              <button type="button" onClick={openAddExercise}>
                Add one lift
              </button>
            </div>
          </section>
        )
      ) : (
        <section style={list}>
          {emphasis && (
            <section style={card}>
              <p style={{ ...type.eyebrow, color: colors.success }}>Recovery emphasis</p>
              <h2 style={emphasisTitle}>{focusName}</h2>
              <p style={emphasisText}>{emphasis}</p>
            </section>
          )}

          {warmup.length > 0 && (
            <section style={card}>
              <div style={warmupHeader}>
                <h2 style={type.sectionTitle}>Warmup</h2>
                <span style={warmupCount}>{warmup.length} moves</span>
              </div>
              <div style={warmupList}>
                {warmup.map((movement, index) => {
                  const movementId = movement.id || `${formatText(movement.name, "movement")}-${index}`;
                  const done = Boolean(safeSession.__warmup?.[movementId]);

                  return (
                    <button
                      key={movementId}
                      type="button"
                      onClick={() => toggleWarmup(movementId)}
                      aria-pressed={done}
                      style={{
                        ...warmupRow,
                        ...(index === 0 ? { borderTop: 0 } : {}),
                        ...(done ? warmupRowDone : {}),
                      }}
                    >
                      <span style={{ ...checkBox, ...(done ? checkBoxDone : {}) }}>{done ? "✓" : ""}</span>
                      <span style={warmupMain}>
                        <strong style={warmupName}>{formatText(movement.name, "Warmup")}</strong>
                        {movement.note && <span style={warmupNote}>{formatText(movement.note, "")}</span>}
                      </span>
                      <span style={warmupDose}>{formatWarmupMovement(movement)}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <div ref={timerRef} style={timerCard}>
            <div style={timerReadout}>
              <span style={timerLabel}>Rest</span>
              <strong style={{ ...timerValue, color: restSeconds > 0 ? colors.brand : colors.text }}>
                {formatRestTime(restSeconds)}
              </strong>
              <button
                type="button"
                onClick={restAlert.toggle}
                aria-pressed={restAlert.enabled}
                aria-label="Sound and vibrate when rest ends"
                title={restAlert.enabled ? "Alert on" : "Alert off"}
                style={{ ...alertBtn, ...(restAlert.enabled ? alertBtnOn : {}) }}
              >
                <BellIcon off={!restAlert.enabled} />
                <span>Alert</span>
              </button>
              <button type="button" onClick={openPlates} style={platesBtn}>
                Plates
              </button>
            </div>
            <div style={timerActions}>
              <div style={timerPresets} role="group" aria-label="Rest length">
                {[60, 90, 120].map((seconds) => (
                  <button
                    key={seconds}
                    type="button"
                    onClick={() => setRestPreset(seconds)}
                    aria-pressed={restPreset === seconds}
                    style={{
                      ...timerChip,
                      ...(restPreset === seconds ? activeTimerChip : {}),
                    }}
                  >
                    {seconds}s
                  </button>
                ))}
              </div>
              <button type="button" onClick={startRest} style={timerStart}>
                Start
              </button>
              <button type="button" className="ghost" onClick={resetRest} style={timerReset}>
                Reset
              </button>
            </div>
          </div>

          {program.map((lift) => {
            const group = getLiftMuscleGroup(lift);
            const workingSets = Array.isArray(safeSession[lift.id]) ? safeSession[lift.id] : [];
            const variationOptions = getVariationOptions(lift);
            const variationDraft = normalizeVariationDraft(safeSession.__variations?.[lift.id]);
            const selectedVariation = getSelectedVariation(variationDraft);
            const performedExercise = getPerformedExercise(lift, variationDraft);
            const swapped = performedExercise !== lift.exercise;
            const loadProfile = getLoadProfile(swapped ? { exercise: performedExercise } : lift);
            const activePr = swapped ? prMap[normalizeExerciseName(performedExercise)] : lift.prRecord;
            const activeLift = swapped
              ? {
                  ...lift,
                  exercise: performedExercise,
                  baseExercise: normalizeExerciseName(performedExercise),
                  prRecord: activePr,
                  ...loadProfile,
                }
              : { ...lift, ...loadProfile };
            const coach = swapped ? buildCoachRecommendation(activeLift, workouts, units) : lift.coachRecommendation;
            const liveCoach = buildLiveSetRecommendation(activeLift, workingSets, coach);
            const coachDetailsOpen = Boolean(safeSession.__coach?.[lift.id]);
            const isTime = lift.targetType === "time";

            return (
              <article key={lift.id} style={{ ...liftCard, borderLeftColor: group.color }}>
                <div style={liftHeader}>
                  <div style={{ minWidth: 0 }}>
                    <h2 style={liftTitle}>{performedExercise}</h2>
                    <p style={liftMeta}>
                      <span style={{ ...muscleTag, color: group.color, background: tint(group.color, 0.12) }}>
                        {group.label}
                      </span>
                      <span>
                        {formatWorkoutTarget(lift)}
                        {swapped ? ` · planned ${lift.exercise}` : ""}
                      </span>
                    </p>
                    {!isTime && activePr && <span style={prBadge}>{formatPR(activePr, units)}</span>}
                  </div>
                  <div style={liftHeaderActions}>
                    {lift.addedDuringWorkout && (
                      <button
                        type="button"
                        className="danger"
                        onClick={() => removeWorkoutExercise(lift)}
                        style={smallBtn}
                        aria-label={`Remove ${lift.exercise}`}
                        title="Remove added exercise"
                      >
                        Remove
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateVariation(lift.id, { open: !variationDraft.open })}
                      style={{
                        ...smallBtn,
                        ...(selectedVariation || variationDraft.open ? selectedChip : {}),
                      }}
                      aria-expanded={variationDraft.open}
                      aria-label={`Swap exercise for ${lift.exercise}`}
                      title="Swap exercise"
                    >
                      Swap
                    </button>
                  </div>
                </div>

                {variationDraft.open && (
                  <div style={variationPanel}>
                    <span style={wellLabel}>Swap for</span>
                    <div style={variationChips}>
                      <button
                        type="button"
                        onClick={() => updateVariation(lift.id, { value: "", custom: "", open: false })}
                        style={{
                          ...variationChip,
                          ...(!selectedVariation ? selectedChip : {}),
                        }}
                      >
                        Keep {lift.exercise}
                      </button>
                      {variationOptions.map((variation) => (
                        <button
                          key={variation}
                          type="button"
                          onClick={() => updateVariation(lift.id, { value: variation, custom: "", open: false })}
                          style={{
                            ...variationChip,
                            ...(selectedVariation === variation ? selectedChip : {}),
                          }}
                        >
                          {variation}
                        </button>
                      ))}
                    </div>
                    <input
                      placeholder="Or type the exercise you did"
                      value={variationDraft.custom}
                      onChange={(event) => updateVariation(lift.id, { custom: event.target.value, value: "" })}
                    />
                  </div>
                )}

                <LiftNote lift={lift} />

                {coach && (
                  <CoachLine
                    coach={coach}
                    open={coachDetailsOpen}
                    onToggle={() => toggleCoachDetails(lift.id)}
                    muscle={group.label.toLowerCase()}
                  >
                    {coach.warmups?.length > 0 && (
                      <div style={coachWarmupBlock}>
                        <span style={wellLabel}>Warm-up sets</span>
                        <div style={coachWarmups}>
                          {coach.warmups.map((set, index) => {
                            const done = Boolean(safeSession.__ramp?.[lift.id]?.[index]);

                            return (
                              <button
                                key={`${set.weight}-${set.reps}-${index}`}
                                type="button"
                                onClick={() => toggleRampSet(lift.id, index)}
                                aria-pressed={done}
                                style={{
                                  ...coachWarmupChip,
                                  ...(done ? selectedChip : {}),
                                }}
                              >
                                <span style={{ ...miniCheckBox, ...(done ? miniCheckBoxDone : {}) }}>
                                  {done ? "✓" : ""}
                                </span>
                                {set.weight} × {set.reps}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {activeLift.type === "barbell" && (
                      <button
                        type="button"
                        onClick={() =>
                          setPlateFor({
                            exercise: performedExercise,
                            weight: coach.workingWeight || 0,
                            bar: coach.units === units ? coach.minimumLoad : 0,
                          })
                        }
                        style={plateBtn}
                      >
                        Plate math{coach.workingWeight ? ` for ${coach.workingWeight} ${unitLabel(units)}` : ""}
                      </button>
                    )}
                  </CoachLine>
                )}
                {liveCoach && (
                  <div style={{ ...liveCoachBox, ...getLiveCoachTone(liveCoach.tone) }}>
                    <strong style={liveCoachLabel}>{liveCoach.label}</strong>
                    <span style={liveCoachDetail}>{liveCoach.detail}</span>
                  </div>
                )}

                <div style={setColumns} aria-hidden="true">
                  <span>Set</span>
                  <span>Weight ({unitLabel(units)})</span>
                  <span>{isTime ? "Time" : "Reps"}</span>
                  <span />
                </div>
                <SetRows
                  rows={buildSetRows(workingSets, lift, coach)}
                  lift={lift}
                  units={units}
                  onChangeSet={(index, field, value) => updateSet(lift.id, index, field, value)}
                  onCompleteSet={(index, suggestion) => completeSet(lift, index, suggestion)}
                />
                <button type="button" onClick={() => addSet(lift.id)} style={addSetBtn}>
                  + Add set
                </button>
              </article>
            );
          })}
        </section>
      )}

      {!recovery && program.length > 0 && (
        <button type="button" className="primary" onClick={requestFinish} style={finishBtn}>
          Finish workout
        </button>
      )}
      {!recovery && hasDraftData(safeSession) && (
        <button type="button" className="ghost" onClick={() => setConfirmDiscard(true)} style={discardBtn}>
          Discard workout
        </button>
      )}
      {finishMessage && (
        <p style={finishNote} role="status">
          {finishMessage}
        </p>
      )}

      {restSeconds > 0 && !timerInView && (
        <div className="lf-rest-float" style={restFloat} role="timer" aria-label="Rest timer">
          <span style={timerLabel}>Rest</span>
          <strong style={restFloatTime}>{formatRestTime(restSeconds)}</strong>
          <button type="button" onClick={() => addRestTime(15)} style={restFloatBtn}>
            +15s
          </button>
          <button type="button" className="ghost" onClick={resetRest} style={restFloatBtn}>
            Skip
          </button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(finishCheck)}
        title="Finish workout?"
        message={finishCheck ? describeFinish(finishCheck) : ""}
        confirmLabel="Finish workout"
        cancelLabel="Keep logging"
        onCancel={() => setFinishCheck(null)}
        onConfirm={finishWorkout}
      />

      <ConfirmDialog
        open={confirmDiscard}
        title="Discard this workout?"
        message={`Everything you've logged for ${selectedDay} will be deleted.`}
        confirmLabel="Discard"
        danger
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={discardWorkout}
      />

      {plateFor && (
        <PlateCalculator
          key={`${plateFor.exercise}-${plateFor.weight}`}
          {...plateFor}
          units={units}
          onClose={() => setPlateFor(null)}
        />
      )}

      {addOpen && (
        <div style={modalOverlay} onClick={() => setAddOpen(false)}>
          <section
            style={modalPanel}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-exercise-title"
          >
            <div style={modalHeader}>
              <div style={{ minWidth: 0 }}>
                <p style={type.eyebrow}>{selectedDay}</p>
                <h2 id="add-exercise-title" style={modalTitle}>
                  Add exercise
                </h2>
              </div>
              <button
                type="button"
                className="ghost"
                onClick={() => setAddOpen(false)}
                style={closeBtn}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div style={modalBody}>
              <section style={addSection}>
                <h3 style={addSectionTitle}>From your split</h3>
                <input
                  placeholder="Search your split"
                  value={addSearch}
                  onChange={(event) => setAddSearch(event.target.value)}
                />
                {splitExerciseOptions.length === 0 ? (
                  <p style={emptyMini}>No other split exercises found.</p>
                ) : (
                  <div style={libraryList}>
                    {splitExerciseOptions.map((lift, index) => (
                      <button
                        key={`${lift.exercise}-${lift.muscleGroup}-${lift.sets}-${lift.reps}`}
                        type="button"
                        onClick={() => addExerciseToWorkout(lift)}
                        style={{ ...libraryItem, ...(index === 0 ? { borderTop: 0 } : {}) }}
                      >
                        <MuscleDot color={getLiftMuscleGroup(lift).color} />
                        <span style={libraryText}>
                          <strong style={libraryName}>{lift.exercise}</strong>
                          <span style={libraryMeta}>
                            {lift.sourceDay} · {getLiftMuscleGroup(lift).label} · {formatWorkoutTarget(lift)}
                          </span>
                        </span>
                        <span style={libraryAdd}>Add</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section style={{ ...addSection, ...addSectionDivider }}>
                <h3 style={addSectionTitle}>Custom exercise</h3>
                <label style={field}>
                  <span style={fieldLabel}>Name</span>
                  <input
                    placeholder="e.g. Cable Fly"
                    value={addDraft.exercise}
                    onChange={(event) => setAddDraft({ ...addDraft, exercise: event.target.value })}
                  />
                </label>
                <div style={addFieldRow}>
                  <label style={field}>
                    <span style={fieldLabel}>Muscle group</span>
                    <select
                      value={addDraft.muscleGroup}
                      onChange={(event) => setAddDraft({ ...addDraft, muscleGroup: event.target.value })}
                    >
                      {["chest", "back", "legs", "shoulders", "arms", "core", "other"].map((group) => (
                        <option key={group} value={group}>
                          {getMuscleGroup(group).label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={field}>
                    <span style={fieldLabel}>Equipment</span>
                    <select
                      value={addDraft.loadType}
                      onChange={(event) => setAddDraft({ ...addDraft, loadType: event.target.value })}
                    >
                      <option value="">
                        {formatLoadType(getLoadProfile({ exercise: addDraft.exercise }).type)} (auto)
                      </option>
                      {["barbell", "machine", "dumbbell", "bodyweight", "free"].map((loadType) => (
                        <option key={loadType} value={loadType}>
                          {formatLoadType(loadType)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div style={addFieldRowThree}>
                  <label style={field}>
                    <span style={fieldLabel}>Target</span>
                    <select
                      value={addDraft.targetType}
                      onChange={(event) => setAddDraft({ ...addDraft, targetType: event.target.value })}
                    >
                      <option value="reps">Reps</option>
                      <option value="time">Time</option>
                    </select>
                  </label>
                  <label style={field}>
                    <span style={fieldLabel}>Sets</span>
                    <input
                      placeholder="3"
                      inputMode="numeric"
                      value={addDraft.sets}
                      onChange={(event) => setAddDraft({ ...addDraft, sets: event.target.value })}
                    />
                  </label>
                  {addDraft.targetType === "time" ? (
                    <label style={field}>
                      <span style={fieldLabel}>Time</span>
                      <input
                        placeholder="45-90 sec"
                        value={addDraft.duration}
                        onChange={(event) => setAddDraft({ ...addDraft, duration: event.target.value })}
                      />
                    </label>
                  ) : (
                    <label style={field}>
                      <span style={fieldLabel}>Reps</span>
                      <input
                        placeholder="8-12"
                        inputMode="numeric"
                        value={addDraft.reps}
                        onChange={(event) => setAddDraft({ ...addDraft, reps: event.target.value })}
                      />
                    </label>
                  )}
                </div>
                <label style={field}>
                  <span style={fieldLabel}>Note</span>
                  <textarea
                    placeholder="Optional cue or setup note"
                    value={addDraft.note}
                    onChange={(event) => setAddDraft({ ...addDraft, note: event.target.value })}
                    style={textarea}
                  />
                </label>
                <button
                  type="button"
                  className="primary"
                  onClick={addCustomDraftToWorkout}
                  disabled={
                    !addDraft.exercise.trim() || !(addDraft.targetType === "time" ? addDraft.duration : addDraft.reps)
                  }
                  style={fullButton}
                >
                  Add and save exercise
                </button>
              </section>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

// One lift's set rows: logged sets plus empty planned ones, each with a ✓ that logs it. Clearing a
// row's numbers un-logs it; empty rows aren't saved.
function SetRows({ rows, lift, units, onChangeSet, onCompleteSet }) {
  const isTime = lift.targetType === "time";
  return (
    <div style={setList}>
      {rows.map(({ set, suggestion }, i) => {
        const done = isSetDone(set, isTime);
        return (
          <div key={i} style={setRow}>
            <span style={setNumber}>{i + 1}</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              placeholder={suggestion.weight > 0 ? toInputValue(suggestion.weight, units) : unitLabel(units)}
              aria-label={`Set ${i + 1} weight in ${unitLabel(units)}`}
              value={getWeightInputValue(set, units)}
              onChange={(event) => onChangeSet(i, "weight", event.target.value)}
              style={setInput}
            />
            {isTime ? (
              <input
                id={setInputId(lift.id, i, "time")}
                placeholder={suggestion.duration || lift.duration || "time"}
                aria-label={`Set ${i + 1} time`}
                value={set?.duration || ""}
                onChange={(event) => onChangeSet(i, "duration", event.target.value)}
                style={setInput}
              />
            ) : (
              <input
                id={setInputId(lift.id, i, "reps")}
                type="number"
                inputMode="numeric"
                min="0"
                placeholder={suggestion.reps > 0 ? String(suggestion.reps) : lift.reps || "reps"}
                aria-label={`Set ${i + 1} reps`}
                value={set?.reps || ""}
                onChange={(event) => onChangeSet(i, "reps", event.target.value)}
                style={setInput}
              />
            )}
            <button
              type="button"
              onClick={() => onCompleteSet(i, suggestion)}
              aria-label={done ? `Set ${i + 1} done, start rest` : `Log set ${i + 1}`}
              aria-pressed={done}
              style={{ ...setDoneBtn, ...(done ? setDoneBtnOn : {}) }}
            >
              ✓
            </button>
          </div>
        );
      })}
    </div>
  );
}

// The coach in one line ("140 lb · +5 lb from last time"); the reasoning, warm-up sets and plate
// math (children) open under Details. A first-time lift just gets a hint.
function CoachLine({ coach, open, onToggle, muscle, children }) {
  if (coach.status === "empty") return <p style={coachFirstTime}>{coach.summary}</p>;
  const skipped = coach.skippedLatest;
  return (
    <div style={coachDetails}>
      <div style={coachLine}>
        <div style={coachLineText}>
          <span style={coachLabel}>
            Coach
            {coach.status === "deload" && <span style={deloadTag}>Deload</span>}
          </span>
          <strong style={coachHeadline}>{coach.headline}</strong>
          {coach.summary && <span style={coachSummary}>{coach.summary}</span>}
          {skipped && (
            <span style={coachSummary}>
              Not counting {formatShortDate(skipped.date) || "your last session"}
              {skipped.reason === "fatigue" ? `: done after other ${muscle} work` : ""}
            </span>
          )}
        </div>
        <button type="button" onClick={onToggle} aria-expanded={open} style={coachMore}>
          {open ? "Hide" : "Details"}
        </button>
      </div>
      {open && (
        <>
          <p style={coachDetailText}>{coach.detail}</p>
          {coach.contextNotes?.map((note) => (
            <p key={note} style={coachSummary}>
              {note}
            </p>
          ))}
          {children}
        </>
      )}
    </div>
  );
}

function LiftNote({ lift }) {
  const text = lift.note || lift.stretches;
  if (!text) return null;
  return (
    <p style={liftNote}>
      <span style={liftNoteLabel}>{isTemplateCue(text) ? "Warm-up" : "Note"}:</span> {text}
    </p>
  );
}

// The rows a lift shows: its logged sets, padded to the planned set count. Each row's suggestion
// (shown as placeholders, filled in by ✓) is the row above's values, or the coach's weight and a
// single-number rep target for the first row. Weights are lb.
function buildSetRows(workingSets, lift, coach) {
  const planned = Math.max(1, Number.parseInt(lift.sets, 10) || 1);
  const count = Math.max(planned, workingSets.length);
  const target = coach?.target;
  let suggestion = {
    weight: coach?.workingWeight ? fromDisplay(coach.workingWeight, coach.units) : 0,
    reps: target && target.min === target.max && target.min > 1 ? target.min : 0,
    duration: lift.targetType === "time" ? lift.duration || "" : "",
  };
  const rows = [];
  for (let index = 0; index < count; index += 1) {
    const set = workingSets[index] || {};
    rows.push({ set, suggestion });
    suggestion = {
      weight: Number(set.weight) > 0 ? Number(set.weight) : suggestion.weight,
      reps: Number(set.reps) > 0 ? Number(set.reps) : suggestion.reps,
      duration: String(set.duration || "").trim() || suggestion.duration,
    };
  }
  return rows;
}

// A set with its empty fields filled from the row's suggestion (weights lb).
function fillSet(set, suggestion, isTime) {
  const next = { ...(set || {}) };
  if (!(Number(next.weight) > 0) && suggestion.weight > 0) {
    next.weight = suggestion.weight;
    delete next.weightInput;
    delete next.weightUnits;
  }
  if (isTime) {
    if (!String(next.duration || "").trim() && suggestion.duration) next.duration = suggestion.duration;
  } else if (!(Number(next.reps) > 0) && suggestion.reps > 0) {
    next.reps = suggestion.reps;
  }
  return next;
}

function hasSetData(set) {
  return Number(set?.weight || 0) > 0 || Number(set?.reps || 0) > 0 || Boolean(String(set?.duration || "").trim());
}

// Done means the set has what it needs to count: reps (weight is optional for bodyweight), or a time.
function isSetDone(set, isTime) {
  return isTime ? Boolean(String(set?.duration || "").trim()) : Number(set?.reps || 0) > 0;
}

// Stamps when a set was first filled in (lib/liftOrder uses it to see which lifts came first).
function stampLogged(set, now) {
  if (!hasSetData(set)) {
    const cleared = { ...set };
    delete cleared.at;
    return cleared;
  }
  return set.at ? set : { ...set, at: now };
}

// Anything worth discarding: a set with something typed in, or a lift added mid-workout.
function hasDraftData(session) {
  return Object.entries(session).some(([key, value]) =>
    key === "__extraLifts"
      ? Array.isArray(value) && value.length > 0
      : !key.startsWith("__") && Array.isArray(value) && value.some(hasSetData),
  );
}

function padSets(sets, index) {
  const list = Array.isArray(sets) ? [...sets] : [];
  while (list.length <= index) list.push({});
  return list.map((set) => set || {});
}

function setInputId(liftId, index, field) {
  return `set-${String(liftId).replace(/[^a-z0-9-]/gi, "")}-${index}-${field}`;
}

function BellIcon({ off }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      {off && <path d="m2 2 20 20" />}
    </svg>
  );
}

function getLiveCoachTone(tone) {
  const color = tone === "up" ? colors.success : tone === "down" ? colors.warning : colors.brand;
  return { borderColor: tint(color, 0.3), background: tint(color, 0.08), color };
}

function createEmptyAddDraft() {
  return {
    exercise: "",
    muscleGroup: "other",
    loadType: "",
    sets: "3",
    reps: "8-12",
    targetType: "reps",
    duration: "",
    note: "",
  };
}

function prepareWorkoutLift(lift) {
  const targetType = lift?.targetType === "time" ? "time" : "reps";
  const targetValue = targetType === "time" ? lift.duration || lift.reps : lift.reps;
  const loadProfile = getLoadProfile(lift);

  return {
    id: crypto.randomUUID(),
    exercise: String(lift?.exercise || "").trim(),
    muscleGroup: lift?.muscleGroup || "other",
    loadType: loadProfile.type,
    minimumLoad: loadProfile.minimumLoad,
    sets: String(lift?.sets || "3"),
    reps: String(targetValue || ""),
    targetType,
    duration: targetType === "time" ? String(targetValue || "") : "",
    note: lift?.note || lift?.stretches || "",
    stretches: lift?.stretches || lift?.note || "",
    baseExercise: lift?.baseExercise || lift?.exercise || "",
    variations: Array.isArray(lift?.variations) ? lift.variations : [],
    addedDuringWorkout: true,
  };
}

function buildExtraWorkoutProgram(extraLifts, workouts, prMap, units) {
  return (Array.isArray(extraLifts) ? extraLifts : []).filter(Boolean).map((lift, index) => {
    const prepared = {
      ...lift,
      id: lift.id || `extra-${index}-${String(lift.exercise || "lift").replace(/[^a-z0-9]+/gi, "-")}`,
      addedDuringWorkout: true,
    };
    const baseExercise = normalizeExerciseName(prepared.baseExercise || prepared.exercise);
    const prRecord = prMap[baseExercise];

    return {
      ...prepared,
      baseExercise,
      prRecord,
      displayPR: formatPR(prRecord, units),
      coachRecommendation: buildCoachRecommendation({ ...prepared, prRecord }, workouts, units),
      userOverride: null,
    };
  });
}

function getSplitExerciseOptions(plan, selectedDay, search = "") {
  const seen = new Set();
  const query = search.trim().toLowerCase();
  return DAYS.flatMap((day) => {
    const lifts = Array.isArray(plan?.[day]) ? plan[day] : [];
    return lifts.map((lift) => ({ ...lift, sourceDay: day }));
  })
    .filter((lift) => lift.exercise)
    .filter((lift) => !query || `${lift.exercise} ${lift.sourceDay} ${lift.note || ""}`.toLowerCase().includes(query))
    .filter((lift) => {
      const key = normalizeExerciseName(lift.exercise);
      const currentDayHasLift = dayHasExercise(plan, selectedDay, key);
      if (!key || seen.has(key) || currentDayHasLift) return false;
      seen.add(key);
      return true;
    });
}

function dayHasExercise(plan, day, exerciseKey) {
  return (Array.isArray(plan?.[day]) ? plan[day] : []).some(
    (lift) => normalizeExerciseName(lift.exercise) === exerciseKey,
  );
}

function describeFinish({ sets, started, total, skipped, short }) {
  const parts = [`You logged ${sets} set${sets === 1 ? "" : "s"} across ${started} of ${total} exercises.`];
  if (skipped.length)
    parts.push(`${listNames(skipped)} ${skipped.length === 1 ? "has" : "have"} no sets and won't be saved.`);
  if (short.length) parts.push(`${listNames(short)} ${short.length === 1 ? "is" : "are"} short of the planned sets.`);
  return parts.join(" ");
}

function listNames(names) {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

// Saved sets drop the draft-only typed text; `weight` is already lb.
function getLoggedSets(sets) {
  return (Array.isArray(sets) ? sets : []).filter(isLoggedSet).map((set) => {
    const saved = { ...set };
    delete saved.weightInput;
    delete saved.weightUnits;
    return saved;
  });
}

// What a set's weight input shows: the typed text when it was typed in the current
// unit, otherwise the stored lb converted (older drafts hold only lb numbers).
function getWeightInputValue(set, units) {
  if (!set) return "";
  if (set.weightUnits === units && typeof set.weightInput === "string") return set.weightInput;
  return toInputValue(set.weight, units);
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getSafeSession(value) {
  return isPlainObject(value) ? value : {};
}

function saveWorkoutRecap(recap) {
  if (typeof window === "undefined") return;
  localStorage.setItem(RECAP_KEY, JSON.stringify(recap));
}

function getLastWorkoutDay() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(LAST_DAY_KEY) || "";
}

function saveLastWorkoutDay(day) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LAST_DAY_KEY, day);
}

function getRequestedDay(value) {
  const day = Array.isArray(value) ? value[0] : value;
  return DAYS.includes(day) ? day : "";
}

function getDayAccent(day, plan) {
  return plan.__meta?.[day]?.recovery ? dayColors.recovery : dayColors[day] || colors.brand;
}

function formatRestTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${remaining}`;
}

function formatWarmupMovement(movement) {
  if (movement.mode === "time") return formatText(movement.time, "Timed");
  const sets = formatText(movement.sets, "--");
  const reps = formatText(movement.reps, "--");
  return `${sets} x ${reps}`;
}

function formatWorkoutTarget(lift) {
  const sets = formatText(lift?.sets, "--");
  if (lift?.targetType === "time") return `${sets} sets x ${formatText(lift.duration || lift.reps, "--")}`;
  return `${sets} sets x ${formatText(lift?.reps, "--")} reps`;
}

// "free" is any free weight that isn't a barbell or dumbbell (a kettlebell, a plate).
function formatLoadType(type) {
  if (!type || type === "free") return "Free weight";
  return String(type).replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatText(value, fallback = "") {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value))
    return (
      value
        .map((item) => formatText(item, ""))
        .filter(Boolean)
        .join(", ") || fallback
    );
  if (typeof value === "object") {
    if ("sets" in value || "reps" in value)
      return (
        [value.sets, value.reps]
          .filter(Boolean)
          .map((item) => formatText(item, ""))
          .join(" x ") || fallback
      );
    if ("label" in value) return formatText(value.label, fallback);
    if ("name" in value) return formatText(value.name, fallback);
  }
  return fallback;
}

function getVariationOptions(lift) {
  const configured = Array.isArray(lift.variations) ? lift.variations.filter(Boolean) : [];
  const name = String(lift.exercise || "").toLowerCase();
  const options = [...configured];
  if (name.includes("squat")) {
    options.push("Back Squat", "Front Squat", "Hack Squat", "Goblet Squat");
  }
  if (name.includes("bench")) {
    options.push("Bench Press", "Dumbbell Bench Press", "Incline Dumbbell Press", "Close-Grip Bench");
  }
  if (name.includes("deadlift")) {
    options.push("Conventional Deadlift", "Romanian Deadlift", "Sumo Deadlift", "Trap Bar Deadlift");
  }
  if (name.includes("overhead press") || name.includes("shoulder press")) {
    options.push(
      "Standing Overhead Press",
      "Seated Shoulder Press",
      "Dumbbell Shoulder Press",
      "Machine Shoulder Press",
    );
  }
  if (name.includes("lateral raise")) {
    options.push("Dumbbell Lateral Raise", "Cable Lateral Raise", "Machine Lateral Raise");
  }
  if (name.includes("pulldown")) {
    options.push("Lat Pulldown", "Neutral-Grip Pulldown", "Single-Arm Pulldown");
  }
  if (name.includes("row")) {
    options.push("Chest-Supported Row", "Cable Row", "Dumbbell Row", "Machine Row");
  }
  if (name.includes("curl")) {
    options.push("EZ-Bar Curl", "Dumbbell Curl", "Cable Curl");
  }
  return Array.from(new Set(options.filter((option) => option && option !== lift.exercise)));
}

function normalizeVariationDraft(value) {
  if (!value) return { open: false, value: "", custom: "" };
  if (typeof value === "string") return { open: false, value, custom: "" };
  return {
    open: Boolean(value.open),
    value: value.value || "",
    custom: value.custom || "",
  };
}

function getSelectedVariation(draft) {
  const normalized = normalizeVariationDraft(draft);
  return normalized.custom.trim() || normalized.value || "";
}

function getPerformedExercise(lift, draft) {
  return getSelectedVariation(draft) || lift.exercise;
}

const wrap = {
  maxWidth: 760,
  margin: "0 auto",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: 16,
};

const header = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: 12,
  padding: "8px 0 0",
};

const title = {
  ...type.pageTitle,
  marginTop: 6,
  overflowWrap: "anywhere",
};

const addWorkoutBtn = {
  flex: "0 0 auto",
  minHeight: 36,
  padding: "8px 12px",
  fontSize: 13,
};

// All seven days fit in one row at phone width.
const dayRow = {
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
  gap: 4,
  margin: "-4px 0 0",
};

const dayBtn = {
  minWidth: 0,
  minHeight: 34,
  padding: "6px 0",
  borderRadius: radii.pill,
  background: colors.surfaceRaised,
  color: colors.muted,
  borderColor: colors.border,
  fontSize: 13,
  fontWeight: 500,
};

const card = {
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 16,
};

const selectedChip = {
  background: tint(colors.brand, 0.14),
  color: colors.brand,
  borderColor: tint(colors.brand, 0.4),
};

const empty = {
  display: "grid",
  justifyItems: "center",
  gap: 14,
  padding: "28px 16px",
  color: colors.muted,
  textAlign: "center",
};

const restDayTitle = {
  ...type.sectionTitle,
};

const emptyActions = {
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: 8,
};

const recoveryTitle = {
  ...type.pageTitle,
  fontSize: 22,
  margin: "6px 0 4px",
};

const recoveryMeta = {
  ...type.body,
  margin: 0,
  color: colors.textSoft,
};

const recoveryNotes = {
  ...type.meta,
  margin: "10px 0 0",
};

const list = {
  display: "grid",
  gap: 12,
};

const emphasisTitle = {
  ...type.sectionTitle,
  marginTop: 6,
};

const emphasisText = {
  ...type.body,
  margin: "6px 0 0",
};

const warmupHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: 12,
  marginBottom: 6,
};

const warmupCount = {
  ...type.meta,
  ...type.number,
};

const warmupList = {
  display: "grid",
};

const warmupRow = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  border: 0,
  borderTop: `1px solid ${colors.borderSoft}`,
  borderRadius: 0,
  background: "transparent",
  padding: "10px 0",
  textAlign: "left",
  fontWeight: 400,
};

const warmupRowDone = {
  opacity: 0.55,
};

// Border as longhands: checkBoxDone toggles borderColor, and removing it next to a
// `border` shorthand would drop the border color on re-render.
const checkBox = {
  width: 22,
  height: 22,
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.border,
  borderRadius: 6,
  color: colors.inverse,
  background: colors.surfaceSoft,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "0 0 auto",
  fontSize: 13,
  fontWeight: 700,
};

const checkBoxDone = {
  background: colors.brand,
  borderColor: colors.brand,
};

const warmupMain = {
  display: "grid",
  gap: 2,
  flex: "1 1 auto",
  minWidth: 0,
};

const warmupName = {
  color: colors.text,
  fontSize: 14,
  fontWeight: 550,
};

const warmupNote = {
  ...type.meta,
};

const warmupDose = {
  ...type.meta,
  ...type.number,
  color: colors.textSoft,
  whiteSpace: "nowrap",
};

const timerCard = {
  ...card,
  padding: "10px 12px 10px 16px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  flexWrap: "wrap",
};

const timerReadout = {
  flex: "1 1 auto",
  display: "flex",
  alignItems: "baseline",
  gap: 10,
};

const platesBtn = {
  alignSelf: "center",
  marginLeft: "auto",
  minHeight: 30,
  padding: "4px 12px",
  borderRadius: radii.pill,
  background: "transparent",
  borderColor: tint(colors.brand, 0.3),
  color: colors.brand,
  fontSize: 13,
  fontWeight: 550,
};

const timerLabel = {
  ...type.meta,
  fontWeight: 500,
};

const timerValue = {
  ...type.number,
  ...type.tabular,
  minWidth: "3.2em",
  fontSize: 24,
  fontWeight: 650,
  lineHeight: 1,
};

const timerActions = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  flexWrap: "wrap",
};

const timerPresets = {
  display: "flex",
  gap: 4,
};

const timerChip = {
  ...type.number,
  minHeight: 34,
  padding: "6px 10px",
  borderRadius: radii.pill,
  background: colors.surfaceRaised,
  color: colors.muted,
  borderColor: colors.border,
  fontSize: 13,
  fontWeight: 500,
};

const activeTimerChip = selectedChip;

const timerStart = {
  minHeight: 34,
  padding: "6px 14px",
  fontSize: 13,
};

const alertBtn = {
  alignSelf: "center",
  height: 30,
  padding: "0 10px 0 8px",
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  fontSize: 12.5,
  fontWeight: 550,
  borderRadius: radii.pill,
  background: "transparent",
  borderColor: "transparent",
  color: colors.mutedStrong,
};

const alertBtnOn = { color: colors.brand, background: tint(colors.brand, 0.1) };

const plateBtn = {
  justifySelf: "start",
  marginTop: 2,
  padding: "6px 12px",
  borderRadius: radii.pill,
  background: "transparent",
  borderColor: tint(colors.brand, 0.3),
  color: colors.brand,
  fontSize: 13,
  fontWeight: 550,
};

const timerReset = {
  minHeight: 34,
  padding: "6px 10px",
  fontSize: 13,
};

const liftCard = {
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.border,
  borderLeftWidth: 3,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 16,
  display: "grid",
  gap: 12,
};

const liftHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
};

const liftHeaderActions = {
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: 6,
  flex: "0 0 auto",
};

const liftTitle = {
  ...type.sectionTitle,
  fontSize: 18,
  overflowWrap: "anywhere",
};

const liftMeta = {
  ...type.meta,
  ...type.number,
  margin: "6px 0 0",
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "4px 8px",
};

const muscleTag = {
  fontSize: 12,
  fontWeight: 550,
  padding: "2px 8px",
  borderRadius: radii.pill,
  whiteSpace: "nowrap",
};

const prBadge = {
  ...type.number,
  display: "inline-block",
  marginTop: 8,
  padding: "3px 8px",
  borderRadius: radii.pill,
  background: tint(colors.accent, 0.12),
  color: colors.accent,
  fontSize: 12,
  fontWeight: 500,
  whiteSpace: "nowrap",
};

const smallBtn = {
  minHeight: 34,
  padding: "6px 12px",
  fontSize: 13,
};

const wellLabel = {
  display: "block",
  color: colors.muted,
  fontSize: 12,
  fontWeight: 500,
};

const coachLabel = {
  display: "block",
  color: colors.brand,
  fontSize: 12,
  fontWeight: 600,
};

const deloadTag = {
  marginLeft: 8,
  padding: "1px 7px",
  borderRadius: radii.pill,
  color: colors.warning,
  background: tint(colors.warning, 0.14),
  fontSize: 11,
  fontWeight: 600,
};

const coachWarmupBlock = {
  display: "grid",
  gap: 6,
  minWidth: 0,
};

const coachWarmups = {
  display: "flex",
  flexWrap: "nowrap",
  gap: 6,
  overflowX: "auto",
  paddingBottom: 2,
};

const coachWarmupChip = {
  ...type.number,
  minHeight: 34,
  padding: "6px 10px",
  borderRadius: radii.pill,
  background: colors.surfaceRaised,
  color: colors.textSoft,
  borderColor: colors.border,
  fontSize: 13,
  fontWeight: 500,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  flex: "0 0 auto",
};

const miniCheckBox = {
  width: 14,
  height: 14,
  border: "1px solid currentColor",
  borderRadius: 4,
  color: "inherit",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 10,
  lineHeight: 1,
  opacity: 0.7,
};

const miniCheckBoxDone = {
  opacity: 1,
};

const liveCoachBox = {
  border: "1px solid",
  borderRadius: radii.md,
  padding: "8px 10px",
  display: "grid",
  gap: 2,
};

const liveCoachLabel = {
  ...type.number,
  fontSize: 14,
  fontWeight: 600,
};

const liveCoachDetail = {
  ...type.number,
  color: colors.textSoft,
  fontSize: 13,
  lineHeight: 1.4,
};

const variationPanel = {
  display: "grid",
  gap: 8,
  border: `1px solid ${colors.borderSoft}`,
  borderRadius: radii.lg,
  background: colors.surfaceSoft,
  padding: 12,
};

const variationChips = {
  display: "flex",
  flexWrap: "wrap",
  gap: 6,
};

const variationChip = {
  minHeight: 34,
  padding: "6px 12px",
  borderRadius: radii.pill,
  background: colors.surfaceRaised,
  color: colors.textSoft,
  borderColor: colors.border,
  fontSize: 13,
  fontWeight: 500,
};

const setGrid = {
  display: "grid",
  gridTemplateColumns: "22px minmax(0, 1fr) minmax(0, 1fr) 46px",
  alignItems: "center",
  gap: 6,
};

const setColumns = {
  ...setGrid,
  marginBottom: -6,
  textAlign: "center",
  color: colors.muted,
  fontSize: 12,
  fontWeight: 500,
};

const setList = {
  display: "grid",
  gap: 8,
};

const setRow = setGrid;

const setNumber = {
  ...type.number,
  color: colors.muted,
  fontSize: 15,
  fontWeight: 600,
  textAlign: "center",
};

const setInput = {
  ...type.number,
  minHeight: 46,
  fontSize: 18,
  fontWeight: 600,
  textAlign: "center",
};

const setDoneBtn = {
  width: 44,
  height: 46,
  padding: 0,
  fontSize: 18,
  color: colors.mutedStrong,
  background: colors.surfaceSoft,
};

const setDoneBtnOn = {
  color: colors.inverse,
  background: colors.success,
  borderColor: colors.success,
};

const coachLine = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
  padding: "8px 10px",
  borderRadius: radii.md,
  background: tint(colors.brand, 0.06),
};

const coachLineText = {
  display: "grid",
  gap: 1,
  minWidth: 0,
};

const coachHeadline = {
  ...type.number,
  color: colors.text,
  fontSize: 16,
  fontWeight: 650,
};

const coachSummary = {
  ...type.meta,
  fontSize: 12.5,
};

const coachFirstTime = {
  ...type.meta,
  margin: 0,
};

const coachMore = {
  flex: "0 0 auto",
  padding: "5px 10px",
  fontSize: 12.5,
  fontWeight: 550,
  color: colors.brand,
  background: "transparent",
  borderColor: tint(colors.brand, 0.3),
  borderRadius: radii.pill,
};

const coachDetails = {
  display: "grid",
  gap: 8,
  padding: "2px 2px 0",
};

const coachDetailText = {
  ...type.body,
  margin: 0,
  fontSize: 13,
  lineHeight: 1.45,
};

const liftNote = {
  ...type.meta,
  margin: "-4px 0 0",
  fontSize: 12.5,
};

const liftNoteLabel = {
  color: colors.textSoft,
  fontWeight: 600,
};

const restFloat = {
  zIndex: 70,
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 8px 8px 14px",
  border: `1px solid ${tint(colors.brand, 0.35)}`,
  borderRadius: radii.pill,
  background: colors.surface,
  boxShadow: `0 10px 30px ${colors.shadow}`,
};

const restFloatTime = {
  ...type.tabular,
  color: colors.brand,
  fontSize: 18,
  fontWeight: 700,
  minWidth: 46,
};

const restFloatBtn = {
  padding: "6px 10px",
  fontSize: 13,
  borderRadius: radii.pill,
};

const addSetBtn = {
  width: "100%",
  minHeight: 40,
  padding: "8px 12px",
  fontSize: 14,
};

const finishBtn = {
  width: "100%",
  padding: "14px 16px",
  fontSize: 16,
};

const discardBtn = {
  display: "block",
  margin: "8px auto 0",
  fontSize: 13,
};

const finishNote = {
  ...type.body,
  color: colors.warning,
  margin: "10px 0 0",
  textAlign: "center",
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
  width: "min(480px, 100%)",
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
  flex: "0 0 auto",
  width: 34,
  height: 34,
  padding: 0,
};

const modalBody = {
  display: "grid",
  gap: 18,
  padding: 18,
};

const addSection = {
  display: "grid",
  gap: 10,
};

const addSectionDivider = {
  paddingTop: 18,
  borderTop: `1px solid ${colors.borderSoft}`,
};

const addSectionTitle = {
  ...type.sectionTitle,
  fontSize: 15,
};

const emptyMini = {
  ...type.meta,
  margin: 0,
  padding: "10px 12px",
  borderRadius: radii.lg,
  background: colors.surfaceSoft,
  border: `1px solid ${colors.borderSoft}`,
};

const field = {
  display: "grid",
  gap: 6,
  minWidth: 0,
};

const fieldLabel = {
  color: colors.textSoft,
  fontSize: 13,
  fontWeight: 500,
};

const addFieldRow = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 10,
};

const addFieldRowThree = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 10,
};

const libraryList = {
  display: "grid",
  maxHeight: 240,
  overflow: "auto",
  border: `1px solid ${colors.borderSoft}`,
  borderRadius: radii.lg,
  background: colors.surfaceSoft,
};

const libraryItem = {
  width: "100%",
  border: 0,
  borderTop: `1px solid ${colors.borderSoft}`,
  borderRadius: 0,
  background: "transparent",
  padding: "10px 12px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 10,
  textAlign: "left",
  fontWeight: 400,
};

const libraryText = {
  display: "grid",
  gap: 2,
  minWidth: 0,
  flex: "1 1 auto",
};

const libraryName = {
  color: colors.text,
  fontSize: 14,
  fontWeight: 550,
};

const libraryMeta = {
  ...type.meta,
  ...type.number,
  fontSize: 12,
};

const libraryAdd = {
  color: colors.brand,
  fontSize: 13,
  fontWeight: 600,
  flex: "0 0 auto",
};

const textarea = {
  minHeight: 76,
  resize: "vertical",
};

const fullButton = {
  width: "100%",
  padding: "12px 16px",
};
