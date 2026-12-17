// Dev-only bug notes. Press F1 in the game: the game state is saved at that moment, then a small
// window takes a note. Enter sends both to the local dev server, which writes a JSON into
// .devnotes/ for Claude to pick up (see .claude/commands/process-devnotes.md). No screenshot:
// the state (and, in practice rounds, the whole engine) says more than a picture.
//
// Built in only by `npm run dev` (tools/build.ts --dev sets __DEV_NOTES__). Every other build
// sees `if (__DEV_NOTES__)` as `if (false)`, so esbuild drops this whole module.

export interface DevNotesHooks {
  /** The game state to save with the note, read the moment F1 is pressed. */
  state: () => Record<string, unknown>;
}

/**
 * A JSON-safe deep copy of anything, private fields included: Maps become objects (or arrays of
 * pairs), typed arrays plain arrays. `skip` names keys to leave out (big, rebuildable things).
 */
export function dump(x: unknown, skip: ReadonlySet<string> = new Set(), seen = new WeakSet<object>()): unknown {
  if (x === null || typeof x !== "object") return typeof x === "function" ? undefined : x;
  // Only a true loop (an object inside itself) is cut; shared references are copied each time.
  if (seen.has(x)) return "[circular]";
  seen.add(x);
  let out: unknown;
  if (ArrayBuffer.isView(x)) out = Array.from(x as unknown as ArrayLike<number>);
  else if (x instanceof Map) out = [...x].map(([k, v]) => [dump(k, skip, seen), dump(v, skip, seen)]);
  else if (x instanceof Set) out = [...x].map((v) => dump(v, skip, seen));
  else if (Array.isArray(x)) out = x.map((v) => dump(v, skip, seen));
  else {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x)) if (!skip.has(k)) o[k] = dump(v, skip, seen);
    out = o;
  }
  seen.delete(x);
  return out;
}

const MAX_ERRORS = 30;

export function installDevNotes(hooks: DevNotesHooks) {
  const errors: string[] = [];
  const keep = (kind: string, text: string) => {
    errors.push(`${new Date().toISOString()} ${kind}: ${text}`);
    if (errors.length > MAX_ERRORS) errors.splice(0, errors.length - MAX_ERRORS);
  };
  const fmt = (a: unknown[]) => a.map((x) => (x instanceof Error ? x.stack ?? x.message : typeof x === "string" ? x : safeJson(x))).join(" ");
  for (const level of ["error", "warn"] as const) {
    const orig = console[level].bind(console);
    console[level] = (...a: unknown[]) => {
      keep(level, fmt(a));
      orig(...a);
    };
  }
  window.addEventListener("error", (e) => keep("uncaught", e.error?.stack ?? `${e.message} (${e.filename}:${e.lineno})`));
  window.addEventListener("unhandledrejection", (e) => keep("rejection", fmt([e.reason])));

  const style = document.createElement("style");
  style.textContent = `
#devnote-back { position: fixed; inset: 0; background: #0006; z-index: 50; display: flex; align-items: flex-end; justify-content: center; padding: 16px; }
#devnote { width: min(460px, 100%); background: #14121cf2; color: #eee; border: 1px solid #ffffff33; border-radius: 10px; padding: 10px; font: 14px/1.4 system-ui, sans-serif; display: flex; flex-direction: column; gap: 8px; }
#devnote .head { display: flex; justify-content: space-between; font-weight: 700; }
#devnote .head span { font-weight: 400; opacity: 0.6; font-size: 12px; }
#devnote .none { opacity: 0.6; font-size: 12px; }
#devnote textarea { width: 100%; min-height: 60px; resize: vertical; background: #0b0a10; color: #eee; border: 1px solid #ffffff44; border-radius: 6px; padding: 6px; font: inherit; box-sizing: border-box; }
#devnote .row { display: flex; gap: 8px; justify-content: flex-end; }
#devnote .msg { flex: 1; font-size: 12px; opacity: 0.8; align-self: center; }`;
  document.head.append(style);

  let back: HTMLDivElement | null = null;
  let stateAtPress: Record<string, unknown> = {};
  let sending = false;

  function close() {
    back?.remove();
    back = null;
  }

  function open() {
    if (back) return;
    try {
      stateAtPress = hooks.state();
    } catch (err) {
      keep("devnotes", `state not read: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
      stateAtPress = {};
    }
    back = document.createElement("div");
    back.id = "devnote-back";
    back.innerHTML = `<form id="devnote"><div class="head">Bug note <span>Enter sends · Shift+Enter new line · Esc closes</span></div>
<div class="none">Game state taken at tick ${String(stateAtPress.tick ?? "-")}.</div>
<textarea placeholder="What looks wrong?"></textarea>
<div class="row"><span class="msg"></span><button type="button" class="ghost small" data-x>Cancel</button><button type="submit" class="small">Send</button></div></form>`;
    back.addEventListener("pointerdown", (e) => e.target === back && close());
    back.querySelector("[data-x]")!.addEventListener("click", close);
    back.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      void send();
    });
    document.body.append(back);
    back.querySelector("textarea")!.focus();
  }

  async function send() {
    if (!back || sending) return;
    const text = back.querySelector("textarea")!.value.trim();
    const msg = back.querySelector<HTMLElement>(".msg")!;
    if (!text) return void (msg.textContent = "Write a note first.");
    sending = true;
    msg.textContent = "Saving…";
    try {
      const res = await fetch("/api/devnotes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          note: text,
          createdAt: new Date().toISOString(),
          clientCommit: __BUILD_COMMIT__,
          url: location.href,
          viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
          userAgent: navigator.userAgent,
          game: stateAtPress,
          recentErrors: errors.slice(),
        }),
      });
      if (!res.ok) throw new Error(res.status === 404 ? "the notes server is off (start the game with npm run dev)" : `HTTP ${res.status}`);
      const { name } = (await res.json()) as { name: string };
      close();
      flash(`Note saved: .devnotes/${name}.json`);
    } catch (err) {
      msg.textContent = `Not saved: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      sending = false;
    }
  }

  // Capture phase on window runs before the game's own key handler, so nothing leaks through.
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "F1") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!back) open();
        return;
      }
      if (!back) return;
      e.stopImmediatePropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        void send();
      }
    },
    { capture: true },
  );
  for (const type of ["keyup", "keypress"]) window.addEventListener(type, (e) => back && e.stopImmediatePropagation(), { capture: true });
  // Chrome opens its help page on F1 unless the default is stopped here too.
  window.addEventListener("help", (e) => e.preventDefault());

  function flash(text: string) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = text;
    t.hidden = false;
    setTimeout(() => (t.hidden = true), 3000);
  }
}

function safeJson(x: unknown) {
  try {
    return JSON.stringify(x);
  } catch {
    return String(x);
  }
}
