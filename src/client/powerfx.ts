// Code-drawn power-up effects on the 2D overlay: tokens, earth walls, frozen orbs, the second
// beam of Double pull, freeze pulses, mud, and the aiming guide. No art assets.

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

export function drawPower(g: CanvasRenderingContext2D, cam: Camera, snap: GameSnapshot, prev: GameSnapshot | null, t: number, me: number, now: number, aim: Aim | null) {
  const pw = snap.power;
  if (!pw) return;
  const lerp = (a: number, z: number) => a + (z - a) * Math.min(1, t);
  g.save();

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
    if (aim.kind === "wall" || aim.kind === "freeze") {
      const R = POWER.placeReach;
      square(g, cam, mine.x - R, mine.y - R, mine.x + R + 1, mine.y + R + 1, col);
    }
    if (aim.hover) {
      const h = aim.hover;
      const col = aim.ok === false ? "#ff6a6a" : POWER_COLORS[aim.kind];
      if (aim.kind === "freeze") ground(g, cam, h.x + 0.5, h.y + 0.5, POWER.freezeRadius, col, 2, "rgba(214,241,255,0.12)");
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
