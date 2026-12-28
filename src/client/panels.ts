// Story panels (engine/panels.ts) on screen: a band across the middle, about a third of the screen tall, the map
// dimmed behind it; each picture cross-fades in, holds, and gives way to the next; a line, where a panel has one,
// as a caption on the band's lower edge with its voice. No taps, but for a set marked `tap`, whose last picture waits for one. Each set shows once a sitting: after that the
// room is told at once that it was seen. Until a picture is drawn, its card says what it shows.

import { NIGHT2 } from "../engine/night2.js";
import { CAMP, CREW } from "../engine/camp.js";
import { RUN2 } from "../engine/run2.js";
import { RUN1 } from "../engine/run1.js";
import { PANELS, TAP_WAIT, type Panel, type PanelSet, type PanelsId } from "../engine/panels.js";

let shownN = -1;
/** Takes a held strip down (PanelSet.strip.held), while one is up. */
let stripOff: (() => void) | null = null;
const seen = new Set<PanelsId>();

/** Each view: put the room's panels up if they are new. `done` tells the room they are over (or were seen before). */
/** A new room: its stills are numbered from 1 again, so none of them is taken for the last room's. */
export function panelsFresh() {
  shownN = -1;
}

export function panelsWatch(p: { id: PanelsId; n: number } | undefined, o: { done: (n: number, seen: boolean) => void; /** Says a line in its voice; returns the clip's length in seconds where it has one. */ speak: (who: string, text: string) => number | void; face: (who: string, text: string) => string | null; /** The name a caption shows for its speaker (a name not yet said reads "???"). */ name?: (who: string) => string }) {
  // A held strip goes when the room's view stops carrying it. And the count starts over: every room numbers its own stills from 1, so
  // the next room's first still (the wreck city's wide picture, after run 6's) must not be taken for one already shown.
  if (!p) return void ((shownN = -1), stripOff?.());
  if (p.n === shownN) return;
  shownN = p.n;
  const P: PanelSet = PANELS[p.id];
  if (seen.has(p.id) && !P.always) return o.done(p.n, true);
  seen.add(p.id);
  if (P.strip) return stripShow(P, p.n, o);
  const el = document.createElement("div");
  el.id = "panels";
  if (P.square) el.className = "square";
  else if ((P as PanelSet).whole) el.className = "whole";
  else if (P.shaped) el.className = "shaped";
  el.style.setProperty("--fade", `${P.fade}s`);
  const band = document.createElement("div");
  band.className = "band";
  const pics = P.panels.map((q) => {
    const c = document.createElement("div");
    c.className = "pic";
    c.innerHTML = `<i class="ph">${q.ph}<br><small>placeholder · ${q.slot}</small></i>`;
    const img = new Image();
    img.onload = () => ((c.style.backgroundImage = `url(story/${q.slot}.webp)`), c.classList.add("real"));
    img.src = `story/${q.slot}.webp`;
    // A shaped set: each picture keeps its own shape (so one fading out is never stretched to the next one's).
    const shape = (q as Panel).shape;
    if (shape) c.style.setProperty("--ar", `${shape[0] / shape[1]}`), c.style.setProperty("--tall", `${shape[2] * 100}vh`);
    for (const live of [(q as Panel).live ?? []].flat()) {
      // A living still: its light layer over it, pulsing and turning about its source (found under the picture's cover crop).
      const g = document.createElement("div");
      g.className = "live";
      g.style.setProperty("--live-sec", `${live.sec}s`);
      g.style.setProperty("--live-low", `${live.low}`);
      g.style.setProperty("--live-deg", `${live.deg}deg`);
      const ray = new Image();
      ray.onload = () => {
        const w = c.clientWidth, h = c.clientHeight, k = Math.max(w / ray.naturalWidth, h / ray.naturalHeight);
        g.style.transformOrigin = `${w / 2 + (live.at[0] - 0.5) * ray.naturalWidth * k}px ${h / 2 + (live.at[1] - 0.5) * ray.naturalHeight * k}px`;
        (g.style.backgroundImage = `url(story/${live.layer}.webp)`), g.classList.add("real");
      };
      ray.src = `story/${live.layer}.webp`;
      c.append(g);
    }
    band.append(c);
    return c;
  });
  const cap = document.createElement("div");
  cap.className = "cap";
  band.append(cap);
  el.append(band);
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
  let t = P.fade;
  P.panels.forEach((q, i) => {
    window.setTimeout(() => {
      // A cut: both pictures change at once, with no fade.
      if (q.cut) for (const c of [pics[i - 1], pics[i]]) c && (c.style.transition = "none");
      pics[i - 1]?.classList.remove("on");
      pics[i]!.classList.add("on");
      const line = (q as { line?: { who: string; text: string; draft?: true } }).line;
      cap.classList.toggle("on", !!line);
      // On a shaped set the caption sits on the picture's own lower edge.
      if (P.shaped) cap.style.bottom = `${Math.max(10, window.innerHeight - pics[i]!.getBoundingClientRect().bottom + 10)}px`;
      if (line) {
        const face = o.face(line.who, line.text);
        cap.innerHTML = `${face ? `<img src="${face}" alt="">` : ""}<span><b>${(o.name ?? ((w: string) => w))(line.who)}</b> ${line.text}${line.draft ? ` <i class="draft-mark">draft</i>` : ""}</span>`;
        o.speak(line.who, line.text);
      }
    }, (i === 0 ? 0 : t) * 1000);
    t += (i > 0 && !q.cut ? P.fade : 0) + q.hold;
  });
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    window.removeEventListener("keydown", key);
    el.classList.remove("on");
    o.done(p.n, false);
    window.setTimeout(() => el.remove(), P.fade * 1000 + 300);
  };
  const key = (e: KeyboardEvent) => (e.key === " " || e.key === "Enter") && end();
  if (!(P as PanelSet).tap) return void window.setTimeout(end, (t + P.fade) * 1000);
  // A set that waits: once its last picture is up a tap (or Space, or Enter) takes it down; a mark says so after a moment.
  const last = t - P.panels[P.panels.length - 1]!.hold;
  // Things to tap on the picture: a ring each; a tap plays its next lines as captions, one after another, and a tap elsewhere goes on.
  const lastPanel = P.panels[P.panels.length - 1] as Panel, lastPic = pics[pics.length - 1]!;
  let saying = 0;
  const sayAll = (lines: { who: string; text: string; thought?: true; draft?: true }[], ring: HTMLElement, more: boolean) => {
    window.clearTimeout(saying);
    const next = (k: number) => {
      const l = lines[k];
      if (!l || over) return cap.classList.remove("on"), void (more || ring.remove());
      const face = o.face(l.who, l.text), words = l.thought ? `<i>${l.text}</i>` : l.text;
      cap.innerHTML = `${face ? `<img src="${face}" alt="">` : ""}<span><b>${(o.name ?? ((w: string) => w))(l.who)}</b> ${words}${l.draft ? ` <i class="draft-mark">draft</i>` : ""}</span>`;
      cap.classList.add("on");
      const sec = l.thought ? 0 : o.speak(l.who, l.text) ?? 0;
      saying = window.setTimeout(() => next(k + 1), Math.max(1.3 + l.text.length * 0.05, sec + 0.4) * 1000);
    };
    next(0);
  };
  for (const sp of lastPanel.spots ?? []) {
    const ring = document.createElement("button");
    ring.className = "spot";
    ring.setAttribute("aria-label", `Look at the ${sp.id}`);
    ring.style.cssText = `left:${sp.at[0] * 100}%;top:${sp.at[1] * 100}%;height:${sp.r * 200}%`;
    let k = 0;
    ring.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      const lines = sp.taps[k++];
      if (lines) sayAll(lines, ring, k < sp.taps.length);
    });
    window.setTimeout(() => over || lastPic.append(ring), (last + 0.4) * 1000);
  }
  window.setTimeout(() => {
    el.addEventListener("pointerdown", end);
    window.addEventListener("keydown", key);
  }, (last + 0.4) * 1000);
  window.setTimeout(() => {
    if (over) return;
    const m = document.createElement("div");
    m.className = "tap";
    m.textContent = "Tap to go on";
    el.append(m);
  }, (last + TAP_WAIT.markSec) * 1000);
  window.setTimeout(end, (t + P.fade + TAP_WAIT.most) * 1000);
}

