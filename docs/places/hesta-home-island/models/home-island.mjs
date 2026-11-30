// node home-island.mjs OUT.glb STONE.webp GROUND.webp : blockout of Hesta's home island a century ago (first flashback), for looks and stills.
// Plan space: x east, z south, 1 unit = 1 m, origin the town square. Heights: the plateau at 0, the north ridge at +5, the quarry pool's water at -5.2.
// The places: the quarry pool and the ledge (F1a, F1b, F2), the lamp house on the square (F3), her family's house (F4, F7), the Speaking Edge (F5).
import { group, box, quad, tri, tube, write } from '../../crew-yard/models/proc.mjs';
const [out, STONE, GROUND] = process.argv.slice(2);
const Bk = group(), Kb = group(), St = group(), Ld = group(), T = group(), Rk = group(), Q = group(), Wa = group(), Hs = group(), Rf = group(), Dr = group(), Cl = group(), Tr = group(), Lp = group(), Gd = group(), Pv = group(), Wd = group();
const inIsle = (x, z) => (x / 62) ** 2 + (z / 42) ** 2 <= 1 + 0.06 * Math.sin(Math.atan2(z, x) * 3);
const QX0 = -44, QX1 = -26, QZ0 = -22, QZ1 = -8;      // the quarry cut
const inQ = (x, z) => x > QX0 && x < QX1 && z > QZ0 && z < QZ1;
const ridge = (x, z) => ((x + 8) / 46) ** 2 + ((z + 34) / 13) ** 2 <= 1 || (x > -47 && x < -23 && z > -32 && z < -22);   // the north ridge, +5, reaching the quarry's north wall
const S = 2;
for (let x = -66; x < 66; x += S) for (let z = -46; z < 46; z += S) {
  const cx = x + 1, cz = z + 1; if (!inIsle(cx, cz) || inQ(cx, cz)) continue;
  const y = ridge(cx, cz) ? 5 : 0, uv = (a, b) => [a / 4, b / 4];
  quad(ridge(cx, cz) ? Rk : T, [[x, y, z + S], uv(x, z + S)], [[x + S, y, z + S], uv(x + S, z + S)], [[x + S, y, z], uv(x + S, z)], [[x, y, z], uv(x, z)]);
  if (y === 5) for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const nx = cx + dx, nz = cz + dz;
    if (inIsle(nx, nz) && !ridge(nx, nz) && !inQ(nx, nz)) { const ex = dx > 0 ? x + S : dx < 0 ? x : null, ez = dz > 0 ? z + S : dz < 0 ? z : null;
      if (ex !== null) quad(Rk, [[ex, 0, z], [0, 0]], [[ex, 0, z + S], [0.5, 0]], [[ex, 5, z + S], [0.5, 1.25]], [[ex, 5, z], [0, 1.25]]);
      else quad(Rk, [[x, 0, ez], [0, 0]], [[x + S, 0, ez], [0.5, 0]], [[x + S, 5, ez], [0.5, 1.25]], [[x, 5, ez], [0, 1.25]]); } }
}
// the island's rock: an outline ring narrowing down into the cloud
const ring = (rx, rz, y) => Array.from({ length: 64 }, (_, k) => { const a = k / 64 * 2 * Math.PI, f = Math.sqrt(1 + 0.06 * Math.sin(a * 3)); return [Math.cos(a) * rx * f, y, Math.sin(a) * rz * f]; });
const R0 = ring(62, 42, 0.02), R1 = ring(60, 40, -6), R2 = ring(44, 28, -18), R3 = ring(16, 10, -34);
for (const [A, B] of [[R0, R1], [R1, R2], [R2, R3]]) for (let k = 0; k < 64; k++) { const j = (k + 1) % 64;
  quad(Rk, [A[k], [k / 8, A[k][1] / 4]], [B[k], [k / 8, B[k][1] / 4]], [B[j], [(k + 1) / 8, B[j][1] / 4]], [A[j], [(k + 1) / 8, A[j][1] / 4]]); }
