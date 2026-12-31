// The open walk's easter egg (server/roadwalk.ts, ROADWALK.egg): what the static board can't show. The camp's hedges until they
// burn, the frozen lanes over the water, a frosted or ember light's tint, and the old brazier's fire once it is lit. A stand-in look
// (boxes, flat ice, glow sprites) until the maps thread dresses the ground.
import * as THREE from "three";
import { EGG } from "../engine/roadwalk.js";
import { thornGeometry } from "./roadwalk-ground.js";
import { duskify } from "./wayside-dress.js";

type Egg = NonNullable<NonNullable<import("../engine/protocol.js").StoryView["roadwalk"]>["egg"]>;

const MAX_HEDGE = 64, MAX_RIME = 160, MAX_TINT = 16;

export class EggFx {
  readonly all = new THREE.Group();
  private hedge: THREE.InstancedMesh;
  private rime: THREE.InstancedMesh;
  private tints: THREE.Sprite[] = [];
  private fire: THREE.Sprite;
  /** The carved stone she leaves him (a stand-in: a small grey stone with a faint glow, until there is a picture of it). */
  private prize = new THREE.Group();
  private flame: THREE.PointLight;
  private seen = "";
  /** The fight: a row of bars over each body (lit: a bar it has; dark: one it has lost), and the drink's fill under them. */
  private bars = new Map<number, { all: THREE.Group; pips: THREE.Mesh[]; drink: THREE.Mesh }>();
  private pipLit = new THREE.MeshBasicMaterial({ color: "#c9a0ff", depthTest: false, transparent: true });
  private pipOut = new THREE.MeshBasicMaterial({ color: "#2a2434", depthTest: false, transparent: true, opacity: 0.8 });
  private drinkMat = new THREE.MeshBasicMaterial({ color: "#ff9a3a", depthTest: false, transparent: true });
  private m = new THREE.Matrix4();

  constructor(glow: (color: string, size: number, opacity?: number) => THREE.Sprite) {
    this.hedge = new THREE.InstancedMesh(thornGeometry(), new THREE.MeshStandardMaterial({ color: "#26381f", roughness: 0.95 }), MAX_HEDGE);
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
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: "#8a90a8", roughness: 0.7, emissive: "#3a3550", emissiveIntensity: 0.6 }));
    stone.scale.set(1, 0.6, 1);
    stone.position.y = 0.2;
    const halo = glow("#f2b65a", 2.2, 0.9);
    halo.position.y = 0.45;
    this.prize.add(stone, halo);
    this.prize.visible = false;
    this.all.add(this.prize);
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
    this.stepBars(egg.fight?.bodies ?? [], at);
    this.prize.visible = !!egg.prize;
    if (egg.prize) {
      const [px, pz] = at(egg.prize.x, egg.prize.y);
      this.prize.position.set(px, Math.sin(time * 2) * 0.04, pz);
      this.prize.rotation.y = time * 0.6;
    }
  }

  private stepBars(list: NonNullable<Egg["fight"]>["bodies"], at: (x: number, y: number) => readonly [number, number]) {
    for (const [slot, b] of this.bars) b.all.visible = list.some((f) => f.slot === slot && !f.dead);
    for (const f of list) {
      let b = this.bars.get(f.slot);
      if (!b) {
        const all = new THREE.Group(), w = 0.34, gap = 0.08, pips: THREE.Mesh[] = [];
        const geo = new THREE.PlaneGeometry(w, 0.18);
        for (let i = 0; i < f.max; i++) {
          const m = new THREE.Mesh(geo, this.pipLit);
          m.position.x = (i - (f.max - 1) / 2) * (w + gap);
          m.renderOrder = 10;
          pips.push(m), all.add(m);
        }
        const drink = new THREE.Mesh(new THREE.PlaneGeometry(f.max * (w + gap), 0.08), this.drinkMat);
        drink.position.y = -0.2;
        drink.renderOrder = 10;
        all.add(drink);
        b = { all, pips, drink };
        this.bars.set(f.slot, b);
        this.all.add(all);
      }
      if (f.dead) continue;
      // Above where it is drawn this frame is close enough: the bars ride a little above its back, facing the camera.
      const [wx, wz] = at(f.x, f.y);
      b.all.position.set(wx, 1.6 + f.size * 0.35, wz);
      b.all.quaternion.copy(this.camQ);
      b.pips.forEach((m, i) => (m.material = i < f.bars ? this.pipLit : this.pipOut));
      b.drink.visible = f.drink !== undefined;
      if (f.drink !== undefined) b.drink.scale.x = Math.max(0.02, f.drink);
    }
  }

  /** The camera's turn, for the bars to face it (set by the view each frame). */
  camQ = new THREE.Quaternion();

  dispose() {
    this.all.removeFromParent();
    this.hedge.geometry.dispose();
    (this.hedge.material as THREE.Material).dispose();
    this.rime.geometry.dispose();
    (this.rime.material as THREE.Material).dispose();
    for (const s of [...this.tints, this.fire]) (s.material as THREE.SpriteMaterial).dispose();
  }
}
