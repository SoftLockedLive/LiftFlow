import { useState } from "react";
import { useDialogFocus } from "./ConfirmDialog";
import { BARS, calculatePlates, PLATES } from "../lib/plates";
import { colors, radii, tint, type } from "../lib/theme";
import { unitLabel } from "../lib/units";

// Plate colors follow common bumper colors, so the picture matches the gym floor.
const PLATE_STYLE = {
  lbs: {
    45: { color: "#60a5fa", height: 100 },
    35: { color: "#facc15", height: 90 },
    25: { color: "#4ade80", height: 80 },
    10: { color: "#f87171", height: 62 },
    5: { color: "#e5e7eb", height: 50 },
    2.5: { color: "#9ca3af", height: 40 },
  },
  kg: {
    25: { color: "#f87171", height: 100 },
    20: { color: "#60a5fa", height: 100 },
    15: { color: "#facc15", height: 90 },
    10: { color: "#4ade80", height: 80 },
    5: { color: "#e5e7eb", height: 62 },
    2.5: { color: "#f87171", height: 50 },
    1.25: { color: "#9ca3af", height: 40 },
  },
};

// `weight` and `bar` are in `units` (the coach's numbers), not stored lb.
export default function PlateCalculator({ exercise, weight, bar, units, onClose }) {
  const unitKey = units === "kg" ? "kg" : "lbs";
  const label = unitLabel(units);
  const [text, setText] = useState(weight > 0 ? String(weight) : "");
  const bars = BARS[unitKey].includes(bar) || !(bar > 0) ? BARS[unitKey] : [bar, ...BARS[unitKey]];
  const [barWeight, setBarWeight] = useState(bar > 0 ? bar : BARS[unitKey][0]);
  const dialogProps = useDialogFocus(true, onClose);

  const total = Number(String(text).replace(",", "."));
  const result = calculatePlates(total, barWeight, unitKey);
  const styles = PLATE_STYLE[unitKey];

  return (
    <div style={overlay} onClick={onClose}>
      <section
        {...dialogProps}
        style={panel}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plate-calc-title"
      >
        <div style={head}>
          <div style={{ minWidth: 0 }}>
            <p style={type.eyebrow}>{exercise}</p>
            <h2 id="plate-calc-title" style={title}>
              Plate math
            </h2>
          </div>
          <button type="button" className="ghost" onClick={onClose} style={closeBtn} aria-label="Close">
            ✕
          </button>
        </div>

        <label style={field}>
          <span style={fieldLabel}>Total weight</span>
          <span style={inputWrap}>
            <input
              data-autofocus
              inputMode="decimal"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={`e.g. ${unitKey === "kg" ? 100 : 225}`}
              style={input}
            />
            <span style={inputUnit}>{label}</span>
          </span>
        </label>

        <div style={field}>
          <span style={fieldLabel}>Bar</span>
          <div style={chips} role="group" aria-label="Bar weight">
            {bars.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={barWeight === option}
                onClick={() => setBarWeight(option)}
                style={{ ...chip, ...(barWeight === option ? chipOn : {}) }}
              >
                {option} {label}
              </button>
            ))}
          </div>
        </div>

        <div style={picture} aria-hidden="true">
          <span style={sleeveEnd} />
          <span style={collar} />
          {result.perSide.map((plate, index) => (
            <span
              key={index}
              style={{
                ...plateBlock,
                height: `${styles[plate].height}%`,
                background: styles[plate].color,
              }}
            />
          ))}
          <span style={sleeve} />
        </div>

        <div style={summary} role="status">
          {result.status === "empty" && <span style={muted}>Enter a weight.</span>}
          {result.status === "under-bar" && (
            <span style={muted}>
              Lighter than the {result.bar} {label} bar.
            </span>
          )}
          {(result.status === "exact" || result.status === "remainder") && (
            <>
              <strong style={summaryMain}>
                {result.perSide.length ? `Each side: ${result.perSide.join(" + ")}` : "Just the bar"}
              </strong>
              {result.status === "remainder" && (
                <span style={warn}>
                  Standard plates make {result.loaded} {label}, {result.remainder} {label} short.
                </span>
              )}
            </>
          )}
        </div>

        <div style={legend}>
          {PLATES[unitKey].map((plate) => (
            <span key={plate} style={legendItem}>
              <span style={{ ...legendSwatch, background: styles[plate].color }} />
              {plate}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

const overlay = {
  position: "fixed",
  inset: 0,
  zIndex: 230,
  background: colors.overlay,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
};

const panel = {
  width: "min(420px, 100%)",
  maxHeight: "88dvh",
  overflowY: "auto",
  display: "grid",
  gap: 16,
  padding: 18,
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  boxShadow: `0 24px 60px ${colors.shadow}`,
  outline: "none",
};

const head = { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 };
const title = { ...type.pageTitle, fontSize: 22, marginTop: 4 };
const closeBtn = { flex: "0 0 auto", width: 34, height: 34, padding: 0 };
const field = { display: "grid", gap: 6 };
const fieldLabel = { ...type.meta, fontWeight: 550 };
const inputWrap = { position: "relative", display: "block" };
const input = { ...type.number, paddingRight: 44, fontSize: 18, fontWeight: 600 };
const inputUnit = {
  position: "absolute",
  right: 12,
  top: "50%",
  transform: "translateY(-50%)",
  color: colors.muted,
  fontSize: 14,
  pointerEvents: "none",
};
const chips = { display: "flex", gap: 6, flexWrap: "wrap" };
const chip = {
  ...type.number,
  padding: "6px 12px",
  borderRadius: radii.pill,
  background: colors.surfaceRaised,
  color: colors.muted,
  fontSize: 13,
  fontWeight: 550,
};
const chipOn = { color: colors.brand, borderColor: tint(colors.brand, 0.45), background: tint(colors.brand, 0.12) };
const picture = {
  height: 120,
  display: "flex",
  alignItems: "center",
  gap: 3,
  padding: "0 12px",
  borderRadius: radii.lg,
  background: colors.surfaceSoft,
  border: `1px solid ${colors.borderSoft}`,
  overflow: "hidden",
};
const sleeveEnd = { flex: "0 0 auto", width: 18, height: 10, borderRadius: 3, background: "#4b5563" };
const collar = { flex: "0 0 auto", width: 8, height: 26, borderRadius: 3, background: "#6b7280" };
// The faint edge keeps the light plates visible on the light theme.
const plateBlock = {
  flex: "0 0 auto",
  width: 14,
  maxHeight: "88%",
  borderRadius: 4,
  boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.14)",
};
const sleeve = { flex: "1 1 auto", minWidth: 16, height: 8, borderRadius: 3, background: "#6b7280" };
const summary = { display: "grid", gap: 4, minHeight: 24 };
const summaryMain = { ...type.number, color: colors.text, fontSize: 17, fontWeight: 650 };
const muted = { ...type.meta };
const warn = { ...type.meta, color: colors.warning };
const legend = { display: "flex", flexWrap: "wrap", gap: "6px 12px" };
const legendItem = { ...type.meta, ...type.number, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 };
const legendSwatch = { width: 10, height: 10, borderRadius: 3, boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.14)" };