/**
 * A comic strip (PanelSet.strip): the picture's bands stacked as drawn, each coming and going by itself over the dimmed map. No taps.
 * A band is a window on the one picture, so the bands sit exactly as the artist placed them.
 */
function stripShow(P: PanelSet, n: number, o: { done: (n: number, seen: boolean) => void; name?: (who: string) => string }) {
  const S = P.strip!, [W, H] = S.size;
  const el = document.createElement("div");
  el.id = "panels";
  el.className = (S.held ? "strip held" : "strip") + (S.one ? " one" : "");
  el.style.setProperty("--fade", `${P.fade}s`);
  el.style.pointerEvents = "none";
  const page = document.createElement("div");
  page.className = "page";
  page.style.aspectRatio = `${W} / ${H}`;
  const bands = S.bands.map(([y0, y1], i) => {
    const b = document.createElement("div"), img = new Image(), w = W - S.inset * 2;
    const [s0, s1] = S.show?.[i] ?? [y0, y1], side = S.slide?.[i] ?? 0;
    b.className = "strip-band" + (side < 0 ? " from-left" : side > 0 ? " from-right" : "");
    b.style.cssText = `left:${(S.inset / W) * 100}%;width:${(w / W) * 100}%;top:${(s0 / H) * 100}%;height:${((s1 - s0) / H) * 100}%`;
    img.alt = "";
    img.src = `story/${S.slot}.webp`;
    img.style.cssText = `width:${(W / w) * 100}%;left:${(-S.inset / w) * 100}%;top:${(-y0 / (y1 - y0)) * 100}%`;
    b.append(img);
    if (S.line?.band === i) {
      const cap = document.createElement("div");
      cap.className = "cap on";
      cap.innerHTML = `<span><b>${(o.name ?? ((x: string) => x))(S.line.who)}</b> ${S.line.text}</span>`;
      b.append(cap);
    }
    page.append(b);
    return b;
  });
  el.append(page);
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
  for (const st of S.steps)
    window.setTimeout(() => {
      for (const i of st.off ?? []) bands[i]?.classList.remove("on"), S.one && bands[i]?.classList.add("gone");
      for (const i of st.on ?? []) bands[i]?.classList.add("on");
    }, (P.fade + st.at) * 1000);
  // The end: the bands still up go slowly, the dim with them, and the room goes on at once.
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    if (stripOff === end) stripOff = null;
    const last = S.steps[S.steps.length - 1]?.on ?? [];
    bands.forEach((b, i) => {
      if (last.includes(i)) b.style.transitionDuration = `${S.outFade}s`;
      b.classList.remove("on");
    });
    el.style.setProperty("--fade", `${S.outFade}s`);
    el.classList.remove("on");
    o.done(n, false);
    window.setTimeout(() => el.remove(), S.outFade * 1000 + 300);
  };
  window.setTimeout(end, (P.fade + S.out) * 1000);
  if (S.held) stripOff?.(), (stripOff = end), o.done(n, false);
}

