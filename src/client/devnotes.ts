// Dev-only bug notes. Press F1 in the game: the game state is saved and the next frame grabbed
// (before the note window exists, so it is never in the picture), then a small window takes a
// note, typed or spoken (F1 again dictates, via the browser's speech recognition). Enter sends it
// to the local dev server, which writes a JSON and a PNG into .devnotes/ for Claude to pick up
// (see .claude/commands/process-devnotes.md). The state is the main record; the picture backs it up.
//
// Built in only by `npm run dev` (tools/build.ts --dev sets __DEV_NOTES__). Every other build
// sees `if (__DEV_NOTES__)` as `if (false)`, so esbuild drops this whole module.

import { toolsOn } from "./menus.js";
import { noteName } from "./devnote-name.js";

export interface DevNotesHooks {
  /** Canvases to stack into the screenshot, bottom first. */
  canvases: () => HTMLCanvasElement[];
  /** Ask the frame loop for one frame; it calls back right after drawing (ok=false if it drew nothing). */
  requestFrame: (done: (ok: boolean) => void) => void;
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

/** Where a voice engine sends what it hears. */
interface SpeechSink {
  /** Settled words, to append. */
  final(text: string): void;
  /** The live guess for the words being spoken, replacing the last guess. */
  partial(text: string): void;
  /** Listening stopped; `problem` says why if it wasn't asked to. */
  ended(problem?: string): void;
}
interface Voice {
  start(): void;
  stop(): void;
}

/** The bits of the Web Speech API used here (Chrome and Edge; Firefox has none). */
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognizerClass = new () => Recognizer;

function webSpeechVoice(sink: SpeechSink): Voice | null {
  const w = window as unknown as { SpeechRecognition?: RecognizerClass; webkitSpeechRecognition?: RecognizerClass };
  const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Rec) return null;
  let r: Recognizer | null = null;
  return {
    start() {
      const me = new Rec();
      r = me;
      me.lang = navigator.language || "en-US";
      me.continuous = true;
      me.interimResults = true;
      let problem: string | undefined;
      me.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i]!;
          if (res.isFinal) sink.final(" " + res[0].transcript);
          else interim += res[0].transcript;
        }
        sink.partial(interim);
      };
      me.onerror = (e) => {
        const why: Record<string, string> = {
          "not-allowed": "Microphone blocked. Allow it for this page and press F1 again.",
          "no-speech": "Didn't hear anything.",
          network: "Speech service unreachable (Chrome sends audio to Google to transcribe).",
          "audio-capture": "No microphone found.",
        };
        if (e.error !== "aborted") problem = why[e.error] ?? `Voice error: ${e.error}`;
      };
      me.onend = () => r === me && ((r = null), sink.ended(problem));
      try {
        me.start();
      } catch (err) {
        r = null;
        sink.ended(`Voice didn't start: ${String(err)}`);
      }
    },
    stop() {
      r?.stop();
    },
  };
}

/** The parts of the artifact platform's dictation capability used here. */
interface Dictation {
  start(): Promise<void>;
  stop(): Promise<void>;
  onPartial(fn: (e: { text: string }) => void): unknown;
  onFinal(fn: (e: { text: string }) => void): unknown;
  onState(fn: (e: { state: string; reason?: string }) => void): unknown;
}

function dictationVoice(d: Dictation, sink: SpeechSink): Voice {
  let on = false;
  const why: Record<string, string> = {
    not_granted: "Dictation was said no to, or the mic is blocked. Type the note instead.",
    dismissed: "Dictation wasn't allowed yet. Tap 🎤 to be asked again.",
    unavailable: "Dictation isn't offered here. Type the note instead.",
    rate_limited: "Dictation is busy. Try again in a moment.",
    hidden: "Stopped listening when the page was hidden.",
    time_limit: "Stopped listening after an hour.",
  };
  d.onPartial(({ text }) => on && sink.partial(text));
  d.onFinal(({ text }) => on && sink.final(text));
  d.onState(({ state, reason }) => {
    if (state !== "idle" || !on) return;
    on = false;
    sink.ended(reason && reason !== "stopped" && reason !== "viewer_stopped" ? (why[reason] ?? "Voice stopped: the mic or speech service failed.") : undefined);
  });
  return {
    start() {
      on = true;
      // Called straight from the key press or click, with nothing awaited first.
      d.start().catch((e: { code?: string }) => {
        if (!on) return;
        on = false;
        sink.ended(why[e?.code ?? ""] ?? "Voice didn't start.");
      });
    },
    stop() {
      void d.stop();
    },
  };
}

