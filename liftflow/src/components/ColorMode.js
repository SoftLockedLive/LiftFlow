import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/router";
import { useDialogFocus } from "./ConfirmDialog";
import { applyColorMode, COLOR_MODE_EVENT, getColorMode, resolveColorMode, saveColorMode } from "../lib/colorMode";
import { shouldShowOnboarding } from "../lib/onboarding";
import { colors, radii, tint, type } from "../lib/theme";

const OPTIONS = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "system", label: "System" },
];

// Fixed colors for the little previews, so each one shows its own theme whatever is active.
const PREVIEW = {
  dark: { bg: "#0a0b0d", surface: "#131518", border: "#262a30", text: "#f2f4f7", line: "#3a3f47", brand: "#3db8f5" },
  light: { bg: "#f4f5f7", surface: "#ffffff", border: "#dadee4", text: "#111418", line: "#d3d8de", brand: "#0a7fc2" },
};

// Mounted once in _app. Keeps "System" in step with the OS setting, and on the first
// visit asks which theme to use. Brand-new users opening Home are asked in its
// "Set up LiftFlow" dialog instead, so they don't get two welcome dialogs.
export default function ColorModeManager() {
  const router = useRouter();
  const [firstRun, setFirstRun] = useState(false);

  useEffect(() => {
    const ask = () => getColorMode() === null && !(router.pathname === "/" && shouldShowOnboarding());
    const timer = window.setTimeout(() => setFirstRun(ask()), 0);
    const query = window.matchMedia?.("(prefers-color-scheme: light)");
    const follow = () => {
      const mode = getColorMode();
      if (mode === null || mode === "system") applyColorMode(mode);
    };
    query?.addEventListener?.("change", follow);
    return () => {
      window.clearTimeout(timer);
      query?.removeEventListener?.("change", follow);
    };
    // Only on the page the app opened on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!firstRun) return null;
  return <FirstRunDialog onDone={() => setFirstRun(false)} />;
}

function FirstRunDialog({ onDone }) {
  // Start on what the device prefers, which is also what's on screen right now.
  const [mode, setMode] = useState(() => resolveColorMode(null));

  function pick(next) {
    setMode(next);
    applyColorMode(next);
  }

  function finish() {
    saveColorMode(mode);
    onDone();
  }

  const dialogProps = useDialogFocus(true, finish);

  return (
    <div style={overlay}>
      <section
        {...dialogProps}
        style={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="color-mode-title"
        aria-describedby="color-mode-copy"
      >
        <Image src="/icons/icon-192.png" alt="" width={44} height={44} priority style={logo} />
        <h2 id="color-mode-title" style={titleStyle}>
          Welcome to LiftFlow
        </h2>
        <p id="color-mode-copy" style={copy}>
          Pick how the app looks. You can change this any time in Settings.
        </p>
        <ColorModeChoices value={mode} onChange={pick} />
        <button type="button" className="primary" onClick={finish} style={continueButton}>
          Continue
        </button>
      </section>
    </div>
  );
}

// The Settings control: shows the saved choice and saves on tap.
export function ColorModeSetting() {
  const [mode, setMode] = useState(null);

  useEffect(() => {
    const load = () => setMode(getColorMode() || "system");
    const timer = window.setTimeout(load, 0);
    window.addEventListener(COLOR_MODE_EVENT, load);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(COLOR_MODE_EVENT, load);
    };
  }, []);

  return <ColorModeChoices value={mode} onChange={saveColorMode} />;
}

export function ColorModeChoices({ value, onChange }) {
  return (
    <div style={choices} role="radiogroup" aria-label="Appearance">
      {OPTIONS.map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.id)}
            style={{ ...choice, ...(selected ? choiceOn : {}) }}
          >
            <span style={previewFrame}>
              {option.id === "system" ? (
                <>
                  <ThemePreview theme="dark" clip="polygon(0 0, 100% 0, 0 100%)" />
                  <ThemePreview theme="light" clip="polygon(100% 0, 100% 100%, 0 100%)" />
                </>
              ) : (
                <ThemePreview theme={option.id} />
              )}
            </span>
            <span style={choiceLabel}>
              <span style={{ ...radio, ...(selected ? radioOn : {}) }} aria-hidden="true" />
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// A tiny sketch of a LiftFlow screen: a card with a title, two lines, and a button.
function ThemePreview({ theme, clip }) {
  const c = PREVIEW[theme];
  return (
    <span style={{ ...previewFill, background: c.bg, clipPath: clip }} aria-hidden="true">
      <span style={{ ...previewCard, background: c.surface, borderColor: c.border }}>
        <span style={{ ...previewBar, width: "55%", height: 5, background: c.text }} />
        <span style={{ ...previewBar, width: "85%", background: c.line }} />
        <span style={{ ...previewBar, width: "65%", background: c.line }} />
        <span style={{ ...previewButton, background: c.brand }} />
      </span>
    </span>
  );
}

const overlay = {
  position: "fixed",
  inset: 0,
  zIndex: 210,
  background: colors.overlay,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
  overflowY: "auto",
};

const dialog = {
  width: "min(460px, 100%)",
  border: `1px solid ${colors.border}`,
  borderRadius: radii.xl,
  background: colors.surface,
  padding: 20,
  boxShadow: `0 24px 60px ${colors.shadow}`,
  outline: "none",
  display: "grid",
  justifyItems: "start",
  margin: "auto",
};

const logo = {
  width: 44,
  height: 44,
  borderRadius: 12,
  objectFit: "cover",
};

const titleStyle = {
  ...type.pageTitle,
  fontSize: 24,
  marginTop: 14,
};

const copy = {
  ...type.body,
  color: colors.muted,
  margin: "6px 0 18px",
};

const continueButton = {
  width: "100%",
  marginTop: 18,
  padding: "12px 14px",
  fontSize: 15,
};

const choices = {
  width: "100%",
  maxWidth: 460,
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 8,
};

const choice = {
  display: "grid",
  gap: 8,
  padding: "6px 6px 10px",
  borderRadius: radii.lg,
  // Longhand so choiceOn can swap the color; React warns when a rerender mixes `border` and `borderColor`.
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: colors.border,
  background: colors.surfaceSoft,
  color: colors.textSoft,
  textAlign: "left",
  minWidth: 0,
};

const choiceOn = {
  borderColor: colors.brand,
  background: tint(colors.brand, 0.08),
  color: colors.text,
  boxShadow: `0 0 0 1px ${colors.brand}`,
};

const choiceLabel = {
  display: "flex",
  alignItems: "center",
  gap: 7,
  padding: "0 4px",
  fontSize: 13,
  fontWeight: 600,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const radio = {
  width: 14,
  height: 14,
  flex: "0 0 auto",
  borderRadius: "50%",
  borderWidth: 1.5,
  borderStyle: "solid",
  borderColor: colors.mutedStrong,
};

const radioOn = {
  borderColor: colors.brand,
  background: colors.brand,
  boxShadow: `inset 0 0 0 2.5px ${colors.surface}`,
};

const previewFrame = {
  position: "relative",
  display: "block",
  aspectRatio: "4 / 3",
  borderRadius: radii.md,
  overflow: "hidden",
  border: `1px solid ${colors.borderSoft}`,
};

const previewFill = {
  position: "absolute",
  inset: 0,
  display: "flex",
  alignItems: "flex-end",
  padding: "18% 0 0 14%",
};

const previewCard = {
  width: "100%",
  height: "100%",
  display: "flex",
  flexDirection: "column",
  gap: 5,
  padding: "12% 12%",
  borderStyle: "solid",
  borderWidth: "1px 0 0 1px",
  borderTopLeftRadius: 8,
};

const previewBar = {
  display: "block",
  height: 4,
  borderRadius: 2,
};

const previewButton = {
  display: "block",
  width: "40%",
  height: 9,
  marginTop: "auto",
  borderRadius: 4,
};
