// Shared by the client (artifact notes) and the dev server (.devnotes/ files).

/** Base name for a note: local time plus the first words, e.g. 20261217-101503-bot-walks-through-wall. */
export function noteName(note: string, d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const slug = note.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "") || "note";
  return `${stamp}-${slug}`;
}
