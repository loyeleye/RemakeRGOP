// Part 3's runs as top-down prototypes (the gameplay thread's), played on the maps thread's boards before any 3D: a flat
// canvas over the page, its own clock, and the engine in engine/p3run1.ts. Run 1, the gathering, is the first.
// Controls: tap or click the ground to walk; right-click, or Turn then a tap, to face that way; Space or the lantern
// button (or a tap on Rook) to open or shut; F, or a tap on a light in the beam, to pull it. Arrow keys turn too.
// ?p3=hungry.n:12,beacon.burn:0.3 sets any dial in P3R1 for a test.

import {
  P3R1,
  P3R1_WORDS,
  beamTiles,
  command,
  dark,
  FACES,
  glowR,
  ground,
  newState,
  ringR,
  step,
  type P,
  type P3R1State,
} from "../engine/p3run1.js";
import { BEACON_BOARD as BB } from "../engine/p3-beacon-board.js";

const TICK_MS = 600;

const CSS = `
#p3 { position: fixed; inset: 0; z-index: 60; background: #07070c; color: #eee6d2; font: 15px/1.35 system-ui, sans-serif; touch-action: none; user-select: none; }
#p3 canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#p3 .top { position: absolute; left: 0; right: 0; top: 0; display: flex; gap: 10px; align-items: center; padding: 10px 12px; padding-top: max(10px, env(safe-area-inset-top)); background: linear-gradient(#07070ccc, #07070c00); pointer-events: none; }
#p3 .top > * { pointer-events: auto; }
#p3 .title { font-weight: 600; }
#p3 .goal { opacity: .85; flex: 1; min-width: 0; }
#p3 .marks { letter-spacing: 3px; color: #f0a050; }
#p3 .beacon { width: 90px; height: 8px; border-radius: 4px; background: #333; overflow: hidden; flex: none; }
#p3 .beacon i { display: block; height: 100%; background: linear-gradient(90deg, #c6501e, #ffd36a); }
#p3 button { font: inherit; color: inherit; background: #2a2433; border: 1px solid #4b4160; border-radius: 10px; padding: 8px 12px; cursor: pointer; }
#p3 button.on { background: #6b5320; border-color: #d8a838; }
#p3 .pad { position: absolute; right: 12px; bottom: 12px; bottom: max(12px, env(safe-area-inset-bottom)); display: flex; gap: 8px; }
#p3 .pad button { min-width: 74px; min-height: 48px; }
#p3 .help, #p3 .draft { pointer-events: none; }
#p3 .help { position: absolute; left: 12px; bottom: 12px; bottom: max(12px, env(safe-area-inset-bottom)); max-width: min(52ch, 50vw); font-size: 13px; opacity: .7; }
#p3 .say { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); background: #120f18ee; border: 1px solid #4b4160; border-radius: 14px; padding: 16px 20px; text-align: center; max-width: min(90vw, 440px); }
#p3 .say b { display: block; font-size: 19px; margin-bottom: 6px; }
#p3 .say .btns { display: flex; gap: 8px; justify-content: center; margin-top: 12px; }
#p3 .draft { position: absolute; right: 12px; top: 52px; font-size: 11px; opacity: .55; }
@media (max-width: 640px) { #p3 .help { display: none; } #p3 .goal { font-size: 13px; } }
`;

/** Dials from the page's ?p3= (dots for nested keys), for tests. */
function dialsFromUrl() {
  const v = new URLSearchParams(location.search).get("p3");
  if (!v) return;
  for (const kv of v.split(/[,;]/)) {
    const [k, val] = kv.split(":");
    if (!k || val === undefined || isNaN(+val)) continue;
    const path = k.split(".");
    let o: Record<string, unknown> = P3R1 as unknown as Record<string, unknown>;
    for (const part of path.slice(0, -1)) o = (o[part] as Record<string, unknown>) ?? {};
    const last = path[path.length - 1]!;
    if (typeof o[last] === "number") o[last] = +val;
  }
}

