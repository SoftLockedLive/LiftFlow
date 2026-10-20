// Dark or light theme. Stored outside the liftflow_ data prefix on purpose: it's a setting for
// this device, so Export/Import and Reset leave it alone.
export const COLOR_MODE_KEY = "liftflow-theme";
export const COLOR_MODES = ["dark", "light", "system"];
export const COLOR_MODE_EVENT = "liftflow-color-mode-updated";

// Browser chrome color (phone status bar) for each theme; matches --lf-bg in globals.css.
const THEME_COLORS = { dark: "#0a0b0d", light: "#f4f5f7" };

// Runs inline in <head> (pages/_document.js) before the page paints, so a light-mode user never
// sees a dark flash. Keep its logic in step with resolveColorMode/applyColorMode below.
export const colorModeScript = `(function () {
  try {
    var mode = localStorage.getItem(${JSON.stringify(COLOR_MODE_KEY)});
    var theme = mode === "light" || mode === "dark" ? mode : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? ${JSON.stringify(THEME_COLORS.light)} : ${JSON.stringify(THEME_COLORS.dark)};
  } catch (e) {}
})();`;

// The saved choice, or null if the user hasn't picked one yet (first visit).
export function getColorMode() {
  if (typeof window === "undefined") return null;
  try {
    const mode = localStorage.getItem(COLOR_MODE_KEY);
    return COLOR_MODES.includes(mode) ? mode : null;
  } catch {
    return null;
  }
}

export function systemPrefersLight() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches === true;
}

// "dark" or "light". With no choice yet, follows the device.
export function resolveColorMode(mode) {
  if (mode === "dark" || mode === "light") return mode;
  return systemPrefersLight() ? "light" : "dark";
}

// Shows a theme without saving it (the first-run picker previews with this).
export function applyColorMode(mode) {
  if (typeof document === "undefined") return;
  const theme = resolveColorMode(mode);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
}

export function saveColorMode(mode) {
  if (!COLOR_MODES.includes(mode)) return;
  try {
    localStorage.setItem(COLOR_MODE_KEY, mode);
  } catch {
    // Storage blocked (private mode): the theme still applies for this visit.
  }
  applyColorMode(mode);
  window.dispatchEvent(new Event(COLOR_MODE_EVENT));
}
