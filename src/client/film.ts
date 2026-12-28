// Filmed story moments on screen (engine/film.ts): the clip over the whole page, its lines as captions in the look of the
// stills', each said in its own voice, and a face panel for a speaker whose face the shot does not show. A tap or a key
// shows the Skip button, so a stray one loses nothing; the button, or a second key, skips. If the clip is not here in time,
// or cannot play, the room is told to play the scene live.

import { FILM, FILMS, type Film, type FilmId, type FilmLine } from "../engine/film.js";
import { VOICE_SECONDS } from "../engine/voice-durations.js";
import { panelFace } from "./face-panels.js";
import { talkAhead, talkingFace, type TalkingFace } from "./talking-face.js";

/** Clips fetched whole ahead of time, as page URLs. */
const got = new Map<FilmId, string>();
const asked = new Set<FilmId>();

/** Data saver, or a connection too slow for a clip: the scene plays live. `?nofilm` and `?nostills` ask for that too. */
export function filmsOn() {
  const q = new URLSearchParams(location.search);
  const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !q.has("nofilm") && !q.has("nostills") && !net?.saveData && !/^(slow-)?2g$/.test(net?.effectiveType ?? "");
}

const panels = (id: FilmId) => (FILMS[id].lines as FilmLine[]).filter((l) => l.panel);

/** Fetches a clip during the scene before it. */
export function filmAhead(id: FilmId) {
  if (asked.has(id) || !filmsOn()) return;
  asked.add(id);
  talkAhead(panels(id).map((l) => `${l.who}|${l.text}`));
  fetch(`film/${FILMS[id].src}.mp4`)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
    .then((b) => got.set(id, URL.createObjectURL(b)))
    .catch(() => asked.delete(id));
}

export interface FilmHooks {
  /** The film is over (`live`: it could not be shown). */
  done: (live: boolean) => void;
  /** The first real frame is up: a sound bed that must keep step with it starts here. */
  start?: () => void;
  /** The clip carries its own sound (Film.sound) and is up: whoever has the mute button lets it be heard. */
  sound?: (clip: HTMLVideoElement) => void;
  /** Called once each as the film passes its second. */
  marks?: { at: number; f: () => void }[];
  speak?: (who: string, text: string) => void;
  hush?: () => void;
  /** Whether a voice is still talking: the last frame holds for it. */
  talking?: () => boolean;
  /** How far into this speaker's voice it is (s), or null: their panel's mouth follows it. */
  voiceAt?: (who: string) => number | null;
  name?: (who: string) => string;
  /** A film that ends on white: whether the board has drawn what comes after it. The white stays until then, 3 s at most. */
  ready?: () => boolean;
  /** Put it inside this element, under what the element already has, in place of over the page. */
  into?: HTMLElement;
  /** One picture in a scene that keeps its own time and its own skip: no Skip button, no keys, and the last frame stays until it is taken down. */
  bare?: true;
}

let up: { id: FilmId; off: () => void } | null = null;

/** Each view: puts the room's film up while it asks for one, and takes it down if the room is left. */
export function filmWatch(id: FilmId | undefined, o: FilmHooks) {
  if (up?.id === id) return;
  up?.off();
  up = null;
  // Kept until the room's view stops asking, so a film that has just ended is not put up again.
  if (id) up = { id, off: filmPlay(id, o) };
}

/** How many of the board's frames are still drawn behind a film, so the board is ready when it goes. */
const BEHIND = 20;
let covering = 0, drawn = 0;
/** Whether a film hides the whole board: it is not drawn meanwhile, but for its first frames. Asked once a frame. */
export const filmCovers = () => covering > 0 && ++drawn > BEHIND;

/** A panel that is a still picture; with `turn`, that one fades in over it after so many seconds. */
function still(src: string, turn?: string | null, after = 0) {
  const el = document.createElement("div");
  el.append(Object.assign(new Image(), { src, alt: "" }));
  if (turn) {
    const to = Object.assign(new Image(), { src: turn, alt: "", className: "turn" });
    to.style.animationDelay = `${after}s`;
    el.append(to);
  }
  return el;
}

