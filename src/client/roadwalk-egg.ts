// The open walk's easter egg (server/roadwalk.ts, ROADWALK.egg): what the static board can't show. The camp's hedges until they
// burn, the frozen lanes over the water, a frosted or ember light's tint, and the old brazier's fire once it is lit. A stand-in look
// (boxes, flat ice, glow sprites) until the maps thread dresses the ground.
import * as THREE from "three";
import { EGG } from "../engine/roadwalk.js";
import { duskify } from "./wayside-dress.js";

type Egg = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["roadwalk"]>["egg"]>;

const MAX_HEDGE = 64, MAX_RIME = 160, MAX_TINT = 16;

export class EggFx {
  readonly all = new THREE.Group();
  private hedge: THREE.InstancedMesh;
  private rime: THREE.InstancedMesh;
  private tints: THREE.Sprite[] = [];
  private fire: THREE.Sprite;
  private flame: THREE.PointLight;
  private seen = "";
  private m = new THREE.Matrix4();

  constructor(glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {
    this.hedge = new THREE.InstancedMesh(new THREE.BoxGeometry(0.96, 1.3, 0.96), new THREE.MeshStandardMaterial({ color: "#26381f", roughness: 0.95 }), MAX_HEDGE);
    this.hedge.position.y = 0.65;
    this.rime = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: "#d8eef8", emissive: "#5c86a0", emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.1 }),
      MAX_RIME,
    );
    // Above the dark plane (y 0.14), so each takes the dark itself, as run 5's land does.
    this.rime.position.y = 0.16;
    duskify(this.hedge.material as THREE.Material);
    duskify(this.rime.material as THREE.Material);
    this.hedge.count = this.rime.count = 0;
    for (let i = 0; i < MAX_TINT; i++) {
      const s = glow("#ffffff", 2.4, 1);
      s.visible = false;
      this.tints.push(s);
      this.all.add(s);
    }
    this.fire = glow("#ff9a3a", 3.2, 0.9);
    this.flame = new THREE.PointLight("#ff9a3a", 0, 9, 1.6);
    this.fire.visible = false;
    this.all.add(this.hedge, this.rime, this.fire, this.flame);
  }

  step(egg: Egg, wisps: readonly { id: number; x: number; y: number }[], half: { w: number; h: number }, time: number) {
    const at = (x: number, y: number) => [x + 0.5 - half.w, y + 0.5 - half.h] as const;
    const key = `${egg.hedges.length}|${egg.rime.length}`;
    if (key !== this.seen) {
      this.seen = key;
      egg.hedges.slice(0, MAX_HEDGE).forEach(([x, y], i) => {
        const [wx, wz] = at(x, y);
        this.hedge.setMatrixAt(i, this.m.makeTranslation(wx, 0, wz));
      });
      this.hedge.count = Math.min(MAX_HEDGE, egg.hedges.length);
      this.hedge.instanceMatrix.needsUpdate = true;
      egg.rime.slice(0, MAX_RIME).forEach(([x, y], i) => {
        const [wx, wz] = at(x, y);
        this.rime.setMatrixAt(i, this.m.makeTranslation(wx, 0, wz));
      });
      this.rime.count = Math.min(MAX_RIME, egg.rime.length);
      this.rime.instanceMatrix.needsUpdate = true;
      // Their bounds are worked out once and kept, so again for the new set (or the ice, empty at first, is never drawn).
      this.hedge.computeBoundingSphere();
      this.rime.computeBoundingSphere();
    }
    // Frosted lights pale blue, embers orange (a glow round the light, which the game draws as ever).
    let n = 0;
    for (const w of wisps) {
      const frost = egg.frosted.includes(w.id), ember = egg.ember.includes(w.id);
      if ((!frost && !ember) || n >= MAX_TINT) continue;
      const s = this.tints[n++]!, [wx, wz] = at(w.x, w.y);
      s.visible = true;
      s.position.set(wx, 0.9, wz);
      (s.material as THREE.SpriteMaterial).color.set(frost ? "#5fb8ff" : "#ff6a10");
    }
    for (let i = n; i < MAX_TINT; i++) this.tints[i]!.visible = false;
    const [bx, bz] = at(EGG.brazier[0], EGG.brazier[1]);
    this.fire.visible = !!egg.lit;
    this.fire.position.set(bx, 2.1, bz);
    this.fire.scale.setScalar(3.2 + Math.sin(time * 7.3) * 0.25 + Math.sin(time * 3.1) * 0.2);
    this.flame.position.set(bx, 2.4, bz);
    this.flame.intensity = egg.lit ? 14 + Math.sin(time * 6.1) * 2 : 0;
  }

  dispose() {
    this.all.removeFromParent();
    this.hedge.geometry.dispose();
    (this.hedge.material as THREE.Material).dispose();
    this.rime.geometry.dispose();
    (this.rime.material as THREE.Material).dispose();
    for (const s of [...this.tints, this.fire]) (s.material as THREE.SpriteMaterial).dispose();
  }
}