interface Snap {
  rook: P;
  hungry: P[];
  shades: P[];
  lights: P[];
}
const snapOf = (s: P3R1State): Snap => ({
  rook: { ...s.rook },
  hungry: s.hungry.map((h) => ({ x: h.x, y: h.y })),
  shades: s.shades.map((h) => ({ x: h.x, y: h.y })),
  lights: s.lights.map((h) => ({ x: h.x, y: h.y })),
});
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

let running: { stop: () => void } | null = null;

/** Play a Part 3 prototype run over the page. onWin when he is back with her; onLeave on the ✕. */
export function playP3(run: 1, cb: { onWin: () => void; onLeave: () => void }) {
  running?.stop();
  dialsFromUrl();
  if (!document.getElementById("p3-css")) {
    const st = document.createElement("style");
    st.id = "p3-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const root = document.createElement("div");
  root.id = "p3";
  root.innerHTML = `
    <canvas></canvas>
    <div class="top"><button class="leave" aria-label="Leave">✕</button><span class="title"></span><span class="goal"></span><span class="marks" aria-label="Warmth"></span><span class="beacon" aria-label="The beacon"><i></i></span></div>
    <div class="draft">Prototype, top-down. Draft numbers on the maps thread's board.</div>
    <div class="help">Tap the ground to walk (it shuts the lantern). Right-click or the arrow keys, or Turn then a tap, to face a way. Space or Lantern to open and shut, standing. F, or a tap on a light in your beam, to pull it.</div>
    <div class="pad"><button class="turn">Turn</button><button class="lantern">Lantern</button><button class="pull">Pull</button></div>
    <div class="say" hidden></div>`;
  document.body.appendChild(root);
  const cv = root.querySelector("canvas")!, ctx = cv.getContext("2d")!;
  const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  q(".title").textContent = P3R1_WORDS.title;

  let s = newState();
  let prev = snapOf(s), cur = prev, lastTick = performance.now();
  let turnMode = false;
  let closeAt = 0;
  let stopped = false;
  const cam = { x: s.rook.x, y: s.rook.y };

  // The ground, drawn once per tile size.
  let groundCv: HTMLCanvasElement | null = null, groundT = 0;
  const F = BB.frame, W = F.x1 - F.x0 + 1, H = F.y1 - F.y0 + 1;
  const COL: Record<string, string> = { ".": "#8d8166", ",": "#5a5242", ":": "#6d6450", o: "#26221c", "~": "#1d3550", x: "#6e6248", P: "#2b2b30", w: "#4a4436" };
  function drawGround(T: number) {
    groundCv = document.createElement("canvas");
    groundCv.width = W * T;
    groundCv.height = H * T;
    const g = groundCv.getContext("2d")!;
    for (let y = F.y0; y <= F.y1; y++)
      for (let x = F.x0; x <= F.x1; x++) {
        const c = ground(x, y);
        g.fillStyle = COL[c] ?? "#4a4436";
        g.fillRect((x - F.x0) * T, (y - F.y0) * T, T + 0.5, T + 0.5);
        if (c === "o") {
          g.fillStyle = "#1a1713";
          g.fillRect((x - F.x0) * T + T * 0.15, (y - F.y0) * T + T * 0.55, T * 0.7, T * 0.3);
        }
      }
    groundT = T;
  }

  function hud() {
    q(".goal").textContent = s.touched ? "Now back to her." : P3R1_WORDS.goal;
    q(".marks").textContent = "●".repeat(Math.max(0, s.warmth)) + "○".repeat(Math.max(0, P3R1.warmth - s.warmth));
    q<HTMLElement>(".beacon i").style.width = `${Math.max(0, Math.min(100, s.level))}%`;
    q(".lantern").classList.toggle("on", s.open);
    q(".lantern").textContent = s.open ? "Shut" : "Open";
    q(".turn").classList.toggle("on", turnMode);
  }

  function say(html: string, btns: { label: string; fn: () => void; ghost?: boolean }[] = []) {
    const el = q(".say");
    el.innerHTML = html + (btns.length ? `<div class="btns">${btns.map((b, i) => `<button data-i="${i}" class="${b.ghost ? "ghost" : ""}">${b.label}</button>`).join("")}</div>` : "");
    el.hidden = false;
    el.querySelectorAll("button").forEach((b) => (b.onclick = () => btns[+b.dataset.i!]!.fn()));
  }
  const unsay = () => (q(".say").hidden = true);

  function doTick() {
    if (stopped) return;
    if (s.lost) {
      // The round again, after its close: it cost him the fire.
      if (performance.now() >= closeAt) {
        s = newState(s.tries + 1);
        prev = cur = snapOf(s);
        unsay();
        hud();
      }
      return;
    }
    if (s.won >= 0) return;
    prev = cur;
    step(s);
    cur = snapOf(s);
    lastTick = performance.now();
    const lost = s.lost as P3R1State["lost"];
    if (lost) {
      closeAt = performance.now() + P3R1.close * TICK_MS + 1200;
      say(`<b>${P3R1_WORDS.lost[lost.why]}</b>${P3R1_WORDS.again}.`);
    } else if (s.won >= 0) {
      say(`<b>${P3R1_WORDS.won}</b>Run 1 cleared in ${Math.round(s.won * 0.6)} s${s.tries ? `, after ${s.tries} ${s.tries === 1 ? "try" : "tries"}` : ""}.`, [
        { label: "Continue", fn: () => (stop(), cb.onWin()) },
        { label: "Play it again", fn: () => ((s = newState()), (prev = cur = snapOf(s)), unsay(), hud()), ghost: true },
      ]);
    }
    hud();
  }
  const timer = window.setInterval(doTick, TICK_MS);

  // Input.
  let T = 24, ox = 0, oy = 0;
  const toTile = (cx: number, cy: number): P => ({ x: Math.round((cx - ox) / T), y: Math.round((cy - oy) / T) });
  function tap(e: PointerEvent) {
    if (s.lost || s.won >= 0) return;
    const r = cv.getBoundingClientRect(), t = toTile(e.clientX - r.left, e.clientY - r.top);
    if (e.button === 2 || turnMode) {
      command(s, { t: "face", to: t });
      turnMode = false;
    } else if (t.x === s.rook.x && t.y === s.rook.y) command(s, { t: "open", on: !s.open });
    else {
      const l = s.lights.find((l) => l.state !== "eaten" && Math.round(l.x) === t.x && Math.round(l.y) === t.y);
      const inBeam = l && s.open && beamTiles(s.rook, s.face).some((b) => b.x === t.x && b.y === t.y);
      if (l && inBeam) command(s, { t: "pull", light: l.id });
      else command(s, { t: "walk", to: t });
    }
    hud();
  }
  const pullFirst = () => {
    const beam = beamTiles(s.rook, s.face);
    for (const b of beam) {
      const l = s.lights.find((l) => l.state !== "eaten" && Math.round(l.x) === b.x && Math.round(l.y) === b.y);
      if (l) return command(s, { t: "pull", light: l.id });
    }
  };
  const turnBy = (k: number) => {
    const i = FACES.findIndex((f) => f.x === s.face.x && f.y === s.face.y);
    const f = FACES[(i + k + 8) % 8]!;
    command(s, { t: "face", to: { x: s.rook.x + f.x, y: s.rook.y + f.y } });
  };
  cv.addEventListener("pointerdown", tap);
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  const onKey = (e: KeyboardEvent) => {
    if (e.key === " ") command(s, { t: "open", on: !s.open });
    else if (e.key === "f" || e.key === "F") pullFirst();
    else if (e.key === "ArrowLeft" || e.key === "q") turnBy(-1);
    else if (e.key === "ArrowRight" || e.key === "e") turnBy(1);
    else return;
    e.preventDefault();
    hud();
  };
  window.addEventListener("keydown", onKey);
  q(".lantern").onclick = () => (command(s, { t: "open", on: !s.open }), hud());
  q(".pull").onclick = () => (pullFirst(), hud());
  q(".turn").onclick = () => ((turnMode = !turnMode), hud());
  q(".leave").onclick = () => (stop(), cb.onLeave());

  // Drawing.
  function frame(now: number) {
    if (stopped) return;
    requestAnimationFrame(frame);
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) (cv.width = Math.round(w * dpr)), (cv.height = Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    T = Math.max(12, Math.round(Math.min(w, h) / 34));
    if (!groundCv || groundT !== T) drawGround(T);
    const a = Math.min(1, (now - lastTick) / TICK_MS);
    const rook = lerp(prev.rook, cur.rook, a);
    // Follow him, but keep the board's edge at the screen's edge where it can.
    const hw = w / 2 / T, hh = h / 2 / T;
    const clampC = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
    const want = { x: clampC(rook.x, F.x0 - 0.5 + hw, F.x1 + 0.5 - hw), y: clampC(rook.y, F.y0 - 0.5 + hh, F.y1 + 0.5 - hh) };
    cam.x += (want.x - cam.x) * 0.12;
    cam.y += (want.y - cam.y) * 0.12;
    ox = w / 2 - cam.x * T;
    oy = h / 2 - cam.y * T;
    const X = (x: number) => ox + x * T, Y = (y: number) => oy + y * T;
    ctx.fillStyle = "#07070c";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(groundCv!, X(F.x0 - 0.5), Y(F.y0 - 0.5));

    // The dark, with the light cut out of it: the beacon's glow, every lit wisp's glow, the beam.
    const g = glowR(s.level);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(X(0), Y(0), g * T, 0, Math.PI * 2, true);
    ctx.fillStyle = "rgba(4,4,10,0.72)";
    ctx.fill("evenodd");
    ctx.restore();
    // Light inside the glow: warm.
    const grd = ctx.createRadialGradient(X(0), Y(0), 0, X(0), Y(0), g * T);
    grd.addColorStop(0, "rgba(255,190,90,0.28)");
    grd.addColorStop(1, "rgba(255,170,70,0.04)");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(X(0), Y(0), g * T, 0, Math.PI * 2);
    ctx.fill();
    // The glow's edge shows on the ground.
    ctx.strokeStyle = "rgba(255,200,90,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(X(0), Y(0), g * T, 0, Math.PI * 2);
    ctx.stroke();
    // The ring's path, faint.
    ctx.strokeStyle = "rgba(200,60,60,0.25)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(X(0), Y(0), ringR(s.level) * T, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lit wisps' glows.
    s.lights.forEach((l, i) => {
      if (l.state !== "lit") return;
      const p = lerp(prev.lights[i]!, cur.lights[i]!, a);
      const rg = ctx.createRadialGradient(X(p.x), Y(p.y), 0, X(p.x), Y(p.y), P3R1.glow * T);
      rg.addColorStop(0, "rgba(255,240,180,0.35)");
      rg.addColorStop(1, "rgba(255,240,180,0.02)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), P3R1.glow * T, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,240,180,0.6)";
      ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // The beam.
    if (s.open) {
      ctx.fillStyle = "rgba(255,225,120,0.33)";
      for (const b of beamTiles(s.rook, s.face)) ctx.fillRect(X(b.x - 0.5), Y(b.y - 0.5), T, T);
    }
    // His path.
    ctx.fillStyle = "rgba(230,220,200,0.35)";
    for (const p of s.path) ctx.fillRect(X(p.x) - 2, Y(p.y) - 2, 4, 4);

    // The post and its fire.
    ctx.fillStyle = "#1b1b20";
    ctx.fillRect(X(-0.45), Y(-0.45), T * 0.9, T * 0.9);
    const fl = 0.75 + 0.25 * Math.sin(now / 130) * Math.sin(now / 57);
    ctx.fillStyle = `rgba(255,${150 + 60 * fl},60,1)`;
    ctx.beginPath();
    ctx.arc(X(0), Y(0), T * 0.38 * fl, 0, Math.PI * 2);
    ctx.fill();
    // The touch tiles, until touched.
    if (!s.touched) {
      ctx.strokeStyle = "rgba(255,230,150,0.5)";
      for (const [x, y] of BB.run1.touch) ctx.strokeRect(X(x - 0.4), Y(y - 0.4), T * 0.8, T * 0.8);
    }

    // The full ones: lying still, swollen, bright.
    for (const f of s.full) {
      const br = 0.9 + 0.1 * Math.sin(now / 900 + f.x);
      ctx.fillStyle = "rgba(240,214,150,0.85)";
      ctx.beginPath();
      ctx.ellipse(X(f.x), Y(f.y), (P3R1.full.size / 2) * T * br, (P3R1.full.size / 2.6) * T * br, f.x * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,240,200,0.9)";
      ctx.stroke();
    }

    // Sleeping and lit wisps.
    s.lights.forEach((l, i) => {
      if (l.state === "eaten") return;
      const p = lerp(prev.lights[i]!, cur.lights[i]!, a);
      ctx.fillStyle = l.state === "lit" ? "#fff6cf" : "rgba(170,200,230,0.55)";
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), T * (l.state === "lit" ? 0.32 : 0.22), 0, Math.PI * 2);
      ctx.fill();
    });

    // The hungry ones: thin, dim, 5 across. A turn is the tell.
    s.hungry.forEach((hh, i) => {
      const p = lerp(prev.hungry[i]!, cur.hungry[i]!, a), r = (P3R1.hungry.size / 2) * T;
      const hot = hh.mode === "shard", eat = hh.mode === "eat" || hh.mode === "food";
      ctx.fillStyle = hot ? "rgba(90,30,36,0.92)" : eat ? "rgba(70,62,80,0.9)" : "rgba(52,50,64,0.88)";
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = hot ? 3 : 1.5;
      ctx.strokeStyle = hot ? "#ff5a4a" : "rgba(160,150,190,0.7)";
      ctx.stroke();
      ctx.lineWidth = 2;
      // Its facing: where it turns is where it goes.
      ctx.strokeStyle = hot ? "#ff8a6a" : "rgba(220,210,240,0.8)";
      ctx.beginPath();
      ctx.moveTo(X(p.x), Y(p.y));
      ctx.lineTo(X(p.x) + Math.cos(hh.face) * r * 1.1, Y(p.y) + Math.sin(hh.face) * r * 1.1);
      ctx.stroke();
    });

    // The nightshades: the dark's own, hunting him in it.
    s.shades.forEach((sh, i) => {
      if (sh.gone > 0) return;
      const p = lerp(prev.shades[i]!, cur.shades[i]!, a), wob = Math.sin(now / 300 + i) * 0.08;
      ctx.fillStyle = "rgba(10,6,20,0.9)";
      ctx.beginPath();
      ctx.arc(X(p.x), Y(p.y), T * (0.55 + wob), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = sh.on ? "rgba(200,140,255,0.95)" : "rgba(140,110,200,0.55)";
      ctx.lineWidth = sh.on ? 2.5 : 1.2;
      ctx.stroke();
    });

    // Solenne, waiting on the camp road, gloved.
    ctx.fillStyle = "#6a4fa0";
    ctx.beginPath();
    ctx.arc(X(P3R1.her.x), Y(P3R1.her.y), T * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d9c8ff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rook, and his lantern.
    const dk = dark(s);
    ctx.fillStyle = dk ? "#6a5a48" : "#9a8064";
    ctx.beginPath();
    ctx.arc(X(rook.x), Y(rook.y), T * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e8dcc4";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = s.open ? "#ffd76a" : "#5d5040";
    ctx.beginPath();
    ctx.arc(X(rook.x + s.face.x * 0.42), Y(rook.y + s.face.y * 0.42), T * 0.16, 0, Math.PI * 2);
    ctx.fill();
    if (turnMode) {
      ctx.strokeStyle = "rgba(255,230,150,0.6)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(X(rook.x), Y(rook.y), T * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  requestAnimationFrame(frame);
  hud();
  // For the test bots: the state, and where a tile is on the screen.
  (window as unknown as { __p3?: unknown }).__p3 = { state: () => s, screen: (p: P) => ({ x: ox + p.x * T, y: oy + p.y * T }) };

  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    window.removeEventListener("keydown", onKey);
    root.remove();
    running = null;
    delete (window as unknown as { __p3?: unknown }).__p3;
  }
  running = { stop };
  void run;
}