// the quarry: sheer cut walls down to the water, a flat bank on its south side, cut steps down to it, and the ledge out from the ridge
const wallQ = (x0, z0, x1, z1, top, bot) => { const L = Math.hypot(x1 - x0, z1 - z0); quad(Q, [[x0, bot, z0], [0, 0]], [[x1, bot, z1], [L / 2, 0]], [[x1, top, z1], [L / 2, (top - bot) / 2]], [[x0, top, z0], [0, (top - bot) / 2]]); };
wallQ(QX0, QZ0, QX1, QZ0, 5, -7); wallQ(QX1, QZ0, QX1, QZ1, 0, -7); wallQ(QX1, QZ1, QX0, QZ1, 0, -7); wallQ(QX0, QZ1, QX0, QZ0, 0, -7);
// the bank (F2): a wide flat paved floor along the whole south side, 0.4 above the water, 18 x 4.5 m (x -44..-26, z -12.5..-8, wall to wall),
// with a low kerb along its water edge so it reads as a floor
box(Bk, [-35, -6.0, -10.25], [9, 1.2, 2.25], 0.5); box(Kb, [-35.6, -4.72, -12.35], [8.4, 0.08, 0.15], 1);
// the steps (F1b, F2): 12 cut steps down the east wall from the town rim to the bank, each 0.4 rise, 0.5 run, 1.2 wide (x -27.4..-26.2),
// from z -18.6 at the top to z -12.6, landing on the bank's east end
for (let k = 0; k < 12; k++) { const top = -0.4 * (k + 1), z0 = -18.6 + 0.5 * k; box(St, [-26.8, (top - 5.2) / 2, z0 + 0.25], [0.6, (top + 5.2) / 2, 0.25], 1);
  box(Kb, [-26.82, top - 0.05, z0 + 0.48], [0.62, 0.05, 0.03], 1); box(Kb, [-27.41, top - 0.2, z0 + 0.25], [0.012, 0.2, 0.25], 1); }   // a dark nose on each tread and a dark band down each step's open side
