import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { clipToScreen } from "../src/client/project.js";

/**
 * The game's camera on a phone held sideways (796 by 307), close in on a big map: 26 tiles up the line of sight from
 * the tile it looks at, tipped 56 degrees. The ground 47 tiles and more south of that tile is behind the camera.
 */
function phoneCamera() {
  const W = 796, H = 307, fov = 38, pitch = THREE.MathUtils.degToRad(56), scale = 16.86;
  const d = H / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * scale);
  const cam = new THREE.PerspectiveCamera(fov, W / H, 0.1, 1300);
  cam.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  /** A spot on the ground, `east` and `south` of the tile the camera looks at, in tiles. */
  const at = (east: number, south: number) => {
    const v = new THREE.Vector4(east, 0, south, 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
    return { ...clipToScreen(v.x, v.y, v.w, W, H), w: v.w };
  };
  /** The same spot by three's own project(), which is what the game used before. */
  const old = (east: number, south: number) => {
    const v = new THREE.Vector3(east, 0, south).project(cam);
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
  };
  return { W, H, d, at, old };
}

describe("where a spot on the ground is on the screen", () => {
  it("in front of the camera, it is where it always was", () => {
    const c = phoneCamera();
    expect(c.at(0, 0).x).toBeCloseTo(c.W / 2, 3);
    expect(c.at(0, 0).y).toBeCloseTo(c.H / 2, 3);
    for (const [e, s] of [[0, 0], [5, 3], [-12, -9], [20, 8], [-3, 30], [0, 44]] as const) {
      expect(c.at(e, s).w).toBeGreaterThan(0);
      expect(c.at(e, s).x).toBeCloseTo(c.old(e, s).x, 3);
      expect(c.at(e, s).y).toBeCloseTo(c.old(e, s).y, 3);
    }
  });

  it("behind the camera, it is far off the bottom of the screen, on its own side, and not mirrored back into view", () => {
    const c = phoneCamera();
    // The old way put these on the screen or above it: that is the mirror image this is here to stop.
    expect(c.old(10, 60).y).toBeLessThan(c.H);
    expect(c.old(10, 60).x).toBeLessThan(c.W / 2);
    for (const [e, s] of [[0, 50], [10, 60], [-10, 60], [30, 52], [-40, 90], [0, 500]] as const) {
      const p = c.at(e, s);
      expect(p.w).toBeLessThanOrEqual(0);
      expect(p.y).toBeGreaterThan(c.H * 5);
      if (e > 0) expect(p.x).toBeGreaterThan(c.W / 2);
      if (e < 0) expect(p.x).toBeLessThan(c.W / 2);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    }
  });

  it("a ring of light on the ground that the camera's own plane cuts through stays wholly off the screen", () => {
    const c = phoneCamera();
    // The plane meets the ground about 47 tiles south. Rings of 5 and 8 tiles round spots near there, as Darkness cuts them.
    for (const south of [40, 44, 47, 50, 55, 62])
      for (const r of [5, 8])
        for (const east of [-30, -8, 0, 8, 30])
          for (let i = 0; i < 48; i++) {
            const a = (i / 48) * Math.PI * 2, p = c.at(east + Math.cos(a) * r, south + Math.sin(a) * r);
            expect(p.y).toBeGreaterThan(c.H);
          }
  });
});
