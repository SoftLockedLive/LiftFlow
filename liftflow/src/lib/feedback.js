export const SUPPORT_EMAIL = "liftflowsupport@proton.me";

const TEMPLATES = {
  bug: {
    subject: "LiftFlow bug report",
    body: ["What happened:", "", "", "What you expected:", "", "", "Steps to make it happen again:", "", ""],
  },
  idea: {
    subject: "LiftFlow suggestion",
    body: ["Your idea:", "", ""],
  },
};

// A mailto: link with the subject and a short template filled in. Bug reports also carry the
// page, screen and browser (shown in the email before it's sent) since most bugs depend on them.
export function feedbackMailto(kind, { error } = {}) {
  const template = TEMPLATES[kind] || TEMPLATES.idea;
  const lines = [...template.body];
  if (kind === "bug" && typeof window !== "undefined") {
    lines.push(
      "---",
      error ? `Error: ${error}` : null,
      // Only crash reports: from Settings the page would always be /settings/.
      error ? `Page: ${window.location.pathname}` : null,
      `Screen: ${window.innerWidth}×${window.innerHeight}`,
      `Theme: ${document.documentElement.dataset.theme || "dark"}`,
      `Browser: ${navigator.userAgent}`,
    );
  }
  const body = lines.filter((line) => line !== null).join("\n");
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(template.subject)}&body=${encodeURIComponent(body)}`;
}
