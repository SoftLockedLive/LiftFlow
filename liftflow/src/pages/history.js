import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import ConfirmDialog, { useDialogFocus } from "../components/ConfirmDialog";
import MuscleBar, { MuscleDot } from "../components/MuscleBar";
import { getLiftMuscleGroup } from "../lib/muscleGroups";
import {
  deleteLiftFromWorkout,
  deleteWorkout,
  getWorkoutId,
  getWorkouts,
  updateLiftInWorkout,
} from "../lib/workoutStorage";
import {
  buildExerciseHistory,
  calculateLiftVolume,
  getBaseExercise,
  getLiftSets,
  getWorkoutItems,
  normalizeExerciseName,
} from "../lib/workoutAnalytics";
import { colors, radii, tint, type } from "../lib/theme";
import { formatVolume, formatWeight, fromInputValue, unitLabel, useUnits } from "../lib/units";

export default function History() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [workouts, setWorkouts] = useState([]);
  const [search, setSearch] = useState("");
  const [openSession, setOpenSession] = useState("");
  const [editingLift, setEditingLift] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState(null);
  const units = useUnits();
  const editDialog = useDialogFocus(Boolean(editingLift), () => setEditingLift(null));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const data = getWorkouts();
      setWorkouts(Array.isArray(data) ? data : []);
      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const sessions = useMemo(() => normalizeSessions(workouts), [workouts]);
  const exerciseHistory = useMemo(() => buildExerciseHistory(workouts), [workouts]);
  const filteredSessions = useMemo(() => filterSessions(sessions, search), [sessions, search]);
  const totals = useMemo(
    () =>
      sessions.reduce(
        (summary, session) => ({
          volume: summary.volume + session.volume,
          sets: summary.sets + session.sets,
          sessions: summary.sessions + 1,
        }),
        { volume: 0, sets: 0, sessions: 0 },
      ),
    [sessions],
  );

  function handleDeleteLift(sessionId, liftIndex) {
    setWorkouts(deleteLiftFromWorkout(sessionId, liftIndex));
  }

  // One workout open at a time keeps the list short on a phone.
  function toggleSession(sessionId) {
    setOpenSession((current) => (current === sessionId ? "" : sessionId));
  }

  function startEditLift(sessionId, liftIndex, lift) {
    setEditingLift({
      sessionId,
      liftIndex,
      exercise: getBaseExercise(lift),
      rows: getLiftSets(lift).map((set) => toEditRow(set, units)),
      units,
      error: "",
    });
  }

  function updateEditRow(rowIndex, patch) {
    setEditingLift((current) => ({
      ...current,
      error: "",
      rows: current.rows.map((row, index) => (index === rowIndex ? { ...row, ...patch } : row)),
    }));
  }

  function addEditRow() {
    setEditingLift((current) => {
      const last = current.rows[current.rows.length - 1];
      const row = last
        ? { weight: last.weight, reps: last.reps, duration: last.duration, timed: last.timed, original: null }
        : { weight: "", reps: "", duration: "", timed: false, original: null };
      return { ...current, error: "", rows: [...current.rows, row] };
    });
  }

  function removeEditRow(rowIndex) {
    setEditingLift((current) => ({
      ...current,
      error: "",
      rows: current.rows.filter((_, index) => index !== rowIndex),
    }));
  }

  function saveEditedLift() {
    if (!editingLift) return;
    const exercise = normalizeExerciseName(editingLift.exercise);
    if (!exercise) {
      setEditingLift({ ...editingLift, error: "Enter an exercise name." });
      return;
    }

    const rows = editingLift.rows.filter((row) => row.weight.trim() || row.reps.trim() || row.duration.trim());
    if (rows.length === 0) {
      setEditingLift({ ...editingLift, error: "Add at least one set, or delete this lift." });
      return;
    }
    const sets = rows.map((row) => fromEditRow(row, editingLift.units));
    const badIndex = sets.findIndex((set) => !set);
    if (badIndex >= 0) {
      const row = rows[badIndex];
      setEditingLift({
        ...editingLift,
        error: row.timed
          ? `Set ${badIndex + 1}: enter a time like 60s or 1:30.`
          : `Set ${badIndex + 1}: enter reps (and a weight, or leave it blank for bodyweight).`,
      });
      return;
    }

    setWorkouts(
      updateLiftInWorkout(editingLift.sessionId, editingLift.liftIndex, {
        exercise,
        // History, PRs and the coach read baseExercise first, so a rename has to update it too.
        baseExercise: exercise,
        sets,
      }),
    );
    setEditingLift(null);
  }

  function deleteEditingLift() {
    if (!editingLift) return;
    setConfirmDelete({ sessionId: editingLift.sessionId, liftIndex: editingLift.liftIndex });
    setEditingLift(null);
  }

  // Saved data loads after mount; render nothing until then so the page never flashes its empty state.
  if (!loaded) return <div style={wrap} />;

  return (
    <div style={wrap}>
      <header style={pageHeader}>
        <p style={type.eyebrow}>Training log</p>
        <h1 style={type.pageTitle}>History</h1>
      </header>

      <section style={statsGrid} aria-label="Totals">
        <Stat
          label="Sessions"
          value={totals.sessions.toLocaleString()}
          hint="logged"
          color={colors.brand}
          icon={ICONS.calendar}
        />
        <Stat
          label="Sets"
          value={totals.sets.toLocaleString()}
          hint="completed"
          color={colors.violet}
          icon={ICONS.layers}
        />
        <Stat
          label="Volume"
          color={colors.success}
          icon={ICONS.dumbbell}
          value={formatVolume(totals.volume, units, { unit: false })}
          hint={`${unitLabel(units)} lifted`}
        />
      </section>

      <section style={{ display: "grid", gap: 10 }}>
        <div style={sectionHeader}>
          <h2 style={type.sectionTitle}>Workouts</h2>
          {search.trim() && (
            <span style={type.meta}>
              {filteredSessions.length} match{filteredSessions.length === 1 ? "" : "es"}
            </span>
          )}
        </div>

        {exerciseHistory.length > 0 && (
          <input
            aria-label="Search workouts"
            placeholder="Search exercise or workout"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}

        {filteredSessions.length === 0 ? (
          <div style={{ ...card, ...emptyState }}>
            {search.trim() ? (
              <span>No workouts match “{search.trim()}”.</span>
            ) : (
              <>
                <span>No workouts logged yet.</span>
                <button type="button" className="primary" onClick={() => router.push("/workout")}>
                  Start a workout
                </button>
              </>
            )}
          </div>
        ) : (
          <div style={sessionList}>
            {filteredSessions.map((session, sessionIndex) => {
              const sessionOpen = openSession === session.id;

              return (
                <article key={session.id} style={{ ...sessionItem, ...(sessionIndex === 0 ? { borderTop: 0 } : {}) }}>
                  <button
                    type="button"
                    onClick={() => toggleSession(session.id)}
                    style={sessionSummary}
                    aria-expanded={sessionOpen}
                  >
                    <div style={sessionInfo}>
                      <h3 style={sessionName}>{session.name}</h3>
                      <p style={metaLine}>
                        {formatDate(session.date)} · {session.sets} {session.sets === 1 ? "set" : "sets"}
                      </p>
                      <MuscleBar lifts={session.allLifts} style={sessionBar} />
                    </div>
                    <span style={summaryRight}>
                      <span style={sessionVolume}>{formatVolume(session.volume, units)}</span>
                      <Chevron open={sessionOpen} />
                    </span>
                  </button>

                  {sessionOpen && (
                    <div style={sessionDetails}>
                      {session.lifts.map(({ lift, index }) => (
                        <button
                          key={`${session.id}-${index}`}
                          type="button"
                          onClick={() => startEditLift(session.id, index, lift)}
                          style={liftRow}
                          aria-label={`Edit ${getBaseExercise(lift)}`}
                        >
                          <div style={liftMain}>
                            <MuscleDot color={getLiftMuscleGroup(lift).color} />
                            <div style={{ minWidth: 0 }}>
                              <strong style={liftName}>{getBaseExercise(lift)}</strong>
                              <p style={setSummary}>
                                {lift.variation ? `${lift.variation} · ` : ""}
                                {summarizeSets(getLiftSets(lift), units) || "No sets logged"}
                              </p>
                            </div>
                          </div>
                          <span style={summaryRight}>
                            <span style={liftVolume}>{formatVolume(calculateLiftVolume(lift), units)}</span>
                            <PencilIcon />
                          </span>
                        </button>
                      ))}
                      <div style={sessionActions}>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => setConfirmDeleteSession(session.id)}
                          style={smallBtn}
                        >
                          Delete workout
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {editingLift && (
        <div style={modalOverlay} onClick={() => setEditingLift(null)}>
          <section
            style={modalPanel}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-lift-title"
            {...editDialog}
          >
            <div style={modalHeader}>
              <h2 id="edit-lift-title" style={type.sectionTitle}>
                Edit lift
              </h2>
              <button
                type="button"
                className="ghost"
                onClick={() => setEditingLift(null)}
                style={closeBtn}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div style={modalBody}>
              <label style={field}>
                <span style={fieldLabel}>Exercise</span>
                <input
                  value={editingLift.exercise}
                  onChange={(event) => setEditingLift({ ...editingLift, exercise: event.target.value, error: "" })}
                />
              </label>

              <div style={field}>
                <div style={setGridHeader}>
                  <span>Set</span>
                  <span>Weight ({unitLabel(editingLift.units)})</span>
                  <span>Reps / time</span>
                  <span />
                </div>
                {editingLift.rows.map((row, rowIndex) => (
                  <div key={rowIndex} style={setGridRow}>
                    <span style={setNumber}>{rowIndex + 1}</span>
                    <input
                      inputMode="decimal"
                      placeholder="BW"
                      aria-label={`Set ${rowIndex + 1} weight`}
                      value={row.weight}
                      onChange={(event) => updateEditRow(rowIndex, { weight: event.target.value })}
                      style={setInput}
                    />
                    {row.timed ? (
                      <input
                        placeholder="60s"
                        aria-label={`Set ${rowIndex + 1} time`}
                        value={row.duration}
                        onChange={(event) => updateEditRow(rowIndex, { duration: event.target.value })}
                        style={setInput}
                      />
                    ) : (
                      <input
                        inputMode="numeric"
                        placeholder="reps"
                        aria-label={`Set ${rowIndex + 1} reps`}
                        value={row.reps}
                        onChange={(event) => updateEditRow(rowIndex, { reps: event.target.value })}
                        style={setInput}
                      />
                    )}
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => removeEditRow(rowIndex)}
                      style={removeSetBtn}
                      aria-label={`Remove set ${rowIndex + 1}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button type="button" onClick={addEditRow} style={addSetBtn}>
                  + Add set
                </button>
              </div>

              {editingLift.error && (
                <span style={fieldError} role="alert">
                  {editingLift.error}
                </span>
              )}
            </div>
            <div style={modalFooter}>
              <button type="button" className="danger" onClick={deleteEditingLift} style={smallBtn}>
                Delete lift
              </button>
              <div style={editActions}>
                <button type="button" className="ghost" onClick={() => setEditingLift(null)}>
                  Cancel
                </button>
                <button type="button" className="primary" onClick={saveEditedLift}>
                  Save
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete this lift?"
        message="This lift will be removed from the logged workout. If it is the only lift in that workout, the workout entry will be removed too."
        confirmLabel="Delete lift"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          handleDeleteLift(confirmDelete.sessionId, confirmDelete.liftIndex);
          setConfirmDelete(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteSession)}
        title="Delete this workout?"
        message="This full workout history entry will be permanently removed."
        confirmLabel="Delete workout"
        danger
        onCancel={() => setConfirmDeleteSession(null)}
        onConfirm={() => {
          if (!confirmDeleteSession) return;
          setWorkouts(deleteWorkout(confirmDeleteSession));
          setConfirmDeleteSession(null);
        }}
      />
    </div>
  );
}

function Stat({ label, value, hint, color, icon }) {
  return (
    <div style={statCell}>
      <span style={statLabel}>
        <span style={{ ...iconChip, color, background: tint(color, 0.14) }}>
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
            {icon}
          </svg>
        </span>
        <span style={type.meta}>{label}</span>
      </span>
      <strong style={statValue}>{value}</strong>
      <span style={statHint}>{hint}</span>
    </div>
  );
}

const ICONS = {
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  layers: (
    <>
      <path d="m12 2 10 5-10 5L2 7Z" />
      <path d="m2 17 10 5 10-5M2 12l10 5 10-5" />
    </>
  ),
  dumbbell: <path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11" />,
};

function Chevron({ open }) {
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
      style={{ ...chevron, transform: open ? "rotate(180deg)" : "none" }}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function PencilIcon() {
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
      style={{ color: colors.mutedStrong, flex: "0 0 auto" }}
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

// "4 × 8 @ 185 lb · 6 @ 175 lb": runs of identical sets collapse into one entry.
function summarizeSets(sets, units) {
  const groups = [];
  sets.forEach((set) => {
    const weight = Number(set.weight || 0);
    const duration = String(set.duration || "").trim();
    const work = duration ? formatDuration(duration) : String(Number(set.reps || 0));
    const key = `${weight}|${work}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.count += 1;
    else groups.push({ key, weight, work, count: 1 });
  });
  return groups
    .map(({ weight, work, count }) => {
      const load = weight > 0 ? ` @ ${formatWeight(weight, units)}` : "";
      return `${count > 1 ? `${count} × ` : ""}${work}${load}`;
    })
    .join(" · ");
}

function formatDuration(duration) {
  return /^\d+(\.\d+)?$/.test(duration) ? `${duration}s` : duration;
}

// Weights are typed in the display unit and stored in lb. A row whose weight text is
// unchanged keeps the stored value exactly (83.91 kg must not save back as 184.99 lb).
function toEditRow(set, units) {
  const weight = Number(set.weight || 0);
  const duration = String(set.duration || "").trim();
  return {
    weight: weight > 0 ? formatWeight(weight, units, { unit: false }) : "",
    reps: duration ? "" : String(Number(set.reps || 0) || ""),
    duration: duration ? formatDuration(duration) : "",
    timed: Boolean(duration),
    original: set,
    shownWeight: weight > 0 ? formatWeight(weight, units, { unit: false }) : "",
  };
}

function fromEditRow(row, units) {
  const weightText = row.weight.trim();
  let weight = 0;
  if (row.original && weightText === row.shownWeight) weight = Number(row.original.weight || 0);
  else if (weightText) {
    weight = fromInputValue(weightText, units);
    if (weight === "" || !(weight >= 0)) return null;
  }

  const base = { ...(row.original || {}), weight };
  if (row.timed) {
    const match =
      /^(\d+(?:\.\d+)?)\s*s(?:ec)?$/i.exec(row.duration.trim()) ||
      /^(\d+(?:\.\d+)?|\d+:\d{2})$/.exec(row.duration.trim());
    if (!match) return null;
    return { ...base, reps: 0, duration: match[1] };
  }
  const reps = Number(row.reps.trim());
  if (!Number.isInteger(reps) || reps <= 0) return null;
  delete base.duration;
  return { ...base, reps };
}

function normalizeSessions(workouts) {
  return workouts
    .map((workout, index) => {
      const lifts = getWorkoutItems(workout);
      const date = workout?.date || lifts[0]?.date || null;
      const sets = lifts.reduce((count, lift) => count + getLiftSets(lift).length, 0);
      const volume = lifts.reduce((sum, lift) => sum + calculateLiftVolume(lift), 0);

      return {
        id: getWorkoutId(workout, index),
        date,
        name: workout?.focus || workout?.day || "Workout",
        lifts: lifts.map((lift, liftIndex) => ({ lift, index: liftIndex })),
        allLifts: lifts,
        sets,
        volume,
      };
    })
    .filter((session) => session.lifts.length > 0)
    .reverse();
}

function filterSessions(sessions, search) {
  const query = search.trim().toLowerCase();
  if (!query) return sessions;

  return sessions
    .map((session) => ({
      ...session,
      lifts: session.lifts.filter(({ lift }) =>
        `${session.name} ${getBaseExercise(lift)} ${lift.variation || ""}`.toLowerCase().includes(query),
      ),
    }))
    .filter((session) => session.lifts.length > 0);
}

function formatDate(date) {
  const parsedDate = parseDisplayDate(date);
  if (!parsedDate) return "Unknown date";

  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsedDate);
}

function parseDisplayDate(date) {
  if (!date) return null;
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

const wrap = {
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

const statsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 8,
};

const statCell = {
  display: "grid",
  gap: 2,
  padding: "10px 12px",
  borderRadius: radii.lg,
  background: colors.surface,
  border: `1px solid ${colors.border}`,
  minWidth: 0,
};

const statLabel = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  minWidth: 0,
  marginBottom: 6,
};

const iconChip = {
  width: 28,
  height: 28,
  borderRadius: radii.md,
  display: "grid",
  placeItems: "center",
  flex: "0 0 auto",
};

const statValue = {
  ...type.number,
  color: colors.text,
  fontSize: 22,
  fontWeight: 650,
  lineHeight: 1.2,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const statHint = {
  color: colors.mutedStrong,
  fontSize: 12,
};

const sectionHeader = {
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
  gap: 12,
};

const emptyState = {
  display: "grid",
  justifyItems: "center",
  gap: 12,
  padding: "28px 16px",
  color: colors.muted,
  textAlign: "center",
};

const sessionList = {
  ...card,
  padding: 0,
  overflow: "hidden",
};

const sessionItem = {
  borderTop: `1px solid ${colors.borderSoft}`,
};

const sessionSummary = {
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

const sessionInfo = {
  flex: 1,
  minWidth: 0,
};

const sessionBar = {
  maxWidth: 160,
  marginTop: 8,
};

const sessionName = {
  margin: 0,
  color: colors.text,
  fontSize: 15,
  fontWeight: 550,
};

const metaLine = {
  ...type.meta,
  ...type.number,
  margin: "2px 0 0",
};

const summaryRight = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  flex: "0 0 auto",
  color: colors.muted,
};

const chevron = {
  flex: "0 0 auto",
  transition: "transform 160ms ease",
};

const sessionVolume = {
  ...type.number,
  color: colors.textSoft,
  fontSize: 14,
  fontWeight: 500,
  whiteSpace: "nowrap",
};

const sessionDetails = {
  display: "grid",
  padding: "0 16px",
  background: colors.surfaceSoft,
  borderTop: `1px solid ${colors.borderSoft}`,
};

const liftMain = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  flex: 1,
  minWidth: 0,
};

const liftName = {
  color: colors.textSoft,
  fontSize: 14,
  fontWeight: 550,
};

const liftVolume = {
  ...type.number,
  color: colors.muted,
  fontSize: 13,
  whiteSpace: "nowrap",
};

const sessionActions = {
  display: "flex",
  justifyContent: "flex-end",
  padding: "12px 0",
};

const smallBtn = {
  minHeight: 34,
  padding: "7px 12px",
  fontSize: 13,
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

const modalHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  padding: "14px 14px 0 18px",
};

const closeBtn = {
  width: 34,
  height: 34,
  padding: 0,
};

const field = {
  display: "grid",
  gap: 6,
};

const fieldLabel = {
  color: colors.textSoft,
  fontSize: 13,
  fontWeight: 500,
};

const fieldHint = {
  ...type.meta,
  fontSize: 12,
};

const fieldError = {
  ...fieldHint,
  color: colors.danger,
};

const liftRow = {
  width: "100%",
  border: 0,
  borderRadius: 0,
  borderBottom: `1px solid ${colors.borderSoft}`,
  background: "transparent",
  padding: "11px 0",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  textAlign: "left",
  fontWeight: 400,
};

const setSummary = {
  ...type.meta,
  margin: "2px 0 0",
  overflowWrap: "anywhere",
};

// Header and footer stay put; only the set rows scroll, so the window never outgrows the screen.
const modalPanel = {
  width: "min(440px, 100%)",
  maxHeight: "min(88dvh, 720px)",
  display: "flex",
  flexDirection: "column",
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  boxShadow: `0 24px 60px ${colors.shadow}`,
  outline: "none",
};

const modalBody = {
  display: "grid",
  gap: 14,
  padding: "14px 18px",
  overflowY: "auto",
  overscrollBehavior: "contain",
  minHeight: 0,
};

const modalFooter = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 8,
  padding: "12px 18px 16px",
  borderTop: `1px solid ${colors.borderSoft}`,
};

const editActions = {
  display: "flex",
  gap: 8,
};

const setGridColumns = "24px minmax(0, 1fr) minmax(0, 1fr) 34px";

const setGridHeader = {
  ...type.meta,
  fontSize: 12,
  display: "grid",
  gridTemplateColumns: setGridColumns,
  gap: 8,
};

const setGridRow = {
  display: "grid",
  gridTemplateColumns: setGridColumns,
  gap: 8,
  alignItems: "center",
};

const setNumber = {
  color: colors.mutedStrong,
  fontSize: 13,
  textAlign: "center",
};

const setInput = {
  textAlign: "center",
  padding: "9px 6px",
};

const removeSetBtn = {
  width: 34,
  height: 34,
  padding: 0,
};

const addSetBtn = {
  width: "100%",
  marginTop: 2,
};