// ------------------------------------------------------------------ wide portraits (Ladi, 1 Dec)

/**
 * A line that used to have a still and now plays on the map (Ladi, by the cutscene thread, 1 Dec): a wide portrait
 * strip over the dimmed map (or, for the gate man's, in the bottom third with the map clear) while the line plays, the line as its caption, as the shard throw's strip is shown. The
 * room is not paused and taps pass through. Lines one after another on the same strip keep it up. Keyed by speaker and
 * exact words; the strips are the cutscene thread's drafts for Ladi's review (story/<slot>.webp, 1536 by 512).
 */
export const WIDE = { on: 1, fade: 0.35, gap: 1.7 };
/** The strips shown low, in the bottom third: the gate man's only (Ladi, 3 Dec: "just the gate man's one"). */
export const WIDE_LOW = /^p2-arrival-e-/;
export function wideSlot(who: string, text: string): string | null {
  if (!WIDE.on) return null;
  if (who === "Outrider" && text === RUN1.end.lines[1]) return "p2-wide-eat-v1";
  // The offspring's arrival (run 2's ending on its board): the cutscene thread's seven strips, at the lines the story thread gave them
  // (docs/lanternfall/part2-offspring-arrival.md, 2 Dec). D, the calm eye, has no line of its own and rides Outrider's "Harder, then".
  const Y = RUN2.end.yard.lines, is = (l: { who: string; text: string } | undefined) => !!l && l.who === who && l.text === text;
  // Strip A rides Outrider's two lines and Rook's question between them; Rook's first line and his last thought are on the clear map.
  if (Y.lure.slice(1, 4).some(is)) return "p2-arrival-a-v1";
  if (Y.seen.slice(0, 2).some(is)) return "p2-arrival-b-v1";
  if (is(Y.fail[1])) return "p2-arrival-c-v1";
  if (is(Y.fail[2])) return "p2-arrival-d-v1";
  // E (v2, redrawn 3 Dec: the lamp hand, the gate man and the lantern man) rides the gate man's line (Ladi, 3 Dec 12:17 PM: "on the gate man's line not the lamp hands").
  if (is(Y.fail[0])) return "p2-arrival-e-v2";
  if (is(Y.grab[0])) return "p2-arrival-f-v1";
  if (is(Y.grab[1])) return "p2-arrival-g-v1";
  if (is(RUN2.end.yard.gate.whisper)) return "p2-arrival-h-v1";
  // The camp walk: Lumi's lantern in the lantern man's hand (C6, cropped to the strip), over his first line and Rook's thought (Ladi, 2 Dec); it is down before the lantern is thrown back, which is seen on the map.
  if (CAMP.says.lantern!.first.slice(0, 2).some((l) => (l.who === "Rook" ? who === "Rook" : who === CREW.lantern) && l.text === text)) return "part2-c6-v1";
  // The "she" strip (p2-wide-she-v2) is a night picture and the talk is the morning's now (the set of 7 Dec), so it rides nothing until it is redrawn by day or dropped (Ladi's call).
  // The ask's strip rides Outrider's two bubbles; Rook's condition and the hand are on the clear map.
  if (NIGHT2.ask.lines.slice(0, 2).some((l) => l.who === who && l.text === text)) return "p2-wide-ask-v1";
  return null;
}