/** A capability of the Claude artifact page, or null where there is none. */
async function claudeUse<T>(name: string): Promise<T | null> {
  for (let i = 0; i < 50; i++) {
    const c = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude;
    if (c?.use) return ((await c.use(name)) as T | null) ?? null;
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}

const VOICE_PREF = "lf-devnotes-voice";
/** Said at the end of a note, sends it. */
const SEND_PHRASE = /[\s,.]*send (?:the )?note[.!]?\s*$/i;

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
#devnote .msg { flex: 1; font-size: 12px; opacity: 0.8; align-self: center; }
#devnote .mic { min-width: 40px; }
#devnote-bug { position: fixed; left: 8px; top: calc(56px + env(safe-area-inset-top)); z-index: 30; width: 36px; height: 36px; padding: 0; border-radius: 50%; border: 1px solid #ffffff44; background: #0b0a10b0; font-size: 18px; line-height: 1; opacity: 0.75; }
#devnote-skip { position: fixed; left: 8px; top: calc(100px + env(safe-area-inset-top)); z-index: 30; width: 36px; height: 36px; padding: 0; border-radius: 50%; border: 1px solid #ffffff44; background: #0b0a10b0; font-size: 18px; line-height: 1; opacity: 0.75; }
#devnote-skip.on { opacity: 1; border-color: #ffd27a; }
#devnote-tools { position: fixed; left: 52px; top: calc(56px + env(safe-area-inset-top)); z-index: 31; width: min(560px, calc(100vw - 64px)); max-height: calc(100vh - 72px - env(safe-area-inset-top)); overflow: auto; background: #14121cf2; border: 1px solid #ffffff33; border-radius: 10px; padding: 8px 12px; box-shadow: 0 8px 30px #000a; }
#devnote-tools > #progress { margin: 0; }
#devnote .mic.on { background: #c0392b; color: #fff; border-color: #ff8a8a; animation: devnote-pulse 1.2s ease-in-out infinite; }
@keyframes devnote-pulse { 50% { opacity: 0.65; } }`;
  document.head.append(style);

  let back: HTMLDivElement | null = null;
  let shot: string | null = null;
  let stateAtPress: Record<string, unknown> = {};
  let sending = false;
  let opening = false;

  // ---- voice: F1 again (or the mic button) starts and stops dictation into the note.
  // `npm run dev` uses the browser's own speech recognition; the Claude artifact can't (its frame
  // blocks the mic) and uses the platform's dictation capability instead.
  let voice: Voice | null = null;
  let listening = false;
  /** The note text before this dictation began; recognized speech goes after it. */
  let spokenBase = "";
  let finals = "";
  let partial = "";
  let sendWhenDone = false;

  /** What the voice engine reports, whichever engine it is. */
  const speech: SpeechSink = {
    final(text) {
      finals += text;
      partial = "";
      if (SEND_PHRASE.test(finals)) {
        finals = finals.replace(SEND_PHRASE, "");
        sendWhenDone = true;
        voice?.stop();
      }
      showSpeech();
    },
    partial(text) {
      partial = text;
      showSpeech();
    },
    ended(problem) {
      listening = false;
      partial = "";
      showSpeech();
      setMic(false, problem);
      if (problem && /blocked|not allowed|said no/i.test(problem)) voicePref(false);
      if (sendWhenDone) {
        sendWhenDone = false;
        void send();
      }
    },
  };

  if (__DEV_NOTES_SINK__ === "artifact") {
    void claudeUse<Dictation>("dictation").then((d) => {
      if (d) voice = dictationVoice(d, speech);
    });
  } else voice = webSpeechVoice(speech);

  function showSpeech() {
    const area = back?.querySelector("textarea");
    if (area) area.value = [spokenBase, (finals + " " + partial).replace(/\s+/g, " ").trim()].filter(Boolean).join(" ");
  }

  function voicePref(on?: boolean) {
    try {
      if (on !== undefined) localStorage.setItem(VOICE_PREF, on ? "1" : "0");
      return localStorage.getItem(VOICE_PREF) === "1";
    } catch {
      return false;
    }
  }

  function setMic(on: boolean, text?: string) {
    const b = back?.querySelector<HTMLButtonElement>(".mic");
    if (b) {
      b.classList.toggle("on", on);
      b.textContent = on ? "■ Stop" : "🎤";
      b.title = on ? "Stop listening (F1)" : "Speak the note (F1)";
    }
    if (text !== undefined) status(text);
  }

  /** Must run straight from the key press or click: the artifact's dictation needs the gesture. */
  function startVoice() {
    if (listening) return;
    if (!voice) return status(__DEV_NOTES_SINK__ === "artifact" ? "Voice isn't offered here (it needs Chrome in a browser tab, not the Claude app)." : "Voice needs Chrome or Edge. Type the note instead.");
    if (__DEV_NOTES_SINK__ !== "artifact" && !isSecureContext) return status("Voice needs http://localhost (browsers block the mic on a plain LAN address).");
    spokenBase = back?.querySelector("textarea")?.value.trim() ?? "";
    finals = partial = "";
    listening = true;
    voice.start();
    voicePref(true);
    setMic(true, 'Listening… say "send note" at the end, or press Enter.');
  }

  function stopVoice(remember = true) {
    if (!listening) return;
    if (remember) voicePref(false);
    voice?.stop();
  }

  function status(text: string) {
    const m = back?.querySelector<HTMLElement>(".msg");
    if (m) m.textContent = text;
  }

  function close() {
    sendWhenDone = false;
    if (listening) voice?.stop();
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
    if (back || opening) return;
    const touch = matchMedia("(pointer: coarse)").matches;
    opening = true;
    try {
      stateAtPress = hooks.state();
    } catch (err) {
      keep("devnotes", `state not read: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
      stateAtPress = {};
    }
    shot = await grab();
    opening = false;
    back = document.createElement("div");
    back.id = "devnote-back";
    back.innerHTML = `<form id="devnote"><div class="head">Bug note <span>${touch ? "🎤 to speak" : "F1 voice · Enter sends · Esc closes"}</span></div>
${shot ? `<img alt="Screenshot" />` : ""}<div class="none">Game state taken at tick ${String(stateAtPress.tick ?? "-")}${shot ? "" : " (no screenshot: nothing drawn yet)"}.</div>
<textarea placeholder="What looks wrong?"></textarea>
<div class="row"><span class="msg"></span>${voice ? `<button type="button" class="ghost small mic">🎤</button>` : ""}<button type="button" class="ghost small" data-x>Cancel</button><button type="submit" class="small">Send</button></div></form>`;
    if (shot) back.querySelector("img")!.src = shot;
    back.querySelector(".mic")?.addEventListener("click", () => (listening ? stopVoice() : startVoice()));
    back.addEventListener("pointerdown", (e) => e.target === back && close());
    back.querySelector("[data-x]")!.addEventListener("click", close);
    back.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      void send();
    });
    document.body.append(back);
    back.querySelector("textarea")!.focus();
    setMic(listening, listening ? 'Listening… say "send note" at the end, or press Enter.' : voice && !touch ? "F1 again to speak the note." : "");
    showSpeech();
  }

  /** F1 or the bug button: open the window, and if the last note was spoken, listen straight away. */
  function begin() {
    if (back || opening) return;
    if (voice && voicePref()) startVoice();
    void open();
  }

  async function send() {
    if (!back || sending) return;
    if (listening) {
      // Let the last words land, then send once listening ends.
      sendWhenDone = true;
      return stopVoice(false);
    }
    const text = back.querySelector("textarea")!.value.trim();
    const msg = back.querySelector<HTMLElement>(".msg")!;
    if (!text) return void (msg.textContent = "Write a note first.");
    sending = true;
    msg.textContent = "Saving…";
    const body = {
      note: text,
      createdAt: new Date().toISOString(),
      clientCommit: __BUILD_COMMIT__,
      url: location.href,
      viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
      userAgent: navigator.userAgent,
      game: stateAtPress,
      recentErrors: errors.slice(),
    };
    try {
      if (__DEV_NOTES_SINK__ === "artifact") {
        const name = await saveToArtifact(body, shot);
        close();
        flash(`Note saved: ${name}`);
      } else {
        const res = await fetch("/api/devnotes", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...body, png: shot }),
        });
        if (!res.ok) throw new Error(res.status === 404 ? "the notes server is off (start the game with npm run dev)" : `HTTP ${res.status}`);
        const { name } = (await res.json()) as { name: string };
        close();
        flash(`Note saved: .devnotes/${name}.json`);
      }
    } catch (err) {
      msg.textContent = `Not saved: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      sending = false;
    }
  }

  // A button for phones and tablets, which have no F1. It is DOM, so never in the screenshot.
  const bug = document.createElement("button");
  bug.id = "devnote-bug";
  bug.type = "button";
  bug.textContent = "🐞";
  bug.title = "Bug note (F1)";
  bug.setAttribute("aria-label", "Bug note");
  bug.addEventListener("click", begin);
  document.body.append(bug);

  // The testing panel (Jump to and every run's options, client/testing.ts) from anywhere, not only the Story Mode
  // home screen (Ladi, 28 Dec): the panel itself is borrowed into a floating box and put back on close.
  const panel = document.getElementById("progress") as HTMLDetailsElement | null;
  if (panel && toolsOn()) {
    const home = { parent: panel.parentElement!, next: panel.nextSibling };
    let wasOff = false;
    let box: HTMLDivElement | null = null;
    const skip = document.createElement("button");
    skip.id = "devnote-skip";
    skip.type = "button";
    skip.textContent = "🗺️";
    skip.title = "Debug menu: jump to a part of the story";
    skip.setAttribute("aria-label", "Debug menu");
    const shut = () => {
      if (!box) return;
      home.parent.insertBefore(panel, home.next);
      panel.classList.toggle("v-off", wasOff);
      box.remove();
      box = null;
      skip.classList.remove("on");
    };
    skip.addEventListener("click", () => {
      if (box) return shut();
      box = document.createElement("div");
      box.id = "devnote-tools";
      wasOff = panel.classList.contains("v-off");
      box.append(panel);
      panel.classList.remove("v-off");
      panel.open = true;
      document.body.append(box);
      skip.classList.add("on");
    });
    window.addEventListener("keydown", (e) => box && e.key === "Escape" && shut(), true);
    // Keys typed into the panel's fields are not game keys.
    panel.addEventListener("keydown", (e) => e.stopPropagation());
    document.body.append(skip);
  }

  // Capture phase on window runs before the game's own key handler, so nothing leaks through.
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "F1") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!back) begin();
        else if (listening) stopVoice();
        else startVoice();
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

interface DocRef {
  set(data: unknown): Promise<unknown>;
}
interface Db {
  doc(path: string): DocRef;
}

/**
 * Saves a note into the Claude artifact's database: devnotes/<name> holds the note and state,
 * devnoteShots/<name> a JPEG of the frame (kept apart so listing notes stays small). Threads read
 * both with the artifact db tools; see .claude/commands/process-devnotes.md.
 */
async function saveToArtifact(body: Record<string, unknown>, png: string | null) {
  const db = await claudeUse<Db>("db");
  if (!db) throw new Error("this page has no notes database (open it as the Claude artifact, signed in)");
  const name = noteName(String(body.note));
  let screenshot: string | null = null;
  if (png) {
    try {
      await db.doc(`devnoteShots/${name}`).set({ jpeg: await toJpeg(png, 1024, 0.7) });
      screenshot = `devnoteShots/${name}`;
    } catch (err) {
      console.warn("devnotes: screenshot not saved", err);
    }
  }
  // The db wants plain JSON values: no undefined, no NaN.
  const record = JSON.parse(JSON.stringify({ status: "new", ...body, screenshot, fix: null }));
  await db.doc(`devnotes/${name}`).set(record);
  return name;
}

/** Shrinks a PNG data URL to a JPEG data URL at most `maxW` wide. */
function toJpeg(png: string, maxW: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxW / img.width);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("screenshot could not be read"));
    img.src = png;
  });
}
