// The wood that Bramble Mere lies in the middle of: dark ragged firs and bone-pale dead trees, close together in every
// direction until the fog has them, with the ground they stand on, their undergrowth, the mist between them and leaves
// coming down. All of it is past the edge of play and only for looks. Drawn in code, in a few instanced meshes.
//
// It never hides play: whatever would be drawn over the clearing from where the camera is now is left out, pixel by
// pixel (see `woodland`), so the near side can be as thick with trees as the far side.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const hash = (x: number, y: number, k: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

export const WOOD = {
  /** All counted from the edge of play. Trunks stand from here... */ from: 1.9,
  /** ...to here, by when the fog has closed. */ to: 53.6,
  /** The fog between the trees: none at the first, whole at the second. */ fog: [2.6, 45.6] as const,
  ground: 150,
};

/** How high the ground lies out in the wood: level by the clearing, then long low swells. */
const rise = (x: number, z: number, clear: number) => {
  const r = Math.hypot(x, z), k = THREE.MathUtils.smoothstep(r, clear + 3.6, clear + 29.6);
  return k * (1.4 + 1.3 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.13) + 0.9 * Math.sin(x * 0.05 - z * 0.07)) - 0.03;
};

/** A dead-looking fir, one tile high (scaled up when placed): skirts of ragged boughs hanging from a bare trunk. */
function raggedFir(seed: number, tiers: number): THREE.BufferGeometry {
  const at: number[] = [], shade: number[] = [];
  const tri = (a: number[], b: number[], c: number[], sa: number, sb: number, sc: number) => (at.push(...a, ...b, ...c), shade.push(sa, sa, sa, sb, sb, sb, sc, sc, sc));
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = 0.24 + 0.68 * t, r = 0.235 * Math.pow(1 - t, 0.8) + 0.03, top = y + 0.17 - 0.05 * t, n = 8 - Math.round(t * 3);
    const turn = hash(seed, k, 1) * 6.28, lean = [(hash(seed, k, 2) - 0.5) * 0.03, (hash(seed, k, 3) - 0.5) * 0.03];
    const rim = Array.from({ length: n * 2 }, (_, i) => {
      const a = turn + (i / (n * 2)) * Math.PI * 2, long = i % 2 === 0, out = r * (long ? 0.8 + hash(seed * 7 + k, i, 4) * 0.5 : 0.42);
      // The tips hang, some of them a good way down.
      return [lean[0]! + Math.cos(a) * out, y - (long ? 0.02 + hash(seed * 7 + k, i, 5) * 0.06 : -0.035), lean[1]! + Math.sin(a) * out];
    });
    for (let i = 0; i < n * 2; i++) {
      const j = (i + 1) % (n * 2);
      tri([lean[0]!, top, lean[1]!], rim[j]!, rim[i]!, 0.5, j % 2 ? 0.45 : 1.25, i % 2 ? 0.45 : 1.25);
    }
  }
  const trunk = new THREE.CylinderGeometry(0.008, 0.024, 0.9, 5, 1, true).toNonIndexed().translate(0, 0.44, 0), p = trunk.getAttribute("position");
  for (let i = 0; i < p.count; i++) (at.push(p.getX(i), p.getY(i), p.getZ(i)), shade.push(1.1, 0.95, 0.85));
  // Dead snags on the bare part of the trunk.
  for (let k = 0; k < 5; k++) {
    const a = hash(seed, k, 6) * 6.28, y = 0.08 + k * 0.035, l = 0.05 + hash(seed, k, 7) * 0.07;
    tri([0, y + 0.006, 0], [0, y - 0.006, 0], [Math.cos(a) * l, y - 0.01, Math.sin(a) * l], 1, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
  g.computeVertexNormals();
  return g;
}

/** A tuft of dead bracken and thorn, about a tile across. */
function tuft(seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 13; k++) {
    const a = hash(seed, k, 1) * 6.28, long = 0.5 + hash(seed, k, 2) * 0.75, d = new THREE.Vector3(Math.cos(a), 0.5 + hash(seed, k, 3) * 1.1, Math.sin(a)).normalize();
    parts.push(new THREE.ConeGeometry(0.05, long, 3, 1, true).toNonIndexed().translate(0, long / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)));
  }
  const g = mergeGeometries(parts)!;
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count * 3).fill(1), 3));
  return g;
}

export class BrambleWood {
  readonly root = new THREE.Group();
  private time = { value: 0 };
  private mist: { s: THREE.Sprite; a: number; r: number; y: number; v: number }[] = [];
  private leaves: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();

