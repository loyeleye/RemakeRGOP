// The wreck city's look (Part 2, runs 7 to 9): the maps thread's dressing of city-dress.ts's blocks, so the place reads as
// a real low-grounds city at night and not a block-out. Drawn in code, 0 Spark. The story thread's look: built in and out
// of fallen island, tilted slabs of island rock as footings and walls, old masonry reused upside down and on its side,
// low-grounds timber, cloth and hood cloth patched over it; ragged, never clean; nothing that reads as sky work (no
// legible markings, no sky-style lamps). The order's wall stays the opposite (city-dress.ts's dressed stone).
//
// What is here: four kinds of front (island rock, reused masonry, timber, daub with cloth), each a storey to its picture
// with a shuttered window in its upper half; the roofs as patched timber, cloth and rock slabs; the ground as worn
// cobbles, gutters and mud in the streets and trodden earth and refuse in the alleys; and a height-dark for materials,
// so a lamp's pool lights the street and the foot of a front, not a roof above it. Nothing here changes play.

import * as THREE from "three";

/** A small seeded random. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, seed: number, repeat = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, rng(seed));
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Grit and soot over a picture: specks, and damp running down from the top. */
function weather(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, soot = 0.35) {
  for (let i = 0; i < w * h * 0.06; i++) {
    const v = 60 + r() * 150;
    g.fillStyle = `rgba(${v},${v - 6},${v - 14},${0.12 + r() * 0.18})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  for (let i = 0; i < 10; i++) {
    const x = r() * w, len = h * (0.2 + r() * 0.5), gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, `rgba(20,18,16,${soot})`);
    gr.addColorStop(1, "rgba(20,18,16,0)");
    g.fillStyle = gr;
    g.fillRect(x - 3 - r() * 8, 0, 6 + r() * 16, len);
  }
}

/** Where each front's shutter is on its picture (x, y, w, h of 256). */
const SHUTTERS: [number, number, number, number][] = [[96, 30, 56, 62], [100, 28, 52, 60], [98, 30, 58, 60], [104, 26, 50, 58]];

/** A shuttered window in the storey's upper half: a timber frame, two leaves of boards, a crack of dark (or warm) between. */
function shutter(g: CanvasRenderingContext2D, r: () => number, x: number, y: number, w: number, h: number) {
  g.fillStyle = "#2a221b";
  g.fillRect(x - 6, y - 6, w + 12, h + 12);
  for (const [sx, sw] of [[x, w / 2 - 2], [x + w / 2 + 2, w / 2 - 2]] as const) {
    const v = 70 + r() * 40;
    g.fillStyle = `rgb(${v + 14},${v},${v - 14})`;
    g.fillRect(sx, y, sw, h);
    g.strokeStyle = "rgba(25,20,15,0.8)";
    g.lineWidth = 2;
    for (let k = 1; k < 4; k++) g.beginPath(), g.moveTo(sx + (sw * k) / 4, y), g.lineTo(sx + (sw * k) / 4, y + h), g.stroke();
  }
  // the crack between the leaves (dark here; where someone is up, its light is frontGlow's)
  g.fillStyle = "#0c0a08";
  g.fillRect(x + w / 2 - 2, y + 2, 4, h - 4);
  // the sill
  g.fillStyle = "#3a3026";
  g.fillRect(x - 10, y + h + 4, w + 20, 6);
}

/** Front 0: island rock, tilted slabs fitted together, dark seams, a small shutter. Front 1: masonry reused (courses at odds, blocks on their sides, a carved stone upside down and worn smooth), patched with timber. Front 2: low-grounds boards. Front 3: daub over rubble, flaking, hood cloth hung over its gaps. */
export function frontTex(kind: number) {
  return canvasTex(256, 256, (g, r) => {
    if (kind === 0) {
      g.fillStyle = "#9a948a";
      g.fillRect(0, 0, 256, 256);
      // slabs: big tilted polygons, each its own grey-brown, wrapping round so the picture repeats
      for (let i = 0; i < 9; i++) {
        const cx = r() * 256, cy = r() * 256, rx = 40 + r() * 60, ry = 30 + r() * 50, a = (r() - 0.5) * 0.8, v = 120 + r() * 70;
        for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
          g.save();
          g.translate(cx + ox, cy + oy);
          g.rotate(a);
          g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
          g.strokeStyle = "rgba(30,26,22,0.85)";
          g.lineWidth = 3;
          g.beginPath();
          const n = 5 + Math.floor(r() * 3);
          for (let k = 0; k < n; k++) {
            const t = (k / n) * Math.PI * 2, rr = 0.75 + r() * 0.3;
            g.lineTo(Math.cos(t) * rx * rr, Math.sin(t) * ry * rr);
          }
          g.closePath();
          g.fill();
          g.stroke();
          // the rock's grain
          g.strokeStyle = "rgba(60,54,46,0.35)";
          g.lineWidth = 1;
          for (let k = 0; k < 4; k++) g.beginPath(), g.moveTo(-rx * 0.6, (r() - 0.5) * ry), g.lineTo(rx * 0.6, (r() - 0.5) * ry), g.stroke();
          g.restore();
        }
      }
      shutter(g, r, ...SHUTTERS[0]!);
    } else if (kind === 1) {
      g.fillStyle = "#6a6258";
      g.fillRect(0, 0, 256, 256);
      // courses of mismatched blocks: some tall, some laid on their sides
      let y = 0;
      while (y < 256) {
        const ch = 22 + r() * 26;
        let x = -r() * 40;
        while (x < 256) {
          const w = 28 + r() * 60, v = 130 + r() * 80, side = r() < 0.2;
          g.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
          g.fillRect(x + 2, y + 2, (side ? w * 0.5 : w) - 4, ch - 4);
          // a carved stone upside down, its carving worn past reading
          if (r() < 0.08) {
            g.strokeStyle = "rgba(70,64,56,0.5)";
            g.lineWidth = 2;
            g.beginPath();
            g.arc(x + w / 2, y + ch / 2, ch * 0.3, 0, Math.PI);
            g.stroke();
          }
          x += side ? w * 0.5 : w;
        }
        y += ch;
      }
      // a patch of boards where the stone gave out
      const px = r() * 160, py = 140 + r() * 60;
      for (let k = 0; k < 5; k++) {
        const v = 80 + r() * 30;
        g.fillStyle = `rgb(${v + 16},${v},${v - 16})`;
        g.fillRect(px + k * 16, py, 14, 60);
      }
      shutter(g, r, ...SHUTTERS[1]!);
    } else if (kind === 2) {
      g.fillStyle = "#4e3e2e";
      g.fillRect(0, 0, 256, 256);
      // boards, upright, each its own brown, a few short and pieced
      for (let x = 0; x < 256; ) {
        const w = 14 + r() * 12, v = 84 + r() * 46;
        g.fillStyle = `rgb(${v + 22},${v + 4},${v - 14})`;
        g.fillRect(x + 1, 0, w - 2, 256);
        g.strokeStyle = "rgba(40,30,20,0.4)";
        g.lineWidth = 1;
        for (let k = 0; k < 3; k++) g.beginPath(), g.moveTo(x + 3 + r() * (w - 6), 0), g.lineTo(x + 3 + r() * (w - 6), 256), g.stroke();
        if (r() < 0.25) (g.fillStyle = "rgba(20,15,10,0.8)"), g.fillRect(x + 1, 60 + r() * 150, w - 2, 2);
        x += w;
      }
      // the rails across, and a stone footing (island rock) under it
      g.fillStyle = "#3a2c1e";
      g.fillRect(0, 118, 256, 10);
      g.fillStyle = "#7c766c";
      g.fillRect(0, 214, 256, 42);
      for (let k = 0; k < 6; k++) (g.fillStyle = "rgba(40,36,30,0.7)"), g.fillRect(r() * 256, 214, 3, 42);
      shutter(g, r, ...SHUTTERS[2]!);
    } else {
      g.fillStyle = "#a0907a";
      g.fillRect(0, 0, 256, 256);
      // daub, uneven, and where it has flaked the rubble behind shows
      for (let i = 0; i < 60; i++) {
        const x = r() * 256, y = r() * 256, rad = 8 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, r() < 0.5 ? "rgba(70,60,50,0.3)" : "rgba(200,190,170,0.25)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      for (let i = 0; i < 5; i++) {
        const x = r() * 220, y = 120 + r() * 110, w = 20 + r() * 40, h = 14 + r() * 24;
        for (let k = 0; k < 6; k++) {
          const v = 90 + r() * 60;
          g.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
          g.fillRect(x + r() * w, y + r() * h, 6 + r() * 10, 5 + r() * 7);
        }
      }
      // hood cloth hung over a gap: dyed once, faded, patched
      const cx = 20 + r() * 150, cw = 60 + r() * 50, hue = [[120, 70, 50], [70, 80, 90], [110, 100, 60]][Math.floor(r() * 3)]!;
      g.fillStyle = `rgb(${hue[0]},${hue[1]},${hue[2]})`;
      g.beginPath();
      g.moveTo(cx, 110);
      g.lineTo(cx + cw, 110);
      g.lineTo(cx + cw - 6, 210);
      for (let k = 6; k >= 0; k--) g.lineTo(cx + (cw * k) / 6, 205 + (k % 2) * 8);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(255,240,210,0.12)";
      g.fillRect(cx + cw * 0.2, 130, cw * 0.25, 30);
      g.strokeStyle = "rgba(30,20,15,0.6)";
      g.lineWidth = 1;
      g.strokeRect(cx + cw * 0.2, 130, cw * 0.25, 30);
      shutter(g, r, ...SHUTTERS[3]!);
    }
    weather(g, r, 256, 256, kind === 2 ? 0.2 : 0.4);
  }, 300 + kind);
}

/** Roofs, 4 tiles to the picture: timber decks, cloth stretched and weighted with stones, slabs of rock, patched. */
export function roofTex() {
  return canvasTex(512, 512, (g, r) => {
    g.fillStyle = "#3e3a36";
    g.fillRect(0, 0, 512, 512);
    // patches, each a kind
    for (let i = 0; i < 26; i++) {
      const x = r() * 512, y = r() * 512, w = 60 + r() * 140, h = 50 + r() * 120, kind = r();
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        const X = x + ox, Y = y + oy;
        if (X > 512 || Y > 512 || X + w < 0 || Y + h < 0) continue;
        if (kind < 0.4) {
          // planks
          for (let k = 0; k < w; k += 12) {
            const v = 70 + r() * 40;
            g.fillStyle = `rgb(${v + 14},${v + 2},${v - 10})`;
            g.fillRect(X + k, Y, 11, h);
          }
        } else if (kind < 0.7) {
          // cloth, sagging, weighed down at its corners
          const v = [[96, 70, 56], [70, 76, 84], [96, 92, 66], [60, 56, 52]][Math.floor(r() * 4)]!;
          g.fillStyle = `rgb(${v[0]},${v[1]},${v[2]})`;
          g.fillRect(X, Y, w, h);
          const gr = g.createRadialGradient(X + w / 2, Y + h / 2, 0, X + w / 2, Y + h / 2, Math.max(w, h) / 2);
          gr.addColorStop(0, "rgba(0,0,0,0.25)");
          gr.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = gr;
          g.fillRect(X, Y, w, h);
          for (const [sx, sy] of [[X + 4, Y + 4], [X + w - 12, Y + 4], [X + 4, Y + h - 12], [X + w - 12, Y + h - 12]]) (g.fillStyle = "#77706a"), g.fillRect(sx!, sy!, 9, 8);
        } else {
          // a slab of rock laid flat
          const v = 100 + r() * 50;
          g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
          g.beginPath();
          g.moveTo(X + r() * 20, Y);
          g.lineTo(X + w, Y + r() * 20);
          g.lineTo(X + w - r() * 20, Y + h);
          g.lineTo(X, Y + h - r() * 20);
          g.closePath();
          g.fill();
          g.strokeStyle = "rgba(25,22,20,0.8)";
          g.lineWidth = 3;
          g.stroke();
        }
      }
    }
    weather(g, r, 512, 512, 0.15);
  }, 71);
}

/** Lay `amount` of the dark on everything above `from` (world y), fading in over `over`: for a material duskify already darkens, so a pool on the ground does not light the roofs over it. */
export function heightDark(mat: THREE.Material, from: number, amount: number, over = 2.5) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace(
      "uAlpha * duskDark(vDuskW)",
      `uAlpha * max(duskDark(vDuskW), ${amount.toFixed(3)} * smoothstep(${from.toFixed(2)}, ${(from + over).toFixed(2)}, vDuskY))`,
    );
  };
  mat.customProgramCacheKey = () => `hd${from}|${amount}|${key}`;
  mat.needsUpdate = true;
}

/**
 * The ground, one picture for the board, `px` to a tile: worn cobbles laid in courses across each street (not a grid
 * to each tile), a gutter of dark wet along the fronts, mud and ruts down the middle; trodden earth in the alleys with
 * puddles and refuse; nothing under the blocks. `at(x, y)` is the board's character at a tile (its corner tile at 0, 0).
 */
export function cityGroundTex(w: number, h: number, px: number, at: (x: number, y: number) => string, colors: { street: string; alley: string; under: string; beyond: string }) {
  return canvasTex(w * px, h * px, (g, r) => {
    const street = (c: string) => c === "." || c === "P" || c === "L" || c === "B";
    const alley = (c: string) => c === ":" || c === "w" || c === "@" || c === "~";
    const open = (c: string) => street(c) || alley(c);
    g.fillStyle = colors.under;
    g.fillRect(0, 0, w * px, h * px);
    // streets: their base, then cobbles scattered in courses (jittered, so no tile grid shows)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = at(x, y), X = x * px, Y = y * px;
        if (c === "#" || c === "G") {
          g.fillStyle = colors.beyond;
          g.fillRect(X, Y, px, px);
          continue;
        }
        if (street(c)) (g.fillStyle = colors.street), g.fillRect(X, Y, px, px);
        else if (alley(c)) (g.fillStyle = colors.alley), g.fillRect(X, Y, px, px);
      }
    const s = px / 3.2;
    for (let Y = 0; Y < h * px; Y += s * 0.92) {
      const off = r() * s;
      for (let X = -off; X < w * px; X += s * (0.85 + r() * 0.3)) {
        const tx = Math.floor((X + s / 2) / px), ty = Math.floor((Y + s / 2) / px);
        if (!street(at(tx, ty))) continue;
        const v = 92 + r() * 66;
        g.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
        g.beginPath();
        g.ellipse(X + s / 2 + (r() - 0.5) * 1.5, Y + s / 2 + (r() - 0.5) * 1.5, s * (0.36 + r() * 0.1), s * (0.32 + r() * 0.1), r() * 3, 0, Math.PI * 2);
        g.fill();
        // a few gone, mud where they were
        if (r() < 0.035) (g.fillStyle = "rgba(60,48,36,0.55)"), g.beginPath(), g.ellipse(X + s / 2, Y + s / 2, s * 0.45, s * 0.4, 0, 0, Math.PI * 2), g.fill();
      }
    }
    // gutters along the fronts, and mud and wet in the alleys, puddles here and there, refuse in the corners
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = at(x, y), X = x * px, Y = y * px;
        if (!open(c)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (open(at(x + dx, y + dy))) continue;
          const gr = dx ? g.createLinearGradient(dx > 0 ? X + px : X, 0, dx > 0 ? X + px * 0.6 : X + px * 0.4, 0) : g.createLinearGradient(0, dy > 0 ? Y + px : Y, 0, dy > 0 ? Y + px * 0.6 : Y + px * 0.4);
          gr.addColorStop(0, "rgba(22,18,14,0.75)");
          gr.addColorStop(1, "rgba(22,18,14,0)");
          g.fillStyle = gr;
          g.fillRect(X, Y, px, px);
        }
        if (alley(c)) {
          for (let k = 0; k < 6; k++) {
            const v = 40 + r() * 60;
            g.fillStyle = `rgba(${v + 10},${v},${v - 8},0.55)`;
            g.fillRect(X + r() * (px - 2), Y + r() * (px - 2), 1 + r() * 2.5, 1 + r() * 2.5);
          }
          if (r() < 0.12) {
            // refuse: rags, a broken pot, straw
            g.fillStyle = r() < 0.5 ? "rgba(110,90,60,0.8)" : "rgba(80,70,64,0.8)";
            g.fillRect(X + r() * px * 0.6, Y + r() * px * 0.6, px * 0.3, px * 0.18);
          }
        }
        if (r() < (alley(c) ? 0.06 : 0.025)) {
          // a puddle: dark, a glint of sky on it
          const cx = X + r() * px, cy = Y + r() * px, rx = px * (0.3 + r() * 0.5), ry = rx * (0.5 + r() * 0.3);
          g.fillStyle = "rgba(18,20,24,0.85)";
          g.beginPath();
          g.ellipse(cx, cy, rx, ry, r() * 3, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "rgba(150,160,180,0.18)";
          g.beginPath();
          g.ellipse(cx - rx * 0.2, cy - ry * 0.2, rx * 0.4, ry * 0.25, 0.3, 0, Math.PI * 2);
          g.fill();
        }
      }
    // the streets' wear down the middle: a darker trodden band
    for (let i = 0; i < w * h * 0.08; i++) {
      const x = r() * w, y = r() * h;
      if (!street(at(Math.floor(x), Math.floor(y)))) continue;
      g.fillStyle = "rgba(50,42,34,0.12)";
      g.beginPath();
      g.ellipse(x * px, y * px, px * (0.4 + r() * 0.8), px * (0.3 + r() * 0.6), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }, 91, false);
}

/** The light through a front's shutter where someone is still up: the crack, and a little spill round the leaves (white on black, a mask). */
export function frontGlowTex(kind: number) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 256);
    const [x, y, w, h] = SHUTTERS[kind]!, cx = x + w / 2;
    const gr = g.createRadialGradient(cx, y + h / 2, 0, cx, y + h / 2, h * 0.7);
    gr.addColorStop(0, "rgba(255,255,255,0.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(x - 10, y - 10, w + 20, h + 20);
    g.fillStyle = "#fff";
    g.fillRect(cx - 2, y + 2, 4, h - 4);
  }, 500 + kind);
}

/**
 * A few windows lit from inside, through the dark (after duskify, so the night does not take them): which ones is
 * fixed by where they are (one storey and two tiles to a window), about `share` of them, warm, a slow small flicker.
 */
export function windowGlow(mat: THREE.MeshStandardMaterial, mask: THREE.Texture, share = 0.22, color = "#ffb25a") {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  const u = { uWinMask: { value: mask }, uWinColor: { value: new THREE.Color(color) }, uWinTime: WINDOW_TIME };
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uWinMask; uniform vec3 uWinColor; uniform float uWinTime;")
      .replace(
        "#include <fog_fragment>",
        `{ vec2 cell = floor(vDuskW / 2.0) + floor(vDuskY / 2.0) * 17.0;
    float on = step(${(1 - share).toFixed(3)}, fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453));
    float fl = 0.85 + 0.15 * sin(uWinTime * 2.3 + cell.x * 1.7 + cell.y);
    gl_FragColor.rgb += uWinColor * texture2D(uWinMask, vMapUv).r * on * fl * 1.4; }
#include <fog_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `win|${key}`;
  mat.needsUpdate = true;
}
/** The scene's time for the windows' flicker (city-dress.ts steps it). */
export const WINDOW_TIME = { value: 0 };
