// The lobby's pictures of a player skin (engine/skins.ts): one for each guild, saved as public/sprites/skin-<id>-<guild>.webp.
// The skin stands as in a round, in the guild's colour with the guild's staff, drawn from the game's own models.
//
//   npx tsx tools/skin-sprites.ts [skin-id ...]        (no ids: every skin)
//
// Needs python3 with Pillow for the WebP step.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { SKINS } from "../src/engine/skins.js";

const root = join(import.meta.dirname, "..");
const { chromium } = createRequire(import.meta.url)("playwright");
const page = `
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { dyedTexture, giveStaff, holdStaff } from "./src/client/skin-body.ts";
import { skinById } from "./src/engine/skins.ts";
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = async (b64) => {
  const g = await loader.parseAsync(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer, "");
  // One unit tall, feet on the ground, as the game brings them in.
  g.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g.scene, true), k = 1 / (box.max.y - box.min.y), c = box.getCenter(new THREE.Vector3());
  const all = new THREE.Group();
  g.scene.scale.multiplyScalar(k);
  g.scene.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  all.add(g.scene);
  return { scene: all, idle: g.animations.find((a) => a.name === "idle") };
};
window.draw = async (id, color, model, robe) => {
  const m = await load(model), r = await load(robe), skin = skinById(id), body = m.scene;
  body.scale.setScalar(1.8);
  body.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material.map = o.material.emissiveMap = dyedTexture(o.material.map, skin, color);
    o.material.emissive = new THREE.Color("#ffffff");
    o.material.emissiveIntensity = 0.45;
  });
  giveStaff(body, r.scene, r.idle);
  const mixer = new THREE.AnimationMixer(body);
  mixer.clipAction(m.idle).play();
  mixer.update(0);
  holdStaff(body, { stride: 0, run: 0, pull: 0, push: 0 });
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight("#fff1dc", 2.6);
  sun.position.set(-2, 4, 5);
  scene.add(body, sun, new THREE.HemisphereLight("#dfe6ff", "#6a5a50", 1.6));
  body.rotation.y = 0.25;
  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setSize(720, 1080);
  const cam = new THREE.PerspectiveCamera(20, 720 / 1080, 0.1, 50);
  cam.position.set(0, 1.35, 7.2);
  cam.lookAt(0, 0.98, 0);
  gl.render(scene, cam);
  return gl.domElement.toDataURL("image/png");
};`;
const js = await build({ stdin: { contents: page, resolveDir: root, loader: "ts" }, bundle: true, write: false, format: "iife" });
const glb = (n: string) => readFileSync(join(root, "public/models", `${n}.glb`)).toString("base64");
const COLORS = ["#ffcf5a", "#b07cff", "#4fd6ff", "#6fe07a"];
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage();
p.on("pageerror", (e: Error) => console.error("page error:", e.message));
await p.addScriptTag({ content: js.outputFiles[0]!.text });
const ids = process.argv.slice(2);
for (const s of SKINS.filter((d) => !ids.length || ids.includes(d.id)))
  for (const [g, color] of COLORS.entries()) {
    const url: string = await p.evaluate("(a) => window.draw(...a)".replace(/^/, "(") + `)(${JSON.stringify([s.id, color, glb(s.model), glb(g === 0 || g === 3 ? "dawn" : "dusk")])})`);
    const out = join(root, "public/sprites", `skin-${s.id}-${g}`);
    writeFileSync(`${out}.png`, Buffer.from(url.split(",")[1]!, "base64"));
    execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGBA'); im=im.crop(im.getbbox()); im.resize((round(im.width*360/im.height),360),Image.LANCZOS).save(sys.argv[2],'WEBP',quality=86,method=6)", `${out}.png`, `${out}.webp`]);
    rmSync(`${out}.png`);
    console.log(`skin-${s.id}-${g}.webp`);
  }
await b.close();
