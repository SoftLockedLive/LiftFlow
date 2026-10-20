import { useEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import { MuscleDot } from "../components/MuscleBar";
import { deleteManualPR, getManualPRs, upsertManualPR } from "../lib/manualPRs";
import { buildPRRecords } from "../lib/prRecords";
import { getWorkouts } from "../lib/workoutStorage";
import { MUSCLE_GROUPS } from "../lib/muscleGroups";
import { colors, radii, tint, type } from "../lib/theme";
import { formatWeight, fromDisplay, toInputValue, unitLabel, useUnits } from "../lib/units";

const EMPTY_FORM = { id: "", exercise: "", weight: "", reps: "", original: null };
// Few records fit on screen without a search box.
const SEARCH_AFTER = 8;

export default function PRs() {
  const [workouts, setWorkouts] = useState([]);
  const [manualPrs, setManualPrs] = useState([]);
  // form.weight is the typed display-unit text; `original` remembers the stored lb
  // value being edited so an untouched weight saves back exactly.
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [openGroups, setOpenGroups] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const units = useUnits();
  const formRef = useRef(null);
  const exerciseInputRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setWorkouts(getWorkouts());
      setManualPrs(getManualPRs());
      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const prs = useMemo(() => buildPRRecords(workouts, manualPrs), [workouts, manualPrs]);
  const groupedPrs = useMemo(() => groupPRs(prs, search), [prs, search]);

  function savePR() {
    if (!form.exercise.trim() || !form.weight) return;

    const original = form.original;
    const weight =
      original && original.units === units && original.text === form.weight
        ? original.weight
        : fromDisplay(form.weight, units);
    // A zero or negative weight would be stored but never shown as a record.
    if (!(weight > 0)) return;
    setManualPrs(upsertManualPR({ id: form.id, exercise: form.exercise, weight, reps: form.reps }));
    closeForm();
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  function editPR(pr) {
    const text = toInputValue(pr.weight, units);
    setForm({
      id: pr.manualId || "",
      exercise: pr.exercise,
      weight: text,
      reps: pr.reps === "" || pr.reps === undefined ? "" : String(pr.reps),
      original: { weight: Number(pr.weight || 0), text, units },
    });
    setFormOpen(true);
    // The form opens above the list; bring it into view so Edit visibly does something on a phone.
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      exerciseInputRef.current?.focus({ preventScroll: true });
    }, 0);
  }

  // Saved data loads after mount; render nothing until then so the page never flashes its empty state.
  if (!loaded) return <div style={wrap} />;

  return (
    <div style={wrap}>
      <header style={pageHeader}>
        <div>
          <p style={type.eyebrow}>Personal records</p>
          <h1 style={type.pageTitle}>PRs</h1>
        </div>
        {!formOpen && (
          <button
            type="button"
            onClick={() => {
              setFormOpen(true);
              window.setTimeout(() => exerciseInputRef.current?.focus(), 0);
            }}
          >
            + Add a PR
          </button>
        )}
      </header>

      {formOpen && (
        <section ref={formRef} style={formCard}>
          <div style={{ display: "grid", gap: 4 }}>
            <h2 style={type.sectionTitle}>{form.id ? "Edit PR" : "Add a PR"}</h2>
            <p style={formNote}>For a PR you hit but didn&apos;t log. It counts until you log something heavier.</p>
          </div>
          <label style={field}>
            <span style={fieldLabel}>Exercise</span>
            <input
              ref={exerciseInputRef}
              placeholder="e.g. Bench Press"
              value={form.exercise}
              onChange={(event) => setForm({ ...form, exercise: event.target.value })}
            />
          </label>
          <div style={fieldRow}>
            <label style={field}>
              <span style={fieldLabel}>Weight ({unitLabel(units)})</span>
              <input
                type="number"
                inputMode="decimal"
                placeholder={units === "kg" ? "e.g. 100" : "e.g. 225"}
                value={form.weight}
                onChange={(event) => setForm({ ...form, weight: event.target.value })}
              />
            </label>
            <label style={field}>
              <span style={fieldLabel}>Reps</span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="e.g. 5"
                value={form.reps}
                onChange={(event) => setForm({ ...form, reps: event.target.value })}
              />
            </label>
          </div>
          <div style={formActions}>
            <button type="button" onClick={closeForm} style={fullButton}>
              Cancel
            </button>
            <button type="button" className="primary" onClick={savePR} style={fullButton}>
              {form.id ? "Save PR" : "Add PR"}
            </button>
          </div>
        </section>
      )}

      <section style={{ display: "grid", gap: 10 }}>
        {prs.length > SEARCH_AFTER && (
          <input
            aria-label="Search PRs"
            placeholder="Search PRs"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}

        {prs.length === 0 ? (
          <div style={{ ...card, ...emptyState }}>No PRs yet. Your best sets show up here as you log workouts.</div>
        ) : groupedPrs.length === 0 ? (
          <div style={{ ...card, ...emptyState }}>No PRs match your search.</div>
        ) : (
          <div style={groupList}>
            {groupedPrs.map((group, groupIndex) => {
              // Groups start open: the records are what this page is for.
              const expanded = openGroups[group.id] !== false;

              return (
                <section key={group.id} style={{ ...groupItem, ...(groupIndex === 0 ? { borderTop: 0 } : {}) }}>
                  <button
                    type="button"
                    onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !expanded }))}
                    style={groupHeader}
                    aria-expanded={expanded}
                  >
                    <span style={groupName}>
                      <MuscleDot color={group.color} />
                      {group.label}
                    </span>
                    <span style={groupRight}>
                      <span style={countBadge}>{group.items.length}</span>
                      <Chevron open={expanded} />
                    </span>
                  </button>

                  {expanded && (
                    <div style={groupRows}>
                      {group.items.map((pr, prIndex) => (
                        <article key={pr.exercise} style={{ ...prRow, ...(prIndex === 0 ? { borderTop: 0 } : {}) }}>
                          <div style={{ minWidth: 0 }}>
                            <h3 style={prName}>{pr.exercise}</h3>
                            <p style={prValue}>
                              {formatWeight(pr.weight, units)}
                              {pr.reps ? <span style={prReps}> × {pr.reps} reps</span> : null}
                            </p>
                            <p style={prSource}>
                              <span style={pr.source === "manual" ? manualTag : loggedTag}>
                                {pr.source === "manual" ? "Manual" : "Logged"}
                              </span>
                              {formatSourceDate(pr.date)}
                            </p>
                          </div>
                          <div style={actions}>
                            <button type="button" className="ghost" onClick={() => editPR(pr)} style={editBtn}>
                              Edit
                            </button>
                            {pr.manualId && (
                              <button
                                type="button"
                                className="danger"
                                onClick={() => setConfirmDeleteId(pr.manualId)}
                                style={smallBtn}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete this PR?"
        message="This manual PR will be removed. Your best logged set for this lift becomes the PR again."
        confirmLabel="Delete PR"
        danger
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (!confirmDeleteId) return;
          setManualPrs(deleteManualPR(confirmDeleteId));
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
}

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

function formatSourceDate(date) {
  return date
    ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(date))
    : "";
}

function groupPRs(prs, search) {
  const query = search.trim().toLowerCase();
  const visible = query ? prs.filter((pr) => pr.exercise.toLowerCase().includes(query)) : prs;

  return MUSCLE_GROUPS.map((group) => ({
    ...group,
    items: visible.filter((pr) => (pr.muscleGroup || "other") === group.id),
  })).filter((group) => group.items.length > 0);
}

const wrap = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: 16,
};

const pageHeader = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: 12,
  padding: "8px 0 4px",
};

const card = {
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 16,
};

const formCard = {
  ...card,
  display: "grid",
  gap: 14,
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

const fieldRow = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 10,
};

const fullButton = {
  width: "100%",
  padding: "12px 16px",
  marginTop: 2,
};

const formActions = {
  display: "flex",
  gap: 10,
};

const emptyState = {
  padding: "28px 16px",
  color: colors.muted,
  textAlign: "center",
};

const groupList = {
  ...card,
  padding: 0,
  overflow: "hidden",
};

const groupItem = {
  borderTop: `1px solid ${colors.borderSoft}`,
};

const groupHeader = {
  width: "100%",
  border: 0,
  borderRadius: 0,
  background: "transparent",
  padding: "13px 16px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  textAlign: "left",
};

const groupName = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  minWidth: 0,
  color: colors.text,
  fontSize: 15,
  fontWeight: 550,
};

const groupRight = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  color: colors.muted,
};

const countBadge = {
  ...type.number,
  padding: "3px 8px",
  borderRadius: radii.pill,
  background: colors.surfaceRaised,
  color: colors.textSoft,
  fontSize: 12,
  fontWeight: 500,
};

const chevron = {
  flex: "0 0 auto",
  transition: "transform 160ms ease",
};

const groupRows = {
  display: "grid",
  padding: "0 16px",
  background: colors.surfaceSoft,
  borderTop: `1px solid ${colors.borderSoft}`,
};

const prRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  padding: "10px 0",
  borderTop: `1px solid ${colors.borderSoft}`,
};

const prName = {
  margin: 0,
  color: colors.textSoft,
  fontSize: 14,
  fontWeight: 550,
};

const prValue = {
  ...type.number,
  margin: "2px 0 0",
  color: colors.accent,
  fontSize: 15,
  fontWeight: 600,
};

const prReps = {
  color: colors.muted,
  fontSize: 13,
  fontWeight: 400,
};

const actions = {
  display: "flex",
  gap: 6,
  flex: "0 0 auto",
};

const smallBtn = {
  minHeight: 34,
  padding: "7px 12px",
  fontSize: 13,
};

const editBtn = {
  ...smallBtn,
  color: colors.brand,
};

const formNote = {
  ...type.meta,
  margin: 0,
};

const prSource = {
  ...type.meta,
  ...type.number,
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
  margin: "6px 0 0",
  fontSize: 12,
};

const sourceTag = {
  padding: "2px 8px",
  borderRadius: radii.pill,
  fontSize: 12,
  fontWeight: 550,
  lineHeight: 1.3,
};

const manualTag = {
  ...sourceTag,
  color: colors.brand,
  background: tint(colors.brand, 0.12),
};

const loggedTag = {
  ...sourceTag,
  color: colors.textSoft,
  background: colors.surfaceRaised,
};
