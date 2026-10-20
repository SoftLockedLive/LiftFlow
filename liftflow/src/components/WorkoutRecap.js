import { useState } from "react";
import { useRouter } from "next/router";
import { addNote, NOTE_LEVELS } from "../lib/notes";
import { colors, radii, tint, type } from "../lib/theme";
import { displayNumber, formatVolume, formatWeight, unitLabel } from "../lib/units";

export const RECAP_KEY = "liftflow_last_workout_recap";

// The last finished workout, saved by the Workout page, until it's dismissed.
export function getWorkoutRecap() {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(RECAP_KEY) || "null");
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function saveRecap(recap) {
  if (recap) localStorage.setItem(RECAP_KEY, JSON.stringify(recap));
  else localStorage.removeItem(RECAP_KEY);
}

// Home's card after finishing a workout: what was logged, any new PRs, and a one-tap "how did
// it go?" that saves a note for the session.
export default function WorkoutRecap({ recap, units, onChange }) {
  const router = useRouter();
  const [noteId, setNoteId] = useState(recap.noteId || "");
  const prs = getRecapPrs(recap);
  const repPrs = getRecapRepPrs(recap, prs);
  const rated = NOTE_LEVELS.find((level) => level.id === recap.rating);

  function rate(level) {
    const notes = addNote({ level: level.id, lift: recap.focus || "", text: "" });
    const next = { ...recap, rating: level.id, noteId: notes[0]?.id || "" };
    saveRecap(next);
    setNoteId(next.noteId);
    onChange(next);
  }

  function dismiss() {
    saveRecap(null);
    onChange(null);
  }

  const stats = [
    `${recap.lifts || 0} lift${recap.lifts === 1 ? "" : "s"}`,
    `${recap.sets || 0} set${recap.sets === 1 ? "" : "s"}`,
    `${formatVolume(Number(recap.volume || 0), units)}`,
  ];

  return (
    <section style={card} aria-label="Workout saved">
      <div style={top}>
        <div style={{ minWidth: 0 }}>
          <p style={{ ...type.eyebrow, color: colors.success }}>Workout saved</p>
          <h2 style={title}>{recap.focus}</h2>
          <p style={statLine}>{stats.join(" · ")}</p>
        </div>
        <button type="button" className="ghost" onClick={dismiss} style={closeBtn} aria-label="Dismiss recap">
          ✕
        </button>
      </div>

      {prs.length + repPrs.length > 0 && (
        <ul style={prList} aria-label="New PRs">
          {prs.map((pr) => (
            <li key={pr.exercise} style={prRow}>
              <span style={prExercise}>🏆 {pr.exercise}</span>
              <span style={prSet}>
                <span style={prWeight}>{formatWeight(pr.weight, units)}</span> × {pr.reps}
              </span>
            </li>
          ))}
          {repPrs.map((pr) => (
            <li key={`rep-${pr.exercise}`} style={prRow}>
              <span style={prExercise}>
                🏆 {pr.exercise}
                <span style={repPrNote}>
                  Rep PR · est. 1RM {displayNumber(pr.e1rm, units, 0)} {unitLabel(units)}
                </span>
              </span>
              <span style={prSet}>
                <span style={prWeight}>{formatWeight(pr.weight, units)}</span> × {pr.reps}
              </span>
            </li>
          ))}
        </ul>
      )}

      {rated ? (
        <p style={ratedLine}>
          <span>
            {rated.emoji} Saved as {rated.label}
          </span>
          <button
            type="button"
            className="ghost"
            onClick={() => router.push(noteId ? `/notes?edit=${encodeURIComponent(noteId)}` : "/notes")}
            style={linkBtn}
          >
            Add details
          </button>
        </p>
      ) : (
        <div style={rateBlock}>
          <span style={rateLabel}>How did it go?</span>
          <div style={rateRow} role="group" aria-label="How did it go?">
            {NOTE_LEVELS.map((level) => (
              <button
                key={level.id}
                type="button"
                onClick={() => rate(level)}
                style={rateBtn}
                aria-label={level.label}
                title={level.label}
              >
                <span aria-hidden="true">{level.emoji}</span>
                <span style={rateText}>{level.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// One row per exercise (older recaps could list a lift twice), keeping the heaviest set.
function getRecapPrs(recap) {
  const best = new Map();
  (Array.isArray(recap?.prs) ? recap.prs : []).forEach((pr) => {
    const exercise = String(pr?.exercise || "").trim();
    if (!exercise) return;
    const weight = Number(pr.weight) || 0;
    const reps = Number(pr.reps) || 0;
    const current = best.get(exercise);
    if (!current || weight > current.weight || (weight === current.weight && reps > current.reps)) {
      best.set(exercise, { exercise, weight, reps });
    }
  });
  return [...best.values()];
}

// Rep PRs (best estimated 1RM) for lifts that didn't also set a weight PR.
function getRecapRepPrs(recap, weightPrs) {
  const skip = new Set(weightPrs.map((pr) => pr.exercise));
  return (Array.isArray(recap?.repPrs) ? recap.repPrs : []).filter(
    (pr) => pr?.exercise && !skip.has(pr.exercise) && Number(pr.weight) > 0 && Number(pr.reps) > 0,
  );
}

const card = {
  border: `1px solid ${tint(colors.success, 0.35)}`,
  borderRadius: radii.xl,
  background: `linear-gradient(135deg, ${tint(colors.success, 0.1)}, ${tint(colors.success, 0.02)} 60%), ${colors.surface}`,
  padding: 16,
  display: "grid",
  gap: 12,
};

const top = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
};

const title = {
  ...type.sectionTitle,
  fontSize: 19,
  marginTop: 4,
  overflowWrap: "anywhere",
};

const statLine = {
  ...type.meta,
  ...type.number,
  margin: "2px 0 0",
};

const closeBtn = {
  width: 32,
  height: 32,
  padding: 0,
  flex: "0 0 auto",
};

const prList = {
  listStyle: "none",
  margin: 0,
  padding: "4px 12px",
  borderRadius: radii.lg,
  border: `1px solid ${tint(colors.accent, 0.25)}`,
  background: tint(colors.accent, 0.06),
};

const prRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: 12,
  padding: "6px 0",
};

const prExercise = {
  ...type.body,
  color: colors.text,
  minWidth: 0,
  overflowWrap: "anywhere",
};

const repPrNote = {
  display: "block",
  color: colors.muted,
  fontSize: 12,
};

const prSet = {
  ...type.body,
  ...type.number,
  flex: "0 0 auto",
  whiteSpace: "nowrap",
};

const prWeight = {
  color: colors.accent,
  fontWeight: 600,
};

const rateBlock = {
  display: "grid",
  gap: 6,
};

const rateLabel = {
  color: colors.textSoft,
  fontSize: 13,
  fontWeight: 550,
};

const rateRow = {
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  gap: 6,
};

const rateBtn = {
  display: "grid",
  justifyItems: "center",
  gap: 2,
  padding: "8px 2px",
  fontSize: 18,
  lineHeight: 1,
  background: colors.surfaceSoft,
};

const rateText = {
  color: colors.muted,
  fontSize: 11,
  fontWeight: 550,
  whiteSpace: "nowrap",
};

const ratedLine = {
  ...type.body,
  margin: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
};

const linkBtn = {
  padding: "6px 10px",
  fontSize: 13,
  color: colors.brand,
};
