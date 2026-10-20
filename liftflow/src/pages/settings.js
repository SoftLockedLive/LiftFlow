import { useRef, useState } from "react";
import { ColorModeSetting } from "../components/ColorMode";
import ConfirmDialog from "../components/ConfirmDialog";
import { downloadBackup, importBackup, STORAGE_PREFIX } from "../lib/backup";
import { feedbackMailto, SUPPORT_EMAIL } from "../lib/feedback";
import { getProfile, saveProfile } from "../lib/profile";
import { colors, radii, tint, type } from "../lib/theme";
import { normalizeUnits, UNITS_EVENT, useUnits } from "../lib/units";

export default function Settings() {
  const fileRef = useRef(null);
  const [status, setStatus] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const units = useUnits();

  // Weights are stored in lb, so switching only changes how they're shown and typed.
  function changeUnits(value) {
    saveProfile({ ...getProfile(), units: normalizeUnits(value) });
    window.dispatchEvent(new Event(UNITS_EVENT));
  }

  function showStatus(message) {
    setStatus(message);
    window.setTimeout(() => setStatus(""), 2600);
  }

  function exportData() {
    if (typeof window === "undefined") return;
    downloadBackup();
    showStatus("Backup exported");
  }

  async function importData(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const imported = importBackup(JSON.parse(text));
      if (!imported) {
        showStatus("No LiftFlow data found");
        return;
      }

      // Pages read storage when they open, so only the header (already on screen) needs telling;
      // importBackup does that.
      showStatus("Backup imported");
    } catch {
      showStatus("Import failed. Check the backup file.");
    }
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      showStatus("Email address copied");
    } catch {
      showStatus(`Couldn't copy. The address is ${SUPPORT_EMAIL}`);
    }
  }

  function resetData() {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(STORAGE_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
    // The header avatar still shows the old name and photo until told to reload the profile.
    window.dispatchEvent(new Event("liftflow-profile-updated"));
    setConfirmReset(false);
    showStatus("LiftFlow data reset");
  }

  return (
    <section style={wrap}>
      <header style={header}>
        <h1 style={type.pageTitle}>Settings</h1>
      </header>

      {status && (
        <div style={notice} role="status">
          {status}
        </div>
      )}

      <section style={card}>
        <div>
          <SectionTitle color={colors.violet} icon={<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />}>
            Appearance
          </SectionTitle>
          <p style={copy}>Dark, light, or System to follow your device.</p>
        </div>
        <ColorModeSetting />
        <div style={unitsRow}>
          <span style={unitsLabel}>Weights in</span>
          <div style={unitToggle} role="group" aria-label="Units">
            {[
              ["lbs", "Pounds (lb)"],
              ["kg", "Kilograms (kg)"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={units === value}
                onClick={() => changeUnits(value)}
                style={{ ...unitOption, ...(units === value ? unitOptionOn : {}) }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section style={card}>
        <div>
          <SectionTitle
            color={colors.brand}
            icon={<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />}
          >
            Data backup
          </SectionTitle>
          <p style={copy}>
            Export your local LiftFlow data before changing phones, clearing browser storage, or testing big edits.
          </p>
        </div>
        <div style={actions}>
          <button type="button" className="primary" onClick={exportData} style={actionBtn}>
            Export data
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} style={actionBtn}>
            Import data
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={importData} style={hiddenInput} />
        </div>
      </section>

      <section style={card}>
        <div>
          <SectionTitle
            color={colors.success}
            icon={<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />}
          >
            Feedback
          </SectionTitle>
          <p style={copy}>Found a bug or have an idea? Send it to us by email.</p>
        </div>
        <div style={actions}>
          <button type="button" onClick={() => (window.location.href = feedbackMailto("bug"))} style={actionBtn}>
            Report a bug
          </button>
          <button type="button" onClick={() => (window.location.href = feedbackMailto("idea"))} style={actionBtn}>
            Suggest a feature
          </button>
        </div>
        {/* For devices with no mail app set up, where the buttons above do nothing. */}
        <div style={emailRow}>
          <span style={emailText}>{SUPPORT_EMAIL}</span>
          <button type="button" className="ghost" onClick={copyEmail} style={copyBtn}>
            Copy
          </button>
        </div>
      </section>

      <section style={card}>
        <div>
          <SectionTitle
            color={colors.danger}
            icon={<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" />}
          >
            Reset
          </SectionTitle>
          <p style={copy}>
            Clear only LiftFlow data stored on this device. This does not touch anything outside the app.
          </p>
        </div>
        <div>
          <button type="button" className="danger" onClick={() => setConfirmReset(true)}>
            Reset app data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset LiftFlow?"
        message="This removes your local workouts, plan, PRs, notes, and settings from this device."
        confirmLabel="Reset"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={resetData}
      />
    </section>
  );
}

function SectionTitle({ color, icon, children }) {
  return (
    <div style={titleRow}>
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
      <h2 style={type.sectionTitle}>{children}</h2>
    </div>
  );
}

const titleRow = {
  display: "flex",
  alignItems: "center",
  gap: 10,
};

const iconChip = {
  width: 28,
  height: 28,
  borderRadius: radii.md,
  display: "grid",
  placeItems: "center",
  flex: "0 0 auto",
};

const wrap = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: 16,
};

const header = {
  padding: "8px 0 4px",
};

const notice = {
  border: `1px solid ${tint(colors.brand, 0.3)}`,
  borderRadius: radii.lg,
  background: tint(colors.brand, 0.08),
  color: colors.brand,
  padding: "10px 14px",
  fontSize: 14,
  fontWeight: 500,
};

const card = {
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 16,
  display: "grid",
  gap: 14,
};

const copy = {
  ...type.body,
  color: colors.muted,
  margin: "6px 0 0",
};

const actions = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  maxWidth: 440,
  gap: 8,
};

const actionBtn = {
  width: "100%",
};

const emailRow = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  maxWidth: 440,
  marginTop: -4,
};

const emailText = {
  ...type.meta,
  minWidth: 0,
  overflowWrap: "anywhere",
};

const copyBtn = {
  flex: "0 0 auto",
  padding: "6px 10px",
  fontSize: 13,
};

const unitsRow = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  flexWrap: "wrap",
  maxWidth: 460,
  paddingTop: 12,
  borderTop: `1px solid ${colors.borderSoft}`,
};

const unitsLabel = {
  color: colors.textSoft,
  fontSize: 14,
  fontWeight: 550,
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
  minHeight: 34,
  padding: "6px 12px",
  border: 0,
  borderRadius: radii.sm,
  background: "transparent",
  color: colors.muted,
  fontSize: 13,
};

const unitOptionOn = {
  background: tint(colors.brand, 0.14),
  color: colors.brand,
  fontWeight: 650,
};

const hiddenInput = {
  display: "none",
};
