// Pictures the Story Mode menu's three lanterns from the story's own 3D props, each cold and burning
// (public/menu/lamp-*.webp): run the server (npm start), then `node tools/story-menu-lamps.cjs`. The flames are painted in by
// tools/story-menu-flames.py, which this runs.
const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");

const page3d = `
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
window.lamp = async (url, look) => {
  const W = 480, H = 640, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const lamp = (await loader.loadAsync(url)).scene, box = new THREE.Box3().setFromObject(lamp), root = new THREE.Group();
  lamp.position.sub(box.getCenter(new THREE.Vector3()));
  root.add(lamp);
  root.scale.setScalar(2 / box.getSize(new THREE.Vector3()).y);
  scene.add(root);
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = look.room;
  const key = new THREE.DirectionalLight(look.key, look.keyed), rim = new THREE.DirectionalLight("#7a86ff", 3), fire = new THREE.PointLight("#ff9a30", look.fire, 6);
  key.position.set(-2, 1, 2.5), rim.position.set(2, 2, -2), fire.position.set(0, -0.15, 0);
  scene.add(key, rim, fire);
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 50);
  cam.position.set(0, 0.35, 5.6), cam.lookAt(0, 0, 0);
  r.render(scene, cam);
  return r.domElement.toDataURL();
};`;
const LOOKS = { lit: { room: 0.25, key: "#ff9a50", keyed: 1.6, fire: 9 }, cold: { room: 0.18, key: "#9aa0d8", keyed: 0.35, fire: 0 } };

(async () => {
  const root = join(__dirname, ".."), out = mkdtempSync(join(tmpdir(), "lamps-"));
  const js = buildSync({ stdin: { contents: page3d, resolveDir: root }, bundle: true, write: false }).outputFiles[0].text;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage();
  await page.goto((process.env.LANTERNFALL_URL ?? "http://localhost:8787") + "/README.none");
  await page.addScriptTag({ content: js });
  for (const model of ["lantern-lumi", "ship-lamp", "lantern-shut"])
    for (const [name, look] of Object.entries(LOOKS)) {
      const url = await page.evaluate(([m, l]) => window.lamp(`/models/${m}.glb`, l), [model, look]);
      writeFileSync(join(out, `${model}-${name}.png`), Buffer.from(url.split(",")[1], "base64"));
    }
  await browser.close();
  execFileSync("python3", [join(__dirname, "story-menu-flames.py"), out, join(root, "public/menu")], { stdio: "inherit" });
})();