  /** `clear`: how far from the middle play reaches. Centred on the group's origin. */
  constructor(private low: boolean, private clear: number, floor: THREE.Texture, dead: (seed: number, tall: number) => THREE.BufferGeometry, glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {
    this.ground(floor);

    // Where the trunks stand: a jittered grid, closest together by the clearing, so the first thing past the edge is trees.
    const firs: [number, number, number][][] = [[], [], [], []], pale: [number, number, number][][] = [[], [], []];
    const stand = (from: number, to: number, gap: number, white: number, tall: [number, number]) => {
      for (let gx = -Math.ceil(to / gap); gx <= to / gap; gx++)
        for (let gz = -Math.ceil(to / gap); gz <= to / gap; gz++) {
          const x = (gx + (hash(gx, gz, 11) - 0.5) * 0.85) * gap, z = (gz + (hash(gx, gz, 12) - 0.5) * 0.85) * gap, r = Math.hypot(x, z);
          if (r < from || r >= to) continue;
          const h = tall[0] + (tall[1] - tall[0]) * hash(gx, gz, 13);
          if (hash(gx, gz, 14) < white) pale[Math.floor(hash(gx, gz, 15) * 3)]!.push([x, z, h * 0.8]);
          else firs[Math.floor(hash(gx, gz, 15) * 4)]!.push([x, z, h]);
        }
    };
    stand(clear + WOOD.from, clear + 10.6, low ? 3.1 : 2.45, 0.24, [7, 12]);
    stand(clear + 10.6, clear + 27.6, low ? 4.2 : 3, 0.05, [9, 15]);
    stand(clear + 27.6, clear + WOOD.to, low ? 6 : 4.2, 0, [11, 17]);

    const col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    const plant = (geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number][], tints: string[], wide: number, unit = 1) => {
      const im = new THREE.InstancedMesh(geo, mat, at.length);
      at.forEach(([x, z, h], k) => {
        const w = (h / unit) * (wide + hash(x, z, 21) * 0.35);
        this.q.setFromAxisAngle(up, hash(x, z, 22) * 6.28);
        im.setMatrixAt(k, this.m.compose(new THREE.Vector3(x, rise(x, z, clear) - 0.1, z), this.q, new THREE.Vector3(w, h / unit, w)));
        im.setColorAt(k, col.set(tints[Math.floor(hash(x, z, 23) * tints.length)]!));
      });
      im.frustumCulled = false;
      this.root.add(im);
      return im;
    };
    const fir = this.woodland(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide }), 0.012);
    firs.forEach((at, k) => plant(raggedFir(k + 3, low ? 6 : 9), fir, at, ["#26302e", "#2d3733", "#232a2b", "#35382f"], 0.85));
    const bark = this.woodland(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 0.004);
    pale.forEach((at, k) => plant(dead(k * 17 + 4, 8), bark, at, ["#b9beb6", "#9aa09a", "#c9cdc6"], 0.9, 8));

    // Bracken and thorn at their feet, thickest along the edge.
    const scrub: [number, number, number][] = [];
    for (let k = 0; k < (low ? 130 : 420); k++) {
      const a = hash(k, 1, 31) * 6.28, r = clear + 0.9 + Math.pow(hash(k, 2, 31), 1.8) * 13;
      scrub.push([Math.cos(a) * r, Math.sin(a) * r, 0.7 + hash(k, 3, 31) * 0.9]);
    }
    plant(tuft(5), this.woodland(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide }), 0), scrub, ["#4a4a40", "#5b5246", "#3c423c", "#6a6152"], 0.9);

    // Banks of mist lying between the trunks.
    for (let k = 0; k < (low ? 14 : 34); k++) {
      const s = glow("#aebab3", 1, 0.2 + hash(k, 4, 41) * 0.14), wide = 13 + hash(k, 3, 41) * 11;
      s.scale.set(wide, wide * 0.3, 1);
      s.material.blending = THREE.NormalBlending;
      this.mist.push({ s, a: k * 2.4, r: clear + 4 + hash(k, 1, 41) * 24, y: 1 + hash(k, 2, 41) * 2.4, v: 0.006 + hash(k, 5, 41) * 0.008 });
      this.root.add(s);
    }

    // The last leaves, coming down over everything.
    const leaf = new THREE.PlaneGeometry(0.17, 0.1);
    this.leaves = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), low ? 40 : 110);
    for (let k = 0; k < this.leaves.count; k++) this.leaves.setColorAt(k, col.set(["#8a6a44", "#6f5238", "#a58a5c", "#5d5148"][k % 4]!));
    this.leaves.frustumCulled = false;
    this.root.add(this.leaves);
    this.step(0);
  }

  /** The forest floor: the clearing's own ground, in the trees' shade, out to where the fog closes. */
  private ground(floor: THREE.Texture) {
    const rings = this.low ? 26 : 44, spokes = this.low ? 72 : 128, at: number[] = [], uv: number[] = [], shade: number[] = [], faces: number[] = [];
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j <= spokes; j++) {
        const r = this.clear - 1 + Math.pow(i / rings, 2) * (WOOD.ground - this.clear), a = (j / spokes) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
        at.push(x, rise(x, z, this.clear), z);
        uv.push(x, -z);
        // It goes dark under the first trees: that line is the edge of play.
        const s = 1 - 0.66 * THREE.MathUtils.smoothstep(r + Math.sin(a * 9) * 0.25 + Math.sin(a * 23) * 0.15, this.clear + 0.1, this.clear + 2.2);
        shade.push(s, s, s);
        if (i < rings && j < spokes) {
          const k = i * (spokes + 1) + j;
          faces.push(k, k + 1, k + spokes + 1, k + 1, k + spokes + 2, k + spokes + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    const land = new THREE.Mesh(g, this.woodland(new THREE.MeshStandardMaterial({ map: floor, vertexColors: true, roughness: 1 }), 0, false));
    land.receiveShadow = true;
    this.root.add(land);
  }

  /**
   * A material for what stands in the wood. The fog thickens with distance from the clearing and lies deepest near the
   * ground. Where a pixel would cover the clearing's ground from the camera, it is left out (`cut`), so no tree hides play.
   */
  private woodland<T extends THREE.Material>(mat: T, sway: number, cut = true): T {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWoodTime = this.time;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWood;\nuniform float uWoodTime;").replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 woodAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          float woodPhase = instanceMatrix[3].x * 0.3 + instanceMatrix[3].z * 0.2;
          transformed.x += sin(uWoodTime * 0.9 + woodPhase) * position.y * ${sway.toFixed(4)};
          woodAt = instanceMatrix * vec4(transformed, 1.0);
        #endif
        vWood = (modelMatrix * woodAt).xyz;`,
      );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWood;")
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          ${cut ? `if (cameraPosition.y > vWood.y && vWood.y > 0.0) {
            vec2 over = cameraPosition.xz + (vWood.xz - cameraPosition.xz) * (cameraPosition.y / (cameraPosition.y - vWood.y));
// (A ragged line, as if the boughs ended there, with a thin soft edge.)
            float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
            float a = atan(over.y, over.x), ragged = 0.35 * sin(a * 31.0) + 0.3 * sin(a * 53.0 + 1.0) + 0.2 * sin(a * 97.0 + 2.0);
            if (smoothstep(-0.18, 0.18, length(over) - ${(this.clear + 1.3).toFixed(1)} - ragged) <= grain) discard;
          }` : ""}`,
        )
        .replace(
          "#include <fog_fragment>",
          `#include <fog_fragment>
          float woodFog = smoothstep(${(this.clear + WOOD.fog[0]).toFixed(1)}, ${(this.clear + WOOD.fog[1]).toFixed(1)}, length(vWood.xz));
          woodFog = clamp(woodFog + (1.0 - woodFog) * 0.5 * exp(-max(vWood.y, 0.0) * 0.45) * smoothstep(${(this.clear + 1).toFixed(1)}, ${(this.clear + 12).toFixed(1)}, length(vWood.xz)), 0.0, 1.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, woodFog);`,
        );
    };
    mat.customProgramCacheKey = () => `bramble-wood-${sway}-${cut}-${this.clear}`;
    return mat;
  }

  step(time: number) {
    this.time.value = time;
    for (const m of this.mist) m.s.position.set(Math.cos(m.a + time * m.v) * m.r, m.y, Math.sin(m.a + time * m.v) * m.r);
    for (let k = 0; k < this.leaves.count; k++) {
      const fall = (hash(k, 1, 51) + time * (0.035 + hash(k, 2, 51) * 0.03)) % 1, a = hash(k, 3, 51) * 6.28, r = Math.sqrt(hash(k, 4, 51)) * (this.clear + 6);
      const x = Math.cos(a) * r + Math.sin(time * 0.7 + k) * 0.9 + fall * 3, z = Math.sin(a) * r + Math.cos(time * 0.5 + k * 2) * 0.7;
      this.q.setFromEuler(this.e.set(time * 1.3 + k, time * 0.8 + k * 2, Math.sin(time + k)));
      // It is small as it comes and as it goes, so none pops.
      const s = Math.min(1, fall * 8, (1 - fall) * 12);
      this.leaves.setMatrixAt(k, this.m.compose(new THREE.Vector3(x, 0.05 + (1 - fall) * 9, z), this.q, new THREE.Vector3(s, s, s)));
    }
    this.leaves.instanceMatrix.needsUpdate = true;
  }
}
