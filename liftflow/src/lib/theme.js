// Design tokens. Each value is a CSS variable from styles/globals.css, which defines it once for
// the dark theme and once for the light one, so inline styles follow whichever theme is active.
export const colors = {
  bg: "var(--lf-bg)",
  surface: "var(--lf-surface)",
  surfaceSoft: "var(--lf-surface-soft)",
  surfaceRaised: "var(--lf-surface-raised)",
  surfaceDeep: "var(--lf-surface-deep)",
  border: "var(--lf-border)",
  borderSoft: "var(--lf-border-soft)",
  text: "var(--lf-text)",
  textSoft: "var(--lf-text-soft)",
  muted: "var(--lf-muted)",
  mutedStrong: "var(--lf-muted-strong)",
  inverse: "var(--lf-inverse)",
  brand: "var(--lf-brand)",
  accent: "var(--lf-accent)",
  success: "var(--lf-success)",
  recovery: "var(--lf-success)",
  warning: "var(--lf-warning)",
  danger: "var(--lf-danger)",
  violet: "var(--lf-violet)",
  blue: "var(--lf-blue)",
  overlay: "var(--lf-overlay)",
  shadow: "var(--lf-shadow)",
};

// One hue per muscle group, used wherever a lift appears (dots, tags, bars, the Big 3), so
// color always means "what you trained". Chosen to stay clear of brand blue and PR yellow.
export const muscleColors = {
  chest: "var(--lf-muscle-chest)",
  back: "var(--lf-muscle-back)",
  legs: "var(--lf-muscle-legs)",
  shoulders: "var(--lf-muscle-shoulders)",
  arms: "var(--lf-muscle-arms)",
  core: "var(--lf-muscle-core)",
  neck: "var(--lf-muscle-neck)",
  conditioning: "var(--lf-muscle-conditioning)",
  other: "var(--lf-muted)",
};

export const radii = { sm: 8, md: 10, lg: 14, xl: 18, pill: 999 };

// Shared text styles so pages read as one system.
export const type = {
  pageTitle: {
    margin: 0,
    fontSize: 28,
    lineHeight: 1.1,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    color: colors.text,
  },
  sectionTitle: {
    margin: 0,
    fontSize: 17,
    lineHeight: 1.25,
    fontWeight: 650,
    letterSpacing: "-0.01em",
    color: colors.text,
  },
  eyebrow: {
    margin: 0,
    fontSize: 11,
    lineHeight: 1.3,
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: colors.muted,
  },
  body: { fontSize: 14, lineHeight: 1.5, color: colors.textSoft },
  meta: { fontSize: 13, lineHeight: 1.4, color: colors.muted },
  number: { letterSpacing: "-0.01em" },
  // Fixed-width digits, only for values that change in place (timers). Geist's tabular
  // figures space unevenly inside normal text.
  tabular: { fontVariantNumeric: "tabular-nums" },
};

// The Big 3 take their muscle group's color.
export const liftColors = {
  bench: muscleColors.chest,
  squat: muscleColors.legs,
  deadlift: muscleColors.back,
};

// Days share the brand color; recovery days stay green.
export const dayColors = {
  Monday: colors.brand,
  Tuesday: colors.brand,
  Wednesday: colors.brand,
  Thursday: colors.brand,
  Friday: colors.brand,
  Saturday: colors.brand,
  Sunday: colors.brand,
  recovery: colors.recovery,
  today: colors.brand,
};

// A see-through version of a color token (or any CSS color) for chips and soft backgrounds.
export function tint(color, alpha) {
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 1000) / 10}%, transparent)`;
}