let wide: { el: HTMLElement; cap: HTMLElement; slot: string; timer: number } | null = null;
/** Put `slot` up (or keep it up) with this caption for `ms`; it goes `WIDE.gap` seconds after its last line. */
export function wideLine(slot: string, capHtml: string, ms: number) {
  if (wide && wide.slot !== slot) {
    const old = wide;
    wide = null;
    clearTimeout(old.timer);
    old.el.classList.remove("on");
    window.setTimeout(() => old.el.remove(), WIDE.fade * 1000 + 300);
  }
  if (!wide) {
    const el = document.createElement("div");
    el.id = "panels";
    // The gate man's strip sits in the bottom third, the map clear, so the action shows (Ladi, 3 Dec). The rest stay across the middle over the dimmed map.
    el.className = WIDE_LOW.test(slot) ? "wide low" : "wide";
    el.style.setProperty("--fade", `${WIDE.fade}s`);
    el.style.pointerEvents = "none";
    const band = document.createElement("div"), pic = document.createElement("div"), cap = document.createElement("div");
    band.className = "band";
    pic.className = "pic on real";
    pic.style.backgroundImage = `url(story/${slot}.webp)`;
    cap.className = "cap on";
    band.append(pic, cap);
    el.append(band);
    document.body.append(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
    wide = { el, cap, slot, timer: 0 };
  }
  const w = wide;
  w.cap.innerHTML = capHtml;
  clearTimeout(w.timer);
  w.timer = window.setTimeout(() => {
    if (wide === w) wide = null;
    w.el.classList.remove("on");
    window.setTimeout(() => w.el.remove(), WIDE.fade * 1000 + 300);
  }, ms + WIDE.gap * 1000);
}
/** Take any wide portrait down at once (leaving the piece). */
export function wideOff() {
  if (!wide) return;
  clearTimeout(wide.timer);
  wide.el.remove();
  wide = null;
}
