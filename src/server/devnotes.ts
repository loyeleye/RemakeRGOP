// Dev-only: saves an F1 bug note as .devnotes/<stamp>-<slug>.json (note + game state) and .png.
// Wired up by node.ts only when it runs with --devnotes (npm run dev). Never part of the
// Cloudflare worker.

import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import { join } from "node:path";

const REPO = join(import.meta.dirname, "../..");
export const NOTES_DIR = join(REPO, ".devnotes");
const MAX_BYTES = 30 * 1024 * 1024;

function git(...args: string[]) {
  try {
    return execFileSync("git", args, { cwd: REPO, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return null;
  }
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req as AsyncIterable<Buffer>) {
    size += c.length;
    if (size > MAX_BYTES) throw new Error("note too large");
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Writes the note and returns its base name (no extension). */
export async function saveDevNote(req: IncomingMessage): Promise<string> {
  const body = JSON.parse(await readBody(req)) as Record<string, unknown>;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (!note) throw new Error("empty note");
  const png = typeof body.png === "string" ? body.png : null;
  delete body.png;

  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const slug = note.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "") || "note";
  const name = `${stamp}-${slug}`;

  await mkdir(NOTES_DIR, { recursive: true });
  let screenshot: string | null = null;
  if (png?.startsWith("data:image/png;base64,")) {
    screenshot = `${name}.png`;
    await writeFile(join(NOTES_DIR, screenshot), Buffer.from(png.slice("data:image/png;base64,".length), "base64"));
  }
  const dirty = git("status", "--porcelain");
  const record = {
    status: "new",
    note,
    screenshot,
    ...body,
    git: {
      commit: git("rev-parse", "--short", "HEAD"),
      branch: git("rev-parse", "--abbrev-ref", "HEAD"),
      uncommittedFiles: dirty === null ? null : dirty.split("\n").filter(Boolean).length,
    },
    // Filled in when the note is processed (.claude/commands/process-devnotes.md).
    fix: null,
  };
  await writeFile(join(NOTES_DIR, `${name}.json`), JSON.stringify(record, null, 2) + "\n");
  console.log(`devnote saved: .devnotes/${name}.json`);
  return name;
}