quad(Wa, [[QX0, -5.2, QZ1], [0, 0]], [[QX1, -5.2, QZ1], [1, 0]], [[QX1, -5.2, QZ0], [1, 1]], [[QX0, -5.2, QZ0], [0, 1]]);
// the ledge (F1a, F1b): a slab jutting 3.2 m out over open water from the top of the north wall, 2.4 wide, its top 10.2 above the water, on a corbel
box(Ld, [-36, 4.8, -20.4], [1.2, 0.2, 1.6], 1); box(Ld, [-36, 4.25, -21.6], [1.0, 0.35, 0.4], 1);
// buildings: limewashed houses with terracotta roofs, blue doors; a roof is a ridge along the longer side
const house = (x0, z0, x1, z1, h, door, opt = {}) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, b = opt.base ?? 0;
  box(Hs, [cx, b + h / 2, cz], [hx, h / 2, hz], 0.5);
  const alongX = hx >= hz, rh = Math.min(hx, hz) * 0.55, e = 0.35, y0 = b + h;
  if (alongX) { const P = (sx, sz, up) => [cx + sx * (hx + e), y0 + up, cz + sz * (hz + e)], Rr = (sx) => [cx + sx * (hx + e), y0 + rh, cz];
    quad(Rf, [P(-1, 1, 0), [0, 0]], [P(1, 1, 0), [1, 0]], [Rr(1), [1, 1]], [Rr(-1), [0, 1]]); quad(Rf, [P(1, -1, 0), [0, 0]], [P(-1, -1, 0), [1, 0]], [Rr(-1), [1, 1]], [Rr(1), [0, 1]]);
    for (const sx of [-1, 1]) tri(Hs, [[cx + sx * hx, y0, cz + hz], [0, 0]], [[cx + sx * hx, y0 + rh - 0.1, cz], [0.5, 0.5]], [[cx + sx * hx, y0, cz - hz], [1, 0]]); }
  else { const P = (sx, sz, up) => [cx + sx * (hx + e), y0 + up, cz + sz * (hz + e)], Rr = (sz) => [cx, y0 + rh, cz + sz * (hz + e)];
    quad(Rf, [P(1, 1, 0), [0, 0]], [P(1, -1, 0), [1, 0]], [Rr(-1), [1, 1]], [Rr(1), [0, 1]]); quad(Rf, [P(-1, -1, 0), [0, 0]], [P(-1, 1, 0), [1, 0]], [Rr(1), [1, 1]], [Rr(-1), [0, 1]]);
    for (const sz of [-1, 1]) tri(Hs, [[cx - hx, y0, cz + sz * hz], [0, 0]], [[cx, y0 + rh - 0.1, cz + sz * hz], [0.5, 0.5]], [[cx + hx, y0, cz + sz * hz], [1, 0]]); }
  if (door) { const [dx, dz, side] = door; const nx = side === 'e' ? 1 : side === 'w' ? -1 : 0, nz = side === 's' ? 1 : side === 'n' ? -1 : 0;
    box(Dr, [dx + nx * 0.02, b + 1.05, dz + nz * 0.02], [nz ? 0.55 : 0.04, 1.05, nx ? 0.55 : 0.04]);
    for (const up of opt.storeys > 1 ? [1.9, 4.7] : [1.9]) for (const o of [-1.8, 1.8]) box(Dr, [dx + nx * 0.02 + (nz ? o : 0), b + up, dz + nz * 0.02 + (nx ? o : 0)], [nz ? 0.4 : 0.04, 0.45, nx ? 0.4 : 0.04]); }
};
// the square, paved, with a well in the middle
box(Pv, [0, 0.03, 0], [12, 0.03, 9], 0.5); tube(Gd, [[0, 0, 0], [0, 0.8, 0]], [1.3, 1.3], 14, true, 0.5); tube(Wd, [[-1.4, 0.8, 0], [-1.4, 2.6, 0]], [0.08, 0.08], 6, true); tube(Wd, [[1.4, 0.8, 0], [1.4, 2.6, 0]], [0.08, 0.08], 6, true); box(Wd, [0, 2.6, 0], [1.6, 0.08, 0.08]);
// the lamp house on the square's west side: a long low house with an open arcade facing east, a bench under it and racks of lamps (F3)
house(-22, -6, -14, 5, 3.6, null); box(Hs, [-13.2, 3.4, -0.5], [0.8, 0.2, 5.5], 0.5);
for (const z of [-5.6, -2, 1.6, 5]) box(Hs, [-12.6, 1.7, z - 0.5], [0.22, 1.7, 0.22], 0.5);
box(Wd, [-13.4, 0.45, -0.5], [0.3, 0.05, 4], 0.5); for (const z of [-3.6, -0.5, 2.6]) box(Wd, [-13.4, 0.22, z], [0.25, 0.22, 0.06]);
for (const y of [1.0, 1.7, 2.4]) { box(Wd, [-13.9, y, -0.5], [0.15, 0.03, 4.5]); for (let z = -4.6; z <= 3.6; z += 0.6) box(Lp, [-13.9, y + 0.12, z], [0.06, 0.09, 0.06]); }
box(Cl, [-12.4, 3.0, -0.5], [0.03, 0.25, 5.6]);
// her family's house (F4, F7): two storeys on the lane south of the square, the door on the lane (west), a step, a window over it
house(6, 13, 12, 19, 5.6, [6, 16, 'w'], { storeys: 2 }); box(Hs, [5.6, 0.1, 16], [0.4, 0.1, 0.8], 0.5); box(Cl, [5.97, 3.3, 16], [0.02, 0.08, 1.2]);
// the town: houses round the square and down the lanes (one storey mostly), a few two-storey
const HS = [[-10, -16, -4, -11, 3.4, 's'], [-2, -18, 4, -12, 3.8, 's'], [6, -16, 12, -11, 3.4, 's'], [14, -14, 20, -8, 3.6, 'w'], [15, -4, 21, 2, 3.4, 'w'], [15, 5, 21, 10, 3.6, 'w'],
  [-10, 12, -4, 18, 3.4, 'e'], [-2, 13, 3, 19, 3.4, 'e'], [-12, 22, -5, 28, 3.6, 'n'], [-2, 24, 4, 30, 3.4, 'n'], [8, 23, 14, 29, 5.6, 'n'], [17, 18, 23, 24, 3.4, 'w'],
  [26, -10, 32, -4, 3.4, 's'], [26, 4, 32, 10, 3.6, 'n'], [34, -18, 40, -12, 3.4, 's'], [34, 14, 40, 20, 3.4, 'n'], [24, 22, 30, 28, 3.6, 'n'], [-22, 12, -16, 18, 3.4, 'e'],
  [-28, 20, -22, 26, 3.4, 'n'], [-40, 4, -34, 10, 3.6, 'e'], [-48, 14, -42, 20, 3.4, 'n'], [-18, 28, -12, 33, 3.4, 'n']];
for (const [x0, z0, x1, z1, h, s] of HS) { const d = s === 's' ? [(x0 + x1) / 2, z1, 's'] : s === 'n' ? [(x0 + x1) / 2, z0, 'n'] : s === 'e' ? [x1, (z0 + z1) / 2, 'e'] : [x0, (z0 + z1) / 2, 'w']; house(x0, z0, x1, z1, h, d, { storeys: h > 5 ? 2 : 1 }); }
// the Speaking Edge (F5): a half-round of three wide steps on the east lip, facing the drop; a standing stone at the lip where the speaker stands
for (let k = 0; k < 3; k++) { const r = 14 - k * 3.5, y = -0.0 - 0 * k; const n = 20;
  for (let i = 0; i < n; i++) { const a0 = Math.PI / 2 + i / n * Math.PI, a1 = Math.PI / 2 + (i + 1) / n * Math.PI; const c = [54, 0];
    const P = (rr, a, yy) => [c[0] + Math.cos(a) * rr, yy, c[1] + Math.sin(a) * rr];
    quad(Pv, [P(r, a0, 0.3 * k + 0.02), [0, 0]], [P(r, a1, 0.3 * k + 0.02), [1, 0]], [P(r - 3.5, a1, 0.3 * k + 0.02), [1, 1]], [P(r - 3.5, a0, 0.3 * k + 0.02), [0, 1]]);
    quad(Pv, [P(r, a1, 0.3 * k - 0.3 + 0.02), [0, 0]], [P(r, a0, 0.3 * k - 0.3 + 0.02), [1, 0]], [P(r, a0, 0.3 * k + 0.02), [1, 0.1]], [P(r, a1, 0.3 * k + 0.02), [0, 0.1]]); } }
