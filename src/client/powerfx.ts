// Code-drawn power-up effects on the 2D overlay: tokens, earth walls, frozen orbs, the second
// beam of Double pull, freeze pulses, mud, and the aiming guide. No art assets.

import { Tile, type Board } from "../engine/board.js";
import type { GameSnapshot } from "../engine/game.js";
import { POWER, POWER_COLORS, type PowerKind } from "../engine/powerups.js";
import type { Camera } from "./view3d.js";
import { GUILD_COLORS, bugModelReady, tokenModelReady } from "./view3d.js";

export interface Aim {
  kind: PowerKind;
  /** The tile under the pointer, if any. */
  hover: { x: number; y: number } | null;
  /** Whether the hovered spot will take it. */
  ok?: boolean;
}

/** A freeze pulse seen at this time (ms), so it can grow over half a second. */
const pulsesSeen = new Map<string, number>();

export function drawPower(g: CanvasRenderingContext2D, cam: Camera, board: Board, snap: GameSnapshot, prev: GameSnapshot | null, t: number, me: number, now: number, aim: Aim | null) {
  const pw = snap.power;
  if (!pw) return;
  const lerp = (a: number, z: number) => a + (z - a) * Math.min(1, t);
  // Where each wisp is drawn this frame.
  const at = new Map<number, { x: number; y: number }>();
  for (const w of snap.wisps) {
    const pv = prev?.wisps.find((q) => q.id === w.id);
    at.set(w.id, { x: (pv ? lerp(pv.x, w.x) : w.x) + 0.5, y: (pv ? lerp(pv.y, w.y) : w.y) + 0.5 });
  }
  g.save();

  // Flares: a soft glow while they warm up, then a ring of fire in the guild's colour.
  for (const f of pw.flares) {
    const col = GUILD_COLORS[f.guild]!;
    if (f.lit > 0) {
      const pulse = 0.25 + 0.15 * Math.sin(now / 150);
      ground(g, cam, f.x + 0.5, f.y + 0.5, f.r + 0.5, col, 2, hexA(col, pulse));
    } else {
      const flick = 0.45 + 0.2 * Math.sin(now / 70) + 0.1 * Math.sin(now / 23);
      ground(g, cam, f.x + 0.5, f.y + 0.5, f.r + 0.5, POWER_COLORS.flare, 4, hexA(col, flick));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + now / 900;
        const b = cam.toScreen(f.x + 0.5 + Math.cos(a) * (f.r + 0.5), f.y + 0.5 + Math.sin(a) * (f.r + 0.5), 0);
        const top = cam.toScreen(f.x + 0.5 + Math.cos(a) * (f.r + 0.5), f.y + 0.5 + Math.sin(a) * (f.r + 0.5), 0.5 + 0.3 * Math.sin(now / 90 + i * 2));
        g.strokeStyle = i % 2 ? POWER_COLORS.flare : col;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(b.x, b.y);
        g.lineTo(top.x, top.y);
        g.stroke();
      }
    }
  }

  // Tide: ripples under rival orbs that are slowed on water.
  for (const w of snap.wisps) {
    const slowed = pw.tide.some((v, gd) => v > 0 && gd !== w.guild) && board.tile({ x: w.x, y: w.y }) === Tile.Water && !pw.solar.some(([id]) => id === w.id);
    if (!slowed) continue;
    const c = at.get(w.id)!;
    for (let k = 0; k < 2; k++) {
      const ph = ((now / 900 + k / 2) % 1);
      ground(g, cam, c.x, c.y, 0.3 + ph * 0.9, `rgba(46,196,199,${1 - ph})`, 2, null);
    }
  }

  // Static chain: a crackling line from each wisp to the one it follows.
  for (const [id, lead] of pw.chain) {
    const a = at.get(id), b = at.get(lead);
    if (!a || !b) continue;
    zap(g, cam.toScreen(a.x, a.y, 0.75), cam.toScreen(b.x, b.y, 0.75), now);
  }
  for (const id of pw.drift) {
    const c = at.get(id);
    if (!c) continue;
    const s = cam.toScreen(c.x, c.y, 0.75);
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 3; i++) {
      const a = now / 120 + i * 2.1;
      g.fillRect(s.x + Math.cos(a) * 12, s.y + Math.sin(a) * 12, 2, 2);
    }
  }

  // Solar charged orbs: a gold ring with rays, turning.
  for (const [id, left] of pw.solar) {
    const c = at.get(id);
    if (!c) continue;
    const s = cam.toScreen(c.x, c.y, 0.75);
    const r = Math.max(11, cam.scale * 0.6);
    g.globalAlpha = left <= 5 && Math.floor(now / 150) % 2 === 0 ? 0.4 : 1;
    g.strokeStyle = POWER_COLORS.solar;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(s.x, s.y, r, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + now / 700;
      g.beginPath();
      g.moveTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
      g.lineTo(s.x + Math.cos(a) * (r + 6), s.y + Math.sin(a) * (r + 6));
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Coasting under Inertia: a short pink streak behind the orb.
  for (const id of pw.coast) {
    const w = snap.wisps.find((q) => q.id === id);
    const c = at.get(id);
    if (!w || !c) continue;
    const a = cam.toScreen(c.x, c.y, 0.75), b = cam.toScreen(c.x - (w.x - w.px) * 1.2, c.y - (w.y - w.py) * 1.2, 0.75);
    g.strokeStyle = hexA(POWER_COLORS.inertia, 0.8);
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke();
  }

  // Earth walls: a block of earth drawn from its projected corners.
  for (const w of pw.walls) block(g, cam, w.x, w.y, 1.3, w.left <= 4 && Math.floor(now / 150) % 2 === 0 ? "#7d9a3a" : "#6b8a2e", "#4f6a20", "#a6c84a");

  // Freeze pulses: a ring that grows to its radius over half a second.
  for (const p of pw.pulses) {
    const k = `${snap.tick}:${p.x},${p.y}`;
    if (!pulsesSeen.has(k)) pulsesSeen.set(k, now);
    const age = (now - pulsesSeen.get(k)!) / 500;
    if (age > 1.4) continue;
    const r = p.r * Math.min(1, age);
    ground(g, cam, p.x + 0.5, p.y + 0.5, r, `rgba(214,241,255,${Math.max(0, 1 - age * 0.7)})`, 3, null);
  }
  if (pulsesSeen.size > 40) pulsesSeen.clear();

  // Frozen orbs: a pale six-point frame round each.
  const frozen = new Map(pw.frozen);
  for (const w of snap.wisps) {
    if (!frozen.has(w.id)) continue;
    const c = cam.toScreen(w.x + 0.5, w.y + 0.5, 0.75);
    const r = Math.max(10, cam.scale * 0.55);
    g.strokeStyle = "#e8f7ff";
    g.fillStyle = "rgba(214,241,255,0.28)";
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      g.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }

  // Tokens: a spinning, bobbing diamond in the power-up's colour.
  for (const tk of pw.tokens) {
    if (tokenModelReady(tk.kind)) continue;
    const bob = Math.sin(now / 300 + tk.id) * 0.15;
    const c = cam.toScreen(tk.x + 0.5, tk.y + 0.5, 0.9 + bob);
    const base = cam.toScreen(tk.x + 0.5, tk.y + 0.5, 0);
    const r = Math.max(12, cam.scale * 0.55);
    const spin = Math.cos(now / 400 + tk.id);
    const fading = tk.until - snap.tick <= 6 && Math.floor(now / 200) % 2 === 0;
    g.globalAlpha = fading ? 0.4 : 1;
    g.fillStyle = "rgba(0,0,0,0.3)";
    g.beginPath();
    g.ellipse(base.x, base.y, r * 0.7, r * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    g.shadowColor = POWER_COLORS[tk.kind];
    g.shadowBlur = 18;
    g.fillStyle = POWER_COLORS[tk.kind];
    g.strokeStyle = "#ffffff";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(c.x, c.y - r * 1.3);
    g.lineTo(c.x + r * Math.abs(spin) + 2, c.y);
    g.lineTo(c.x, c.y + r * 1.3);
    g.lineTo(c.x - r * Math.abs(spin) - 2, c.y);
    g.closePath();
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.globalAlpha = 1;
  }

  // Fetcher lantern bugs (placeholder until the model exists): a glowing body with two flapping
  // wings, a thin line to the orb they're after, and the orb held under them once they carry it.
  for (const b of pw.bugs ?? []) {
    const x = lerp(b.px, b.x) + 0.5, y = lerp(b.py, b.y) + 0.5;
    const s = cam.toScreen(x, y, b.carrying ? 1.6 : 1.0);
    const r = Math.max(9, cam.scale * 0.4);
    if (!b.carrying) {
      const w = snap.wisps.find((o) => o.id === b.wisp);
      if (w) {
        const ws = cam.toScreen(w.x + 0.5, w.y + 0.5, 0.5);
        g.strokeStyle = "rgba(255,179,71,0.45)";
        g.setLineDash([3, 5]);
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(ws.x, ws.y);
        g.stroke();
        g.setLineDash([]);
      }
    }
    if (bugModelReady()) continue;
    const flap = Math.abs(Math.sin(now * 0.03 + b.id));
    g.fillStyle = "rgba(255,240,210,0.6)";
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(s.x + side * r * 0.9, s.y - r * 0.4, r * 0.8, r * (0.25 + 0.35 * flap), side * 0.5, 0, Math.PI * 2);
      g.fill();
    }
    g.shadowColor = POWER_COLORS.fetch;
    g.shadowBlur = 14;
    g.fillStyle = POWER_COLORS.fetch;
    g.beginPath();
    g.arc(s.x, s.y, r * 0.55, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
  }

  // Offspring: asleep, a closed eye with its wake-up countdown; awake, a dark body with one eye.
  for (const e of pw.eyes) {
    const x = lerp(e.px, e.x) + 0.5, y = lerp(e.py, e.y) + 0.5;
    const s = cam.toScreen(x, y, 1.1);
    const r = Math.max(14, cam.scale * 0.9);
    if (e.wake > 0) {
      ground(g, cam, x, y, 1.2, POWER_COLORS.eye, 2, "rgba(40,0,20,0.35)");
      g.strokeStyle = POWER_COLORS.eye;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(s.x, s.y, r * 0.7, r * 0.12, 0, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#fff";
      g.font = `700 ${Math.max(12, r * 0.6)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.fillText(String(Math.ceil((e.wake * 600) / 1000)), s.x, s.y - r * 0.5);
      continue;
    }
    const base = cam.toScreen(x, y, 0);
    g.fillStyle = "rgba(0,0,0,0.45)";
    g.beginPath();
    g.ellipse(base.x, base.y, r, r * 0.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#14070f";
    g.strokeStyle = POWER_COLORS.eye;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(s.x, s.y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // The eye: white, a red iris that looks the way it faces.
    const look = e.face;
    g.fillStyle = e.warnLeft > 0 ? `rgba(255,${Math.round(120 + 120 * (e.warnLeft / 5))},${Math.round(120 + 120 * (e.warnLeft / 5))},1)` : "#f4ecd8";
    g.beginPath();
    g.ellipse(s.x, s.y, r * 0.62, r * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = POWER_COLORS.eye;
    g.beginPath();
    g.arc(s.x + Math.cos(look) * r * 0.22, s.y + Math.sin(look) * r * 0.15, r * 0.24, 0, Math.PI * 2);
    g.fill();
    // Staring: its cone, brighter as the eye charges (the run 4 eye).
    if (e.warn !== null) {
      const k = 1 - e.warnLeft / 5;
      g.beginPath();
      const o = cam.toScreen(x, y, 0.05);
      g.moveTo(o.x, o.y);
      for (let i = 0; i <= 12; i++) {
        const a = e.face - POWER.eyeCone / 2 + (i / 12) * POWER.eyeCone;
        const q = cam.toScreen(x + Math.cos(a) * (POWER.eyeSight + 0.5), y + Math.sin(a) * (POWER.eyeSight + 0.5), 0.05);
        g.lineTo(q.x, q.y);
      }
      g.closePath();
      g.fillStyle = `rgba(255,${Math.round(220 - 160 * k)},${Math.round(200 - 160 * k)},${0.15 + 0.35 * k})`;
      g.fill();
      g.strokeStyle = "rgba(255,59,107,0.8)";
      g.lineWidth = 2;
      g.stroke();
    }
  }

  // Lamplighters: Double pull's gold ring and second beam, Mud's brown ring.
  for (const pl of snap.players) {
    const x = lerp(pl.px, pl.x) + 0.5, y = lerp(pl.py, pl.y) + 0.5;
    if (pl.double) ground(g, cam, x, y, 0.75, POWER_COLORS.double, 3, null);
    if (pl.mud) ground(g, cam, x, y, 0.6, POWER_COLORS.mud, 4, "rgba(110,80,40,0.35)");
    if (pl.chain) ground(g, cam, x, y, 0.9, POWER_COLORS.chain, 2, null);
    if (pl.inertia) ground(g, cam, x, y, 1.05, POWER_COLORS.inertia, 2, null);
    if (pl.solar) ground(g, cam, x, y, 1.2, POWER_COLORS.solar, 3, "rgba(255,210,58,0.15)");
    if (pl.beam2 !== undefined && pl.beam2 !== null) {
      const w = snap.wisps.find((q) => q.id === pl.beam2);
      if (!w) continue;
      const pw0 = prev?.wisps.find((q) => q.id === w.id);
      const wx = (pw0 ? lerp(pw0.x, w.x) : w.x) + 0.5, wy = (pw0 ? lerp(pw0.y, w.y) : w.y) + 0.5;
      const a = cam.toScreen(x, y, 1.6), b = cam.toScreen(wx, wy, 0.75);
      g.strokeStyle = GUILD_COLORS[pl.guild]!;
      g.lineWidth = 3;
      g.setLineDash([8, 6]);
      g.lineDashOffset = -now / 40;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.setLineDash([]);
    }
  }

  // Darkness: everything goes black but the light round your own orbs and the brazier.
  if (pw.dark && pw.dark.in === 0) darkness(g, cam, board, snap, at, me, now);

  // Aiming: where it can go, and what it will cover.
  const mine = snap.players.find((p) => p.id === me);
  if (aim && mine) {
    const col = POWER_COLORS[aim.kind];
    if (aim.kind === "wall" || aim.kind === "freeze" || aim.kind === "flare" || aim.kind === "inertia") {
      const R = aim.kind === "inertia" ? POWER.inertiaReach : POWER.placeReach;
      square(g, cam, mine.x - R, mine.y - R, mine.x + R + 1, mine.y + R + 1, col);
    }
    if (aim.hover) {
      const h = aim.hover;
      const col = aim.ok === false ? "#ff6a6a" : POWER_COLORS[aim.kind];
      if (aim.kind === "freeze") ground(g, cam, h.x + 0.5, h.y + 0.5, POWER.freezeRadius, col, 2, "rgba(214,241,255,0.12)");
      if (aim.kind === "flare") ground(g, cam, h.x + 0.5, h.y + 0.5, POWER.flareRadius + 0.5, col, 2, "rgba(255,90,46,0.15)");
      square(g, cam, h.x, h.y, h.x + 1, h.y + 1, col, "rgba(255,255,255,0.25)");
    }
  }
  g.restore();
}

/** A circle on the ground, as a projected polygon. */
function ground(g: CanvasRenderingContext2D, cam: Camera, cx: number, cy: number, r: number, stroke: string, width: number, fill: string | null) {
  g.beginPath();
  const n = Math.max(24, Math.min(72, Math.round(r * 8)));
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = cam.toScreen(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.05);
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  }
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  g.strokeStyle = stroke;
  g.lineWidth = width;
  g.stroke();
}

/** A rectangle of tiles on the ground. */
function square(g: CanvasRenderingContext2D, cam: Camera, x0: number, y0: number, x1: number, y1: number, stroke: string, fill?: string) {
  const pts = [cam.toScreen(x0, y0, 0.05), cam.toScreen(x1, y0, 0.05), cam.toScreen(x1, y1, 0.05), cam.toScreen(x0, y1, 0.05)];
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  if (fill) {
    g.fillStyle = fill;
    g.fill();
  }
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.setLineDash([6, 5]);
  g.stroke();
  g.setLineDash([]);
}

/** A block standing on tile (x, y), height h, drawn as its visible faces. */
function block(g: CanvasRenderingContext2D, cam: Camera, x: number, y: number, h: number, side: string, dark: string, top: string) {
  const m = 0.06;
  const c = (dx: number, dy: number, z: number) => cam.toScreen(x + dx, y + dy, z);
  const face = (pts: { x: number; y: number }[], fill: string) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 1;
    g.stroke();
  };
  // The camera looks north from the south, so the south face and the top show.
  face([c(m, 1 - m, 0), c(1 - m, 1 - m, 0), c(1 - m, 1 - m, h), c(m, 1 - m, h)], side);
  face([c(m, m, 0), c(m, 1 - m, 0), c(m, 1 - m, h), c(m, m, h)], dark);
  face([c(1 - m, m, 0), c(1 - m, 1 - m, 0), c(1 - m, 1 - m, h), c(1 - m, m, h)], dark);
  face([c(m, m, h), c(1 - m, m, h), c(1 - m, 1 - m, h), c(m, 1 - m, h)], top);
}

/** A colour with an alpha, from #rrggbb. */
function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}

/** A jagged spark line between two points, redrawn each frame so it crackles. */
function zap(g: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, now: number) {
  const n = 6;
  const seed = Math.floor(now / 70);
  g.strokeStyle = POWER_COLORS.chain;
  g.lineWidth = 2.5;
  g.shadowColor = "#ffffff";
  g.shadowBlur = 8;
  g.beginPath();
  g.moveTo(a.x, a.y);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const j = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const off = (j - Math.floor(j) - 0.5) * 10;
    g.lineTo(a.x + (b.x - a.x) * k - (b.y - a.y) * 0.0 + off, a.y + (b.y - a.y) * k + off);
  }
  g.lineTo(b.x, b.y);
  g.stroke();
  g.shadowBlur = 0;
}

let mask: HTMLCanvasElement | null = null;

function darkness(g: CanvasRenderingContext2D, cam: Camera, board: Board, snap: GameSnapshot, at: Map<number, { x: number; y: number }>, me: number, now: number) {
  const pw = snap.power!;
  const mine = snap.players.find((p) => p.id === me);
  const dpr = g.getTransform().a || 1;
  mask ??= document.createElement("canvas");
  if (mask.width !== Math.round(cam.w * dpr) || mask.height !== Math.round(cam.h * dpr)) {
    mask.width = Math.round(cam.w * dpr);
    mask.height = Math.round(cam.h * dpr);
  }
  const m = mask.getContext("2d")!;
  m.setTransform(dpr, 0, 0, dpr, 0, 0);
  m.globalCompositeOperation = "source-over";
  m.clearRect(0, 0, cam.w, cam.h);
  m.fillStyle = "rgba(4,3,10,0.95)";
  m.fillRect(0, 0, cam.w, cam.h);
  m.globalCompositeOperation = "destination-out";
  const hole = (x: number, y: number, r: number) => {
    // Soft edges: a few rings, the inner ones fully clear.
    for (let k = 0; k < 4; k++) {
      const rr = r * (1 - k * 0.07);
      m.fillStyle = `rgba(0,0,0,${0.35 + k * 0.2})`;
      m.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const p = cam.toScreen(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0);
        if (i === 0) m.moveTo(p.x, p.y);
        else m.lineTo(p.x, p.y);
      }
      m.fill();
    }
  };
  hole(board.center.x + 0.5, board.center.y + 0.5, POWER.lightBrazier);
  const solar = new Set(pw.solar.map(([id]) => id));
  for (const w of snap.wisps) {
    const c = at.get(w.id)!;
    if (solar.has(w.id)) hole(c.x, c.y, POWER.lightSolar);
    else if (w.guild === mine?.guild) hole(c.x, c.y, POWER.lightOrb);
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(mask, 0, 0);
  g.restore();
  if (!mine) return;
  // Yourself, faintly, so you know where you are.
  const s = cam.toScreen(mine.x + 0.5, mine.y + 0.5, 1);
  g.fillStyle = "rgba(255,240,200,0.5)";
  g.beginPath();
  g.arc(s.x, s.y, 4, 0, Math.PI * 2);
  g.fill();
  // Nightshades: at half warmth or less, out of the light, they stand by you, jumping tile to tile each tick.
  if ((mine.warmth ?? 100) <= 50) {
    for (let i = 0; i < 3; i++) {
      const h = Math.sin((snap.tick + 1) * 91.7 + i * 37.1) * 43758.5;
      const f = h - Math.floor(h);
      const a = f * Math.PI * 2;
      const d = 1 + ((f * 7) % 1) * 1.5;
      shade(g, cam, mine.x + 0.5 + Math.cos(a) * d, mine.y + 0.5 + Math.sin(a) * d, now);
    }
  }
}

/** A nightshade: a blurred dark human outline. */
function shade(g: CanvasRenderingContext2D, cam: Camera, x: number, y: number, now: number) {
  const base = cam.toScreen(x, y, 0);
  const top = cam.toScreen(x, y, 1.8);
  const h = base.y - top.y;
  g.save();
  g.filter = "blur(1px)";
  g.fillStyle = `rgba(20,16,32,${0.75 + 0.1 * Math.sin(now / 90)})`;
  g.strokeStyle = "rgba(180,170,230,0.75)";
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(top.x, top.y + h * 0.12, h * 0.12, h * 0.13, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(top.x - h * 0.2, base.y);
  g.quadraticCurveTo(top.x - h * 0.25, top.y + h * 0.3, top.x, top.y + h * 0.27);
  g.quadraticCurveTo(top.x + h * 0.25, top.y + h * 0.3, top.x + h * 0.2, base.y);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

/** When each guild's bonfire score was last seen, so the ring can flash in their colour. */
let fireFlash: { guild: number; at: number } | null = null;
let lastFireTick = -1;

/**
 * Match-type marks that don't need power-ups: the Bonfire ring (and where it goes next), and a
 * gold crown of sparks on the golden wisp.
 */
export function drawMatch(g: CanvasRenderingContext2D, cam: Camera, snap: GameSnapshot, prev: GameSnapshot | null, t: number, now: number) {
  const fire = snap.bonfire;
  if (fire) {
    if (fire.scored !== null && snap.tick !== lastFireTick) fireFlash = { guild: fire.scored, at: now };
    lastFireTick = snap.tick;
    const cx = fire.x + 0.5;
    const cy = fire.y + 0.5;
    const flash = fireFlash && now - fireFlash.at < 700 ? 1 - (now - fireFlash.at) / 700 : 0;
    const flicker = 0.75 + 0.25 * Math.sin(now / 90) * Math.sin(now / 37);
    ground(g, cam, cx, cy, fire.r, `rgba(255, 150, 50, ${0.7 + 0.3 * flicker})`, 5, `rgba(255, 120, 30, ${0.2 + 0.08 * flicker})`);
    ground(g, cam, cx, cy, fire.r - 0.35, "rgba(255, 220, 120, 0.5)", 2, null);
    if (flash > 0) ground(g, cam, cx, cy, fire.r + 0.3 * (1 - flash), hexA(GUILD_COLORS[fireFlash!.guild] ?? "#ffffff", flash), 5, null);
    // Flames licking up around the rim.
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + now / 2400;
      const h = 0.45 + 0.45 * Math.abs(Math.sin(now / 160 + i * 1.7));
      const b = cam.toScreen(cx + Math.cos(a) * fire.r, cy + Math.sin(a) * fire.r, 0.05);
      const top = cam.toScreen(cx + Math.cos(a) * fire.r, cy + Math.sin(a) * fire.r, 0.05 + h);
      g.strokeStyle = i % 2 ? "rgba(255, 210, 90, 0.8)" : "rgba(255, 110, 30, 0.8)";
      g.lineWidth = 4;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(b.x, b.y);
      g.lineTo(top.x, top.y);
      g.stroke();
    }
    // Where it goes next, in its last few ticks: a dashed, blinking ring.
    if (fire.next && fire.moveIn <= 8) {
      g.setLineDash([6, 6]);
      g.globalAlpha = Math.floor(now / 250) % 2 ? 0.9 : 0.45;
      ground(g, cam, fire.next.x + 0.5, fire.next.y + 0.5, fire.r, "rgba(255, 190, 90, 1)", 2, null);
      g.setLineDash([]);
      g.globalAlpha = 1;
    }
  }
  const lerp = (a: number, z: number) => a + (z - a) * Math.min(1, t);
  for (const w of snap.wisps) {
    if (!w.gold) continue;
    const pv = prev?.wisps.find((q) => q.id === w.id);
    const x = (pv ? lerp(pv.x, w.x) : w.x) + 0.5;
    const y = (pv ? lerp(pv.y, w.y) : w.y) + 0.5;
    const s = cam.toScreen(x, y, 0.75);
    const r = Math.max(13, cam.scale * 0.7);
    const glow = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 1.6);
    glow.addColorStop(0, "rgba(255, 225, 120, 0.55)");
    glow.addColorStop(1, "rgba(255, 200, 60, 0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(s.x, s.y, r * 1.6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffd75a";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(s.x, s.y, r, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#fff6c8";
    for (let i = 0; i < 6; i++) {
      const a = now / 500 + (i / 6) * Math.PI * 2;
      const d = r + 3 + 3 * Math.sin(now / 200 + i);
      g.fillRect(s.x + Math.cos(a) * d - 1.5, s.y + Math.sin(a) * d - 1.5, 3, 3);
    }
    g.font = "bold 12px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#ffe48a";
    g.fillText("×5", s.x, s.y - r - 6);
  }
}
