// Dev-only bug notes. Press F1 in the game: the next frame is grabbed from the 3D and overlay
// canvases (before the note window exists, so it is never in the picture), then a small window
// takes a note. Enter sends it to the local dev server, which writes a PNG and a JSON into
// .devnotes/ for Claude to pick up (see .claude/commands/process-devnotes.md).
//
// Built in only by `npm run dev` (tools/build.ts --dev sets __DEV_NOTES__). Every other build
// sees `if (__DEV_NOTES__)` as `if (false)`, so esbuild drops this whole module.

export interface DevNotesHooks {
  /** Canvases to stack into the screenshot, bottom first. */
  canvases: () => HTMLCanvasElement[];
  /** Ask the frame loop for one frame; it calls back right after drawing (ok=false if it drew nothing). */
  requestFrame: (done: (ok: boolean) => void) => void;
  /** The game state to save with the note. */
  state: () => Record<string, unknown>;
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
#devnote img { max-width: 100%; max-height: 160px; align-self: flex-start; border: 1px solid #ffffff33; border-radius: 4px; }
#devnote .none { opacity: 0.6; font-size: 12px; }
#devnote textarea { width: 100%; min-height: 60px; resize: vertical; background: #0b0a10; color: #eee; border: 1px solid #ffffff44; border-radius: 6px; padding: 6px; font: inherit; box-sizing: border-box; }
#devnote .row { display: flex; gap: 8px; justify-content: flex-end; }
#devnote .msg { flex: 1; font-size: 12px; opacity: 0.8; align-self: center; }`;
  document.head.append(style);

  let back: HTMLDivElement | null = null;
  let shot: string | null = null;
  let stateAtPress: Record<string, unknown> = {};
  let sending = false;

  function close() {
    back?.remove();
    back = null;
    shot = null;
  }

  function grab(): Promise<string | null> {
    return new Promise((resolve) =>
      hooks.requestFrame((ok) => {
        if (!ok) return resolve(null);
        // Runs in the same task as the draw, so the WebGL buffer is still there to read.
        const list = hooks.canvases().filter((c) => c.width > 0 && c.height > 0);
        const base = list[0];
        if (!base) return resolve(null);
        const out = document.createElement("canvas");
        out.width = base.width;
        out.height = base.height;
        const g = out.getContext("2d")!;
        for (const c of list) g.drawImage(c, 0, 0, out.width, out.height);
        try {
          resolve(out.toDataURL("image/png"));
        } catch (err) {
          keep("devnotes", `screenshot failed: ${String(err)}`);
          resolve(null);
        }
      }),
    );
  }

  async function open() {
    if (back) return;
    stateAtPress = hooks.state();
    shot = await grab();
    back = document.createElement("div");
    back.id = "devnote-back";
    back.innerHTML = `<form id="devnote"><div class="head">Bug note <span>Enter sends · Shift+Enter new line · Esc closes</span></div>
${shot ? `<img alt="Screenshot" />` : `<div class="none">No screenshot (nothing drawn on screen yet). The note and state are still saved.</div>`}
<textarea placeholder="What looks wrong?"></textarea>
<div class="row"><span class="msg"></span><button type="button" class="ghost small" data-x>Cancel</button><button type="submit" class="small">Send</button></div></form>`;
    if (shot) back.querySelector("img")!.src = shot;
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
          png: shot,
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
        if (!back) void open();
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