box(Pv, [57, 0.5, 0], [3.2, 0.5, 4], 0.5);                                                    // the speaker's platform at the lip
tube(Gd, [[59, 1, 0], [59, 4.2, 0], [59, 4.6, 0]], [0.5, 0.42, 0.3], 7, true, 0.5);            // the standing stone
for (const z of [-3.6, 3.6]) { tube(Wd, [[59.5, 1, z], [59.5, 7, z]], [0.08, 0.06], 6, true); box(Cl, [59.5, 5.6, z + (z > 0 ? -0.5 : 0.5)], [0.02, 1.3, 0.45]); }
// lamps on posts along the lanes and round the square (a lamp-keeping people)
const lampAt = [[-12, -9], [12, -9], [-12, 9], [12, 9], [0, -10], [0, 10], [4, 12], [4, 21], [-6, 20], [14, 12], [24, 0], [36, 0], [44, -8], [44, 8], [-24, -4], [-30, 8], [-36, 0], [-24, -16], [20, -20], [-6, -22]];
for (const [x, z] of lampAt) { tube(Wd, [[x, 0, z], [x, 2.6, z]], [0.07, 0.05], 6, true); box(Wd, [x + 0.25, 2.6, z], [0.3, 0.03, 0.03]); box(Lp, [x + 0.5, 2.35, z], [0.13, 0.18, 0.13]); }
// terraced gardens: low stone walls round dark tilled earth, and tall dark cypresses (not grass, not fences)
for (const [x0, z0, x1, z1] of [[-52, -4, -42, 4], [-46, 22, -36, 30], [30, 28, 40, 34], [20, -30, 34, -24]]) { box(Tr, [(x0 + x1) / 2, 0.06, (z0 + z1) / 2], [(x1 - x0) / 2 - 0.3, 0.06, (z1 - z0) / 2 - 0.3]);
  for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) box(Gd, [(a + c) / 2, 0.4, (b + d) / 2], [Math.max(0.2, (c - a) / 2), 0.4, Math.max(0.2, (d - b) / 2)], 0.5); }
const cyp = [[-20, -12], [-17, -13], [22, 14], [24, 16], [-30, 16], [40, 24], [46, -14], [-50, 8], [10, 34], [-6, 34]];
for (const [x, z] of cyp) tube(Tr, [[x, 0, z], [x, 1, z], [x, 4, z], [x, 7, z], [x, 8.2, z]], [0.6, 1.0, 0.9, 0.5, 0.05], 8, true);
await write(out, 'hesta-home-island', { plateau: { g: T, tex: GROUND, color: [0.92, 0.82, 0.66] }, rock: { g: Rk, tex: STONE, color: [0.68, 0.6, 0.5] }, quarry: { g: Q, tex: STONE, color: [0.86, 0.76, 0.6], double: true }, bank: { g: Bk, tex: GROUND, color: [0.95, 0.88, 0.74] }, kerb: { g: Kb, color: [0.4, 0.34, 0.28] },
  steps: { g: St, color: [0.97, 0.91, 0.8], emissive: 0.3 }, ledge: { g: Ld, tex: STONE, color: [0.98, 0.9, 0.76] },
  water: { g: Wa, color: [0.24, 0.52, 0.56], emissive: 0.35 }, houses: { g: Hs, color: [0.93, 0.9, 0.84] }, roofs: { g: Rf, color: [0.74, 0.4, 0.26], double: true },
  doors: { g: Dr, color: [0.3, 0.42, 0.55] }, cloth: { g: Cl, color: [0.88, 0.62, 0.16], double: true }, green: { g: Tr, color: [0.2, 0.26, 0.18], smooth: true }, lamps: { g: Lp, color: [0.9, 0.62, 0.28], emissive: 0.35 },
  stone: { g: Gd, tex: STONE, color: [0.8, 0.72, 0.6] }, paving: { g: Pv, tex: STONE, color: [0.9, 0.85, 0.76], double: true }, wood: { g: Wd, color: [0.42, 0.3, 0.2] } });
