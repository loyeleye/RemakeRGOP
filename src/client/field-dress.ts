// The wreck field (Part 2, where the story is until the road: run 1's wreck, the crew's camp, run 2's brazier yard and
// the yard of runs 3 and 4). Ladi, 5 Dec: "Runs on arc 1 part 2 still show as an island if you zoom out. Are you able
// to make the backdrop a bunch of ruins?" and "Or make it tied to the current location you are in in the story". These
// places stood on a floating island over a sea of cloud, with palms and falls, which is Part 1's world. Here the board
// sits in flat dark ground that runs to the horizon, and round it stand the field's ruins: broken walls, a few standing
// pillars and arches, heaps of dressed stone and timber. Drawn in code, 0 Spark. Nothing here changes play: every piece
// stands outside the board.

import * as THREE from "three";
import { earthTex, rng, roughStone, stoneTex } from "./wayside-ground.js";

/** The look's numbers (the build's). */
export const FIELD_LOOK = {
  /** The ground's tint over the earth's picture (dark: these places are played at night). */
  earth: "#4a463e",
  stone: ["#a39b8b", "#8d8678", "#b3ab99"],
  timber: ["#3b2f24", "#4a3a2a"],
  /** Ruins start this many tiles outside the board's edge and are scattered out to `far`; how many (and on a small screen). */
  clear: 3.5, far: 85, count: 420, countLow: 160,
};

/** The field's ground and ruins round a board `w` by `h` tiles, added to `group`. */
export function dressField(group: THREE.Group, w: number, h: number, seed: number, low = false) {
  const L = FIELD_LOOK, r = rng(seed + 77);
  {
    const S = 600, geo = new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), map = earthTex();
    map.repeat.set(S / 16, S / 16);
    const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, color: L.earth, roughness: 1 }));
    land.position.y = -0.04;
    land.receiveShadow = true;
    group.add(land);
  }
  const stoneMap = stoneTex(9 + (seed % 5));
  const stones = L.stone.map((c) => new THREE.MeshStandardMaterial({ color: c, map: stoneMap, roughness: 0.95 }));
  const woods = L.timber.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]!;
  const block = (g: THREE.Group, bw: number, bh: number, bd: number, x: number, y: number, z: number, tilt = 0.08) => {
    const m = new THREE.Mesh(roughStone(bw, bh, bd, r), pick(stones));
    m.position.set(x, y + bh / 2, z);
    m.rotation.set((r() - 0.5) * tilt, (r() - 0.5) * tilt * 2, (r() - 0.5) * tilt);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  };
  /** A broken wall: a run of courses, each column a different height, falling away at one end. */
  const wall = (g: THREE.Group, s: number) => {
    const n = 3 + Math.floor(r() * 5), top = (1.2 + r() * 2.4) * s, drop = r() < 0.5;
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0, hh = Math.max(0.35, top * (0.35 + 0.65 * (drop ? 1 - t : t)) * (0.7 + r() * 0.4));
      block(g, 1.05 * s, hh, (0.5 + r() * 0.2) * s, (i - (n - 1) / 2) * s, 0, 0);
    }
    if (r() < 0.4) {
      // a corner: a short return at one end
      const k = 1 + Math.floor(r() * 3), end = ((n - 1) / 2) * s * (drop ? -1 : 1);
      for (let i = 1; i <= k; i++) block(g, (0.5 + r() * 0.2) * s, top * (0.9 - i * 0.2) * (0.7 + r() * 0.4), 1.05 * s, end, 0, i * s);
    }
  };
  /** A standing pillar or two, one sometimes carrying what is left of a lintel. */
  const pillars = (g: THREE.Group, s: number) => {
    const hh = (2.6 + r() * 2.6) * s, gap = (1.8 + r() * 1.2) * s, two = r() < 0.6;
    block(g, 0.7 * s, hh, 0.7 * s, -gap / 2, 0, 0, 0.05);
    if (two) block(g, 0.7 * s, hh * (r() < 0.5 ? 1 : 0.35 + r() * 0.4), 0.7 * s, gap / 2, 0, 0, 0.05);
    if (two && r() < 0.5) block(g, gap * 0.75, 0.45 * s, 0.75 * s, -gap * 0.15, hh, 0, 0.12);
  };
  /** A heap: fallen stone and a broken beam. */
  const heap = (g: THREE.Group, s: number) => {
    const n = 3 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const bw = (0.5 + r() * 0.8) * s, bh = (0.3 + r() * 0.5) * s, bd = (0.4 + r() * 0.7) * s;
      const m = new THREE.Mesh(roughStone(bw, bh, bd, r), pick(stones));
      m.position.set((r() - 0.5) * 1.6 * s, bh * 0.35 + (i > 2 ? bh * 0.6 : 0), (r() - 0.5) * 1.6 * s);
      m.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    if (r() < 0.6) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry((1.6 + r() * 2) * s, 0.18 * s, 0.2 * s), pick(woods));
      beam.position.set((r() - 0.5) * 0.6, 0.35 * s, (r() - 0.5) * 0.6);
      beam.rotation.set((r() - 0.5) * 0.3, r() * 3, r() < 0.35 ? 0.5 + r() * 0.5 : (r() - 0.5) * 0.3);
      beam.castShadow = true;
      g.add(beam);
    }
  };
  const hw = w / 2 + L.clear, hh = h / 2 + L.clear, count = low ? L.countLow : L.count;
  for (let i = 0, tries = 0; i < count && tries < count * 6; tries++) {
    // nearer ones are commoner, so the board is ringed and the field thins toward the horizon
    const a = r() * Math.PI * 2, t = r(), d = L.far * t * t, x = Math.cos(a) * (hw + 3 + d), z = Math.sin(a) * (hh + 3 + d);
    // none in front of the board close to (the eye looks north across it, and a wall there would stand over the play)
    if (z > hh && z < hh + 9 && Math.abs(x) < hw + 4) continue;
    const g = new THREE.Group(), k = r(), far = Math.min(1, d / 40), s = 0.9 + r() * 0.5 + far * 0.9;
    if (k < 0.45) wall(g, s);
    else if (k < 0.62) pillars(g, s);
    else heap(g, s);
    if (k < 0.3 && r() < 0.5) heap(g, s * 0.7);
    g.position.set(x, -0.04, z);
    g.rotation.y = r() * Math.PI * 2;
    group.add(g);
    i++;
  }
}
