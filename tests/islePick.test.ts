import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { frameBox } from "../src/client/project.js";
import { islePicked, isleShape } from "../src/client/islePick.js";
import { ISLE0 } from "../src/engine/harvest.js";
import { LIGHTHOUSE_SETS, lighthouseSet } from "../src/engine/lighthousePlan.js";
import { shrineFor } from "../src/engine/maps.js";

/** One round's map for each of the four island sets. */
const MAPS = LIGHTHOUSE_SETS.map((_, set) => {
  let seed = 1;
  while (lighthouseSet(seed) !== set) seed++;
  return shrineFor("lighthouse-point", 4, seed);
});

describe("picking an island on Lighthouse Point", () => {
  it("a spot on an island picks that island, the lighthouse island picks one facing it, and a home picks none", () => {
    for (const s of MAPS) {
      const c = s.board.center, isles = s.gimmicks.harvest!.isles!;
      isles.dark.forEach(([x, y], i) => expect(islePicked(s, c.x + x, c.y + y)).toBe(ISLE0 + i));
      for (const [x, y] of isles.homes) expect(islePicked(s, c.x + x, c.y + y)).toBeNull();
      expect(islePicked(s, c.x + 3, c.y + 3)).toBeGreaterThanOrEqual(ISLE0);
      expect(islePicked(s, -1, 5)).toBeNull();
      expect(islePicked(s, 5, s.board.height)).toBeNull();
    }
  });

  it("every island has a shoreline, drawn within a tile of the box round its land", () => {
    for (const s of MAPS)
      s.gimmicks.harvest!.isles!.dark.forEach(([, , r], i) => {
        const { loops, box } = isleShape(s, ISLE0 + i);
        expect(box.x1 - box.x0).toBeGreaterThan(r);
        expect(loops[0]!.length).toBeGreaterThan(r * 3);
        for (const p of loops.flat()) {
          expect(p.x).toBeGreaterThan(box.x0 - 1);
          expect(p.x).toBeLessThan(box.x1 + 1);
          expect(p.y).toBeGreaterThan(box.y0 - 1);
          expect(p.y).toBeLessThan(box.y1 + 1);
        }
      });
  });

  it("the view it moves to has the whole island on the screen, inside the margin, and fills it one way or the other", () => {
    const fov = THREE.MathUtils.degToRad(38), pitch = THREE.MathUtils.degToRad(56), margin = { top: 60, bottom: 66, side: 24 };
    for (const [w, h] of [[1280, 860], [1920, 1080], [390, 664], [796, 307]] as const)
      for (const s of MAPS)
        s.gimmicks.harvest!.isles!.dark.forEach((_, i) => {
          const { box } = isleShape(s, ISLE0 + i), v = frameBox(box, { w, h, fov, pitch }, margin);
          const cam = new THREE.PerspectiveCamera(38, w / h, 0.1, 1300), d = h / (2 * Math.tan(fov / 2) * v.scale);
          cam.position.set(v.cx, Math.sin(pitch) * d, v.cy + Math.cos(pitch) * d);
          cam.lookAt(v.cx, 0, v.cy);
          cam.updateMatrixWorld();
          const at = [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].map(([x, y]) => {
            const p = new THREE.Vector3(x, 0, y).project(cam);
            return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h };
          });
          const left = Math.min(...at.map((p) => p.x)) - margin.side, right = w - margin.side - Math.max(...at.map((p) => p.x));
          const top = Math.min(...at.map((p) => p.y)) - margin.top, bottom = h - margin.bottom - Math.max(...at.map((p) => p.y));
          for (const gap of [left, right, top, bottom]) expect(gap).toBeGreaterThan(-0.01);
          expect(Math.min(left + right, top + bottom)).toBeLessThan(0.01);
        });
  });
});
