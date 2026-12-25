// A face panel that talks: one drawing held still, with only the mouth and jaw redrawn as the voice goes (Ladi, 25 Dec: the
// portrait "was too jumpy as it shifted frame by frame"). The mouths and each line's track are made by tools/talking-faces.py
// (public/faces/talk/). A line with no track, or art that has not come, shows its plain panel (face-panels.ts).

import { loadedTalk, mouthAt, patches, type Talk } from "../engine/talking.js";

let talk: Talk | null = null, asked = false;
const art = new Map<string, HTMLImageElement>();

/** Fetches the tracks and the art of these lines (`who|text`), ahead of the scene they are in. */
export function talkAhead(lines: string[]) {
  const load = () => {
    for (const l of lines) {
      const f = talk?.lines[l]?.face;
      if (f) for (const s of [f, `${f}-mouth`]) if (!art.has(s)) art.set(s, Object.assign(new Image(), { src: `faces/talk/${s}.webp` }));
    }
  };
  if (asked) return load();
  asked = true;
  fetch("faces/talk/talk.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j) => ((talk = loadedTalk(j)), load()))
    .catch(() => (asked = false));
}

export interface TalkingFace {
  el: HTMLCanvasElement;
  /** Draws the mouth as it is this far into the voice (s); anything before or after it is a closed mouth. */
  draw: (sec: number) => void;
}

const ready = (i: HTMLImageElement | undefined) => (i?.complete && i.naturalWidth ? i : null);

/** The talking panel of a line, or null where it has none or is not here yet. */
export function talkingFace(who: string, text: string): TalkingFace | null {
  const L = talk?.lines[`${who}|${text}`], F = L && talk!.faces[L.face];
  const base = L && ready(art.get(L.face)), mouths = L && ready(art.get(`${L.face}-mouth`));
  if (!L || !F || !base || !mouths) return null;
  const el = document.createElement("canvas");
  el.width = F.w;
  el.height = F.h;
  const g = el.getContext("2d");
  if (!g) return null;
  g.drawImage(base, 0, 0);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = "";
  const draw = (sec: number) => {
    const m = still ? mouthAt(talk!, L, -1) : mouthAt(talk!, L, sec);
    const now = `${m.open.toFixed(2)} ${m.wide.toFixed(2)}`;
    if (now === last) return;
    last = now;
    for (const p of patches(talk!, m)) {
      g.globalAlpha = p.alpha;
      g.drawImage(mouths, p.wide * F.bw, p.open * F.bh, F.bw, F.bh, F.x, F.y, F.bw, F.bh);
    }
    g.globalAlpha = 1;
  };
  draw(-1);
  return { el, draw };
}