/** Plays a film; returns what takes it down early (nothing is called then). */
export function filmPlay(id: FilmId, o: FilmHooks): () => void {
  const F: Film = FILMS[id];
  const el = document.createElement("div");
  el.className = o.bare ? "film bare" : F.clear === undefined ? "film" : "film unsaid";
  el.dataset.film = id;
  el.style.setProperty("--fade", `${FILM.fade}s`);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.setAttribute("aria-hidden", "true");
  v.src = got.get(id) ?? `film/${F.src}.mp4`;
  const cap = document.createElement("div");
  cap.className = "film-cap";
  cap.setAttribute("aria-live", "polite");
  // Each speaker's panel is its own element, so one goes as the next comes.
  let face: HTMLElement | null = null, mouth: TalkingFace | null = null, by = "", saidAt = 0;
  for (const l of panels(id)) for (const m of [l.mood, l.turn?.mood ?? l.mood]) new Image().src = panelFace(l.who, l.text, m) ?? "";
  talkAhead(panels(id).map((l) => `${l.who}|${l.text}`));
  const show = (l: FilmLine) => {
    const old = face, plain = l.panel ? panelFace(l.who, l.text, l.mood) : null;
    mouth = l.panel ? talkingFace(l.who, l.text) : null;
    face = mouth?.el ?? (plain ? still(plain, l.turn && panelFace(l.who, l.text, l.turn.mood), l.turn?.after) : null);
    by = l.who;
    saidAt = performance.now();
    old?.classList.replace("on", "off");
    if (old) window.setTimeout(() => old.remove(), 400);
    if (!face) return;
    const f = face;
    f.className = old ? "film-face next" : "film-face";
    v.after(f);
    void f.offsetWidth;
    f.classList.add("on");
  };
  const skip = document.createElement("button");
  skip.className = "film-skip";
  skip.textContent = "Skip";
  el.append(v, cap, ...(o.bare ? [] : [skip]));
  if (o.into) o.into.prepend(el);
  else document.body.append(el);
  requestAnimationFrame(() => el.classList.add("on"));

  const marks = [...(o.marks ?? [])].sort((a, b) => a.at - b.at);
  let over = false, said = 0, marked = 0, frame = 0, endedAt = 0, read = 0, quiet = 0, covers = false;
  /** A line is still being said, or read (with the sound off). */
  const busy = () => performance.now() < read || !!o.talking?.();
  // Only time in which the page could answer counts: a page frozen while the scene loads would use up the whole wait and lose
  // a clip that is already here. Never more than three waits by the clock.
  const put = performance.now();
  let waited = 0, ticked = put;
  const wait = window.setInterval(() => {
    const t = performance.now();
    waited += Math.min(t - ticked, 250);
    ticked = t;
    if (waited > FILM.wait * 1000 || t - put > FILM.wait * 3000) end(true);
  }, 100);
  const stop = () => {
    if (over) return;
    over = true;
    if (covers) covering--;
    window.clearInterval(wait);
    cancelAnimationFrame(frame);
    window.removeEventListener("keydown", key, true);
    v.pause();
    el.style.pointerEvents = "none";
  };
  let gone = false;
  const down = () => {
    if (gone) return;
    gone = true;
    stop();
    const till = performance.now() + 3000;
    const go = () => {
      if (el.classList.contains("white") && o.ready && !o.ready() && performance.now() < till) return void requestAnimationFrame(go);
      el.classList.remove("on");
      window.setTimeout(() => (v.removeAttribute("src"), v.load(), el.remove()), FILM.fade * 1000 + 50);
    };
    go();
  };
  const end = (live: boolean) => {
    if (over) return;
    // One that ends on white stays up, white, until the room has gone on (filmWatch).
    if (F.white && !live) stop(), el.classList.add("white");
    else down();
    o.done(live);
  };
  const step = () => {
    if (over) return;
    frame = requestAnimationFrame(step);
    while (marks[marked] && v.currentTime >= marks[marked]!.at) marks[marked++]!.f();
    const next = F.lines[said];
    // A clip shorter than its lines: the rest are said over its last frame, each when the one before it is done.
    // A voice that started late is let finish before the next line comes, too.
    if (next && (v.ended ? !busy() : v.currentTime >= next.at && !o.talking?.())) {
      said++;
      cap.innerHTML = "<b></b><p></p>";
      cap.querySelector("b")!.textContent = o.name?.(next.who) ?? next.who;
      cap.querySelector("p")!.textContent = next.text;
      cap.classList.add("on");
      el.classList.remove("unsaid");
      show(next);
      if (!F.sound) o.speak?.(next.who, next.text);
      read = performance.now() + (VOICE_SECONDS[`${next.who}|${next.text}`] ?? 1.2 + next.text.length * 0.045) * 1000;
    }
    // Said, and nothing follows it yet: its caption and its face go (a line with its own end, at that second of the clip).
    const until = (F.lines[said - 1] as FilmLine | undefined)?.until;
    if (until === undefined && busy()) quiet = 0;
    else if (cap.classList.contains("on") && (until !== undefined ? v.currentTime >= until || v.ended : F.clear !== undefined && performance.now() - (quiet ||= performance.now()) > F.clear * 1000)) {
      cap.classList.remove("on");
      el.classList.add("unsaid");
      const old = face;
      old?.classList.replace("on", "off");
      if (old) window.setTimeout(() => old.remove(), 400);
      face = mouth = null;
    }
    // By the voice itself; with the sound off, by the clock. A voice still on its way keeps the mouth shut.
    mouth?.draw(o.voiceAt?.(by) ?? (o.talking?.() ? -1 : (performance.now() - saidAt) / 1000));
    // The last frame holds until the last line has been said.
    if (!v.ended || said < F.lines.length || busy()) return;
    if (o.bare) return cancelAnimationFrame(frame);
    endedAt ||= performance.now();
    if (F.white || performance.now() - endedAt > FILM.hold * 1000) end(false);
  };
  const skipAsk = () => {
    if (!el.classList.contains("ask")) return void el.classList.add("ask");
    o.hush?.();
    end(false);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== " " && e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) skipAsk();
  };
  if (!o.bare) window.addEventListener("keydown", key, true);
  skip.onclick = (e) => (e.stopPropagation(), el.classList.add("ask"), skipAsk());
  if (!o.bare) el.onclick = () => el.classList.add("ask");
  v.addEventListener("playing", () => {
    if (over) return;
    window.clearInterval(wait);
    el.classList.add("playing");
    if (!o.into) (covers = true), covering++, (drawn = 0);
    o.start?.();
    if (F.sound) o.sound?.(v);
    frame = requestAnimationFrame(step);
  }, { once: true });
  v.addEventListener("error", () => end(true), { once: true });
  v.play().catch(() => end(true));
  return down;
}
