// Story panels (engine/panels.ts) on screen: a band across the middle, about a third of the screen tall, the map
// dimmed behind it; each picture cross-fades in, holds, and gives way to the next; a line, where a panel has one,
// as a caption on the band's lower edge with its voice. No taps. Each set shows once a sitting: after that the
// room is told at once that it was seen. Until a picture is drawn, its card says what it shows.

import { PANELS, type PanelSet, type PanelsId } from "../engine/panels.js";

let shownN = -1;
const seen = new Set<PanelsId>();

/** Each view: put the room's panels up if they are new. `done` tells the room they are over (or were seen before). */
export function panelsWatch(p: { id: PanelsId; n: number } | undefined, o: { done: (n: number, seen: boolean) => void; speak: (who: string, text: string) => void; face: (who: string) => string | null }) {
  if (!p || p.n === shownN) return;
  shownN = p.n;
  if (seen.has(p.id)) return o.done(p.n, true);
  seen.add(p.id);
  const P: PanelSet = PANELS[p.id];
  const el = document.createElement("div");
  el.id = "panels";
  if (P.square) el.className = "square";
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
      pics[i - 1]?.classList.remove("on");
      pics[i]!.classList.add("on");
      const line = (q as { line?: { who: string; text: string } }).line;
      cap.classList.toggle("on", !!line);
      if (line) {
        const face = o.face(line.who);
        cap.innerHTML = `${face ? `<img src="${face}" alt="">` : ""}<span><b>${line.who}</b> ${line.text}</span>`;
        o.speak(line.who, line.text);
      }
    }, (i === 0 ? 0 : t) * 1000);
    t += (i > 0 ? P.fade : 0) + q.hold;
  });
  window.setTimeout(() => {
    el.classList.remove("on");
    o.done(p.n, false);
    window.setTimeout(() => el.remove(), P.fade * 1000 + 300);
  }, (t + P.fade) * 1000);
}
