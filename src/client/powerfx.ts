// Code-drawn power-up effects on the 2D overlay: tokens, earth walls, frozen orbs, the second
// beam of Double pull, freeze pulses, mud, and the aiming guide. No art assets.

import { Tile, type Board } from "../engine/board.js";
import type { GameSnapshot } from "../engine/game.js";
import { POWER, POWER_COLORS, type PowerKind } from "../engine/powerups.js";
import type { Camera } from "./view3d.js";
import { GUILD_COLORS } from "./view3d.js";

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
