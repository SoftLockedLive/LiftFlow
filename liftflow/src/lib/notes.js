const KEY = "liftflow_notes";

// Colors live in styles/globals.css so each theme can keep them readable.

export const NOTE_LEVELS = [
  { id: "rough", label: "Rough", emoji: "💀", color: "var(--lf-note-rough)", aliases: ["bad"] },
  { id: "okay", label: "Okay", emoji: "😮‍💨", color: "var(--lf-note-okay)" },
  { id: "solid", label: "Solid", emoji: "💪🏼", color: "var(--lf-note-solid)", aliases: ["good"] },
  { id: "great", label: "Great", emoji: "🔥", color: "var(--lf-note-great)" },
  { id: "pr", label: "PR Day", emoji: "⚡", color: "var(--lf-note-pr)" },
];

export function getNotes() {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNotes(notes) {
  if (typeof window === "undefined") return [];
  const safeNotes = Array.isArray(notes) ? notes : [];
  localStorage.setItem(KEY, JSON.stringify(safeNotes));
  return safeNotes;
}

export function addNote(note) {
  const notes = getNotes();
  const updated = [
    {
      id: crypto.randomUUID(),
      date: Date.now(),
      ...note,
    },
    ...notes,
  ];

  saveNotes(updated);
  return updated;
}

export function deleteNote(id) {
  const updated = getNotes().filter((note) => note.id !== id);
  saveNotes(updated);
  return updated;
}

export function updateNote(id, patch) {
  const updated = getNotes().map((note) => (note.id === id ? { ...note, ...patch, updatedAt: Date.now() } : note));
  saveNotes(updated);
  return updated;
}

export function getNoteLevel(levelId) {
  return NOTE_LEVELS.find((level) => level.id === levelId || level.aliases?.includes(levelId)) || NOTE_LEVELS[2];
}
