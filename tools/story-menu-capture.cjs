// Films the Story Mode menu's shots from the story's own places (src/client/story-menu.ts plays them, cut together by
// tools/story-menu-cut.py): run the server (npm start), then
//
//   node tools/story-menu-capture.cjs <out folder> [--still] [--rook file.glb] [shot ...]        (no shots: all of them)
//
// Each shot opens a story piece as a player would, takes over the camera (low, slow, the subject right of centre so the menu's
// words have the left), hides the play markers, then steps the page's clock one film frame at a time, so a slow machine
// records the same film. --still takes the first and last frame only, small, to judge the framing.
const { buildSync } = require("esbuild");
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");

const BASE = process.env.LANTERNFALL_URL ?? "http://localhost:8787";
const FPS = 24;
// x, y: the tile looked at; h: how high over it; d: how far off; pitch and yaw in degrees; right: how far the subject stands
// right of centre (share of the width). `to` is where the move ends.
const SHOTS = {
  dock: { part: 1, piece: "8-9", sec: 5, from: { x: 51.5, y: 103.5, h: 1.6, d: 11, pitch: 6, yaw: 46, right: 0.16 }, to: { d: 8.5, yaw: 34 } },
  village: { part: 1, piece: "8-9", sec: 5, from: { x: 62, y: 84, h: 1.6, d: 34, pitch: 13, yaw: 28, right: 0.1 }, to: { d: 28, yaw: 18 } },
  brazier: { part: 1, piece: "6", sec: 5, from: { x: 18.5, y: 18.5, h: 2.2, d: 13, pitch: 8, yaw: 34, right: 0.14 }, to: { d: 10, yaw: 46 } },
  ship: { part: 1, piece: "10", sec: 5, from: { x: 37.5, y: 33, h: 1.8, d: 12, pitch: 7, yaw: 38, right: 0.14 }, to: { d: 9.5, yaw: 26 } },
  shipwide: { part: 1, piece: "10", sec: 5, from: { x: 37.5, y: 30, h: 1.5, d: 40, pitch: 13, yaw: 34, right: 0.12 }, to: { d: 33, yaw: 24 } },
  wreck: { part: 2, piece: "1", sec: 5, from: { x: 15.5, y: 14.5, h: 1.6, d: 11, pitch: 8, yaw: 20, right: 0.16 }, to: { d: 8.5, yaw: 8 } },
  gate: { part: 2, piece: "border", sec: 5, from: { x: 26.5, y: 5.5, h: 1.5, d: 11, pitch: 7, yaw: 12, right: 0.14 }, to: { d: 8.5, yaw: 0 } },
  street: { part: 2, piece: "8", sec: 5, from: { x: 74.5, y: 49.5, h: 1.2, d: 11, pitch: 10, yaw: 36, right: 0.14 }, to: { d: 8.5, yaw: 24 } },
  road: { part: 2, piece: "dw4", sec: 5, from: { x: 3.5, y: 26.5, h: 1.4, d: 12, pitch: 5, yaw: 44, right: 0.16 }, to: { d: 9, yaw: 30 } },
  // The same places closer in, for a figure who can stand it (--rook).
  wreckhd: { part: 2, piece: "1", sec: 5, from: { x: 15.5, y: 14.5, h: 1.05, d: 6.4, pitch: 4, yaw: 24, right: 0.16 }, to: { d: 4.9, yaw: 12 } },
  gatehd: { part: 2, piece: "border", sec: 5, from: { x: 26.5, y: 5.5, h: 1.05, d: 7, pitch: 4, yaw: 30, right: 0.14 }, to: { d: 5.6, yaw: 21 } },
  streethd: { part: 2, piece: "8", sec: 7.8, from: { x: 74.5, y: 49.5, h: 1.15, d: 8.4, pitch: 7, yaw: 40, right: 0.14 }, to: { d: 7.4, yaw: 36 } },
  yard: { part: 2, piece: "3", sec: 5, from: { x: 8.5, y: 13.5, h: 1.6, d: 15, pitch: 9, yaw: -58, right: 0.12 }, to: { d: 12, yaw: -50 } },
};

// How the figure nearest the tile looked at holds itself, on top of its own clip: degrees each bone is turned, as
// [forward, turned to its left, leaning to its left], at each moment of the shot (0 to 1).
const ACTS = {
  // Rook where he landed: bowed over his staff with a breath going through him, then his head comes up to the sky he fell from.
  wreck: [
    [0, { spine: [13, 0, 3], chest: [16, 0, 3], neck: [18, 0, 0], head: [22, 8, 5], upperArm_L: [-14, 0, 0] }],
    [0.2, { spine: [10, 0, 3], chest: [11, 0, 2], neck: [18, 0, 0], head: [21, 8, 5], upperArm_L: [-12, 0, 0] }],
    [0.42, { spine: [14, 0, 3], chest: [17, 0, 3], neck: [18, 0, 0], head: [22, 6, 4], upperArm_L: [-14, 0, 0] }],
    [0.78, { spine: [2, 0, 0], chest: [-4, 0, 0], neck: [-14, -4, 0], head: [-14, -10, -4], upperArm_L: [2, 0, 0] }],
    [1, { spine: [1, 0, 0], chest: [-6, 0, 0], neck: [-15, -4, 0], head: [-16, -12, -4], upperArm_L: [2, 0, 0] }],
  ],
};
ACTS.wreckhd = ACTS.wreck;
// Seen from behind, his face left to the close-up: he stands before the gate and looks along the wall and back.
ACTS.gatehd = [
  [0, { hips: [0, 176, 0], spine: [5, 0, 0], chest: [7, 0, 0], neck: [4, 4, 0], head: [2, 10, 0] }],
  [0.4, { hips: [0, 176, 0], spine: [5, 0, 0], chest: [8, 5, 0], neck: [2, 10, 0], head: [0, 22, 0] }],
  [0.6, { hips: [0, 176, 0], spine: [5, 0, 0], chest: [7, 4, 0], neck: [2, 8, 0], head: [-1, 18, 0] }],
  [1, { hips: [0, 176, 0], spine: [2, 0, 0], chest: [2, -2, 0], neck: [2, -6, 0], head: [0, 2, 0] }],
];
// Alone in the city, his back to us: he stands with his small light, hears something, and goes still.
ACTS.streethd = [
  [0, { hips: [0, -104, 0], spine: [5, 0, 0], chest: [8, 0, 0], neck: [4, 0, 0], head: [6, 0, 0] }],
  [0.4, { hips: [0, -104, 0], spine: [5, 0, 0], chest: [8, 0, 0], neck: [4, 0, 0], head: [6, 0, 0] }],
  [0.62, { hips: [0, -104, 0], spine: [2, 0, 0], chest: [3, 0, 0], neck: [0, 6, 0], head: [0, 16, 0] }],
  [1, { hips: [0, -104, 0], spine: [2, 0, 0], chest: [3, 0, 0], neck: [0, 8, 0], head: [0, 20, 0] }],
];
// What closes in on him. A street lamp beside him is running dry; his own light is covered. A nightshade never walks (Ladi,
// 8 Dec: "they teleport"): the lamp dips, and when it is back they are nearer, always outside its light. `lamp` and each
// stand are [how far behind him, how far to his right] and, for a nightshade, how tall; a stand holds from its second on.
const HAUNT = {
  streethd: {
    lamp: [-0.5, 1.15],
    dips: [[2.9, 0.4], [4.3, 0.45], [5.7, 0.6]],
    stands: [
      [0, []],
      [2.9, [[4.7, -0.85, 2.0], [5.1, 0.72, 2.15]]],
      [4.3, [[3.6, -1.05, 2.0], [3.9, 0.95, 2.15], [5.2, -0.8, 2.05]]],
      [5.7, [[2.6, -1.0, 2.0], [2.9, 1.0, 2.15], [4.1, -1.35, 2.05], [4.7, 0.95, 1.95]]],
    ],
  },
};

const args = process.argv.slice(2), still = args.includes("--still");
// --rook file.glb: another model on Rook's rig in his place, for the film only.
const rook = args.includes("--rook") ? args.splice(args.indexOf("--rook"), 2)[1] : null;
const [out, ...names] = args.filter((a) => a !== "--still");

/** In the page: turns the bones of the figure nearest the shot's tile by window.pose, after its own clip has moved them. */
function act() {
  const scene = window.lanternfall.scene(), board = window.lanternfall.cam().board, own = scene.updateMatrixWorld;
  const V = scene.position.constructor, Q = scene.quaternion.constructor, set = new Map();
  let bones = null, body = null, lit = null;
  const find = () => {
    const x = window.shot.x - board.width / 2, z = window.shot.y - board.height / 2, p = new V();
    let near = 3;
    scene.traverse((o) => {
      if (o.name !== "hips" || (window.lit && !o.parent.parent?.getObjectByName("rook"))) return;
      o.getWorldPosition(p);
      const d = Math.hypot(p.x - x, p.z - z);
      if (d >= near) return;
      near = d;
      body = o.parent;
      bones = {};
      body.traverse((b) => (bones[b.name] = b));
    });
  };
  scene.updateMatrixWorld = function (force) {
    if (!bones) find();
    if (bones && window.pose) {
      // The clip may leave a bone alone: start from where it was before last time, not from last time's turn.
      for (const [b, { was, got }] of set) if (b.quaternion.equals(got)) b.quaternion.copy(was);
      const face = body.getWorldQuaternion(new Q());
      const turn = (n, axis, deg) => {
        const up = bones[n].parent.getWorldQuaternion(new Q());
        const a = axis.clone().applyQuaternion(face);
        if (n !== "hips") a.applyAxisAngle(new V(0, 1, 0), ((window.pose.hips?.[1] ?? 0) * Math.PI) / 180);
        a.applyQuaternion(up.invert());
        bones[n].quaternion.premultiply(new Q().setFromAxisAngle(a, (deg * Math.PI) / 180));
      };
      for (const [n, [fwd, left, lean]] of Object.entries(window.pose)) {
        if (!bones[n]) continue;
        const was = bones[n].quaternion.clone();
        turn(n, new V(0, 0, 1), -lean);
        turn(n, new V(0, 1, 0), left);
        turn(n, new V(1, 0, 0), fwd);
        set.set(bones[n], { was, got: bones[n].quaternion.clone() });
      }
    }
    if (bones && !lit && scene.getObjectByProperty("isPointLight", true)) {
      // A film light of his own: lantern warmth from low in front, a cold edge from behind.
      const P = scene.getObjectByProperty("isPointLight", true).constructor, at = body.getWorldPosition(new V());
      lit = [[0xffc08a, 3, 0.9, 0.75, 1.5], [0x6f8fff, 9, -1.1, 2.1, -1.2]].map(([c, i, x, y, z]) => {
        const l = new P(c, i * window.lit, 6, 1.7);
        l.position.set(at.x + x, y, at.z + z);
        scene.add(l);
        return l;
      });
    }
    if (bones && window.lit) {
      // Nobody else near him at the wreck, and his own lamp not burning out his face.
      const h = bones.head.getWorldPosition(new V()), p = new V();
      scene.traverse((o) => {
        if (window.alone && o.isSkinnedMesh && o.skeleton.bones.every((b) => b !== bones.hips)) o.visible = false;
        const glow = o.isSprite || o.geometry?.type === "SphereGeometry";
        if (window.clear && glow && o.getWorldPosition(p).distanceTo(h) < 4) o.visible = false;
        if (!o.isPointLight || lit?.includes(o) || o.intensity === o.userData.film || o.getWorldPosition(p).distanceTo(h) > 0.8) return;
        o.userData.film = o.intensity *= 0.2;
      });
    }
    if (bones && window.dim !== undefined) {
      const h = bones.head.getWorldPosition(new V()), p = new V();
      scene.traverse((o) => {
        const glow = o.isSprite || o.geometry?.type === "SphereGeometry";
        if ((!o.isPointLight && !glow) || o === window.ownLamp || o.getWorldPosition(p).distanceTo(h) > 2.6) return;
        const held = glow ? o.material : o, key = glow ? "opacity" : "intensity", was = held.userData;
        // The game may have set it again since: only then is what it holds a new full strength.
        if (held[key] !== was.dimmed) was.full = held[key];
        held[key] = was.dimmed = was.full * window.dim;
        if (glow) held.transparent = true;
      });
    }
    return own.call(this, force);
  };
}

/** In the page: the game's own nightshades behind the figure, all facing it, and a lamp beside him running dry. */
async function haunt() {
  const { T, GLTFLoader, MeshoptDecoder, clone } = window.film3, scene = window.lanternfall.scene(), load = (n) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/models/${n}.glb`), [g, post] = await Promise.all([load("nightshade"), load("six-hearths/lamp-post")]);
  const box = new T.Box3().setFromObject(g.scene), tall = box.max.y - box.min.y, clip = g.animations.find((a) => a.name === "reach");
  const all = Array.from({ length: 4 }, (_, i) => {
    const root = clone(g.scene), mixer = new T.AnimationMixer(root), a = mixer.clipAction(clip);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = new T.MeshBasicMaterial({ map: o.material.map, color: 0, transparent: true, alphaTest: 0.02, side: T.DoubleSide, depthWrite: false, fog: false });
      o.frustumCulled = false;
    });
    a.play();
    scene.add(root);
    return { root, mixer, a, at: i * 0.37 };
  });
  const size = new T.Box3().setFromObject(post.scene), lamp = new T.Group(), fire = new T.PointLight(0xffa050, 1, 7.6, 1.35);
  post.scene.scale.setScalar(2.6 / (size.max.y - size.min.y));
  post.scene.position.y = (-size.min.y * 2.6) / (size.max.y - size.min.y);
  fire.position.y = 2.2;
  lamp.add(post.scene, fire);
  scene.add(lamp);
  window.ownLamp = fire;
  window.stepHaunt = ({ t, dips, stands, lamp: [lb, lr] }) => {
    const b = window.lanternfall.cam().board, s = window.shot, yaw = (s.yaw * Math.PI) / 180, x = s.x - b.width / 2, z = s.y - b.height / 2;
    const now = stands.filter(([from]) => (from && from + 0.12) <= t).pop()[1];
    let light = 1 - 0.07 * (Math.sin(t * 23) * Math.sin(t * 7.3) + 0.5);
    for (const [from, long] of dips) if (t >= from && t < from + long) light = [0.05, 0.05, 0.45, 0.08, 0.6][Math.min(4, Math.floor(((t - from) / long) * 5))];
    window.dim = 0;
    const put = (o, back, right) => o.position.set(x + Math.sin(yaw) * back + Math.cos(yaw) * right, 0, z + Math.cos(yaw) * back - Math.sin(yaw) * right);
    put(lamp, lb, lr);
    fire.intensity = 21 * light;
    post.scene.traverse((o) => {
      if (!o.material?.emissive) return;
      o.material.userData.full ??= [o.material.emissiveIntensity, o.material.color.clone()];
      const [glow, color] = o.material.userData.full;
      o.material.emissiveIntensity = glow * light;
      if (o.material.emissiveMap || o.material.emissive.getHex()) o.material.color.copy(color).multiplyScalar(0.25 + 0.75 * light);
    });
    all.forEach((n, i) => {
      n.root.visible = !!now[i];
      if (!now[i]) return;
      const [back, right, high] = now[i];
      put(n.root, back, right);
      n.root.rotation.y = Math.atan2(x - n.root.position.x, z - n.root.position.z);
      n.root.scale.setScalar(high / tall);
      n.mixer.setTime(((n.at + t * 0.1) % 1) * clip.duration);
    });
  };
}

/** The pose k of the way through an act, eased from one moment to the next. */
function poseAt(keys, k) {
  const i = Math.max(1, keys.findIndex(([t]) => t >= k)), [t0, a] = keys[i - 1], [t1, b] = keys[i];
  const u = Math.min(1, Math.max(0, (k - t0) / (t1 - t0))), e = u * u * (3 - 2 * u);
  return Object.fromEntries(Object.keys(a).map((n) => [n, a[n].map((v, j) => v + (b[n][j] - v) * e)]));
}

/** In the page: the game's camera goes where window.shot says, and the markers a player needs are gone. */
function takeOver() {
  const lf = window.lanternfall, cam = lf.cam(), own = cam.update.bind(cam);
  cam.update = () => {
    own();
    lf.scene()?.traverse((o) => {
      if (o.isLine || o.geometry?.type === "RingGeometry") o.layers.set(31);
    });
    const s = window.shot, b = cam.board, t = cam.three;
    if (!s || !b) return;
    const x = s.x - b.width / 2, z = s.y - b.height / 2, up = (s.pitch * Math.PI) / 180, round = (s.yaw * Math.PI) / 180;
    t.fov = s.fov ?? 35;
    t.position.set(x + Math.sin(round) * Math.cos(up) * s.d, s.h + Math.sin(up) * s.d, z + Math.cos(round) * Math.cos(up) * s.d);
    t.lookAt(x, s.h, z);
    t.setViewOffset(cam.w, cam.h, -s.right * cam.w, 0, cam.w, cam.h);
    t.updateProjectionMatrix();
    t.updateMatrixWorld();
  };
}

(async () => {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio"] });
  for (const name of names.length ? names : Object.keys(SHOTS)) {
    const { part, piece, sec, from, to } = SHOTS[name];
    const context = await browser.newContext({ viewport: still ? { width: 800, height: 450 } : { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on("pageerror", (e) => console.error(name, "page error:", e.message));
    if (rook) await page.route(/\/models\/rook\.glb/, (r) => r.fulfill({ path: rook, contentType: "model/gltf-binary" }));
    await page.clock.install();
    await page.addInitScript(([part, piece]) => {
      if (part === 2) localStorage.setItem("lanternfall.part1", JSON.stringify({ far: "11", done: true }));
      localStorage.setItem(`lanternfall.part${part}`, JSON.stringify({ at: piece, far: piece }));
      localStorage.setItem("lanternfall.lastPart", String(part));
    }, [part, piece]);
    await page.goto(`${BASE}/full?nostills&noalarm`);
    await page.click("#hub-story");
    await page.waitForTimeout(900);
    await page.click(".sm-play");
    await page.waitForFunction(() => window.lanternfall.room()?.phase === "playing", null, { timeout: 60000 });
    await page.addStyleTag({ content: "body * { visibility: hidden !important; } #board { visibility: visible !important; } #play::after { display: none !important; }" });
    await page.evaluate(takeOver);
    if (ACTS[name]) await page.waitForFunction(() => window.lanternfall.scene());
    if (ACTS[name]) await page.evaluate((n) => ([window.lit, window.alone, window.clear] = n), [{ wreckhd: 1, gatehd: 0.6, streethd: 0.4 }[name] ?? 0, name === "wreckhd", name === "wreckhd" || name === "gatehd"]);
    if (ACTS[name]) await page.evaluate(act);
    if (HAUNT[name]) {
      const js = buildSync({ stdin: { contents: 'import * as T from "three"; import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"; import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"; import { clone } from "three/examples/jsm/utils/SkeletonUtils.js"; window.film3 = { T, GLTFLoader, MeshoptDecoder, clone };', resolveDir: __dirname }, bundle: true, write: false, format: "iife" }).outputFiles[0].text;
      await page.addScriptTag({ content: js });
      await page.evaluate(haunt);
    }
    const at = (k) => page.evaluate(([a, b, k, pose, haunt]) => {
      window.pose = pose;
      window.shot = Object.fromEntries(Object.entries({ right: 0, ...a }).map(([n, v]) => [n, v + ((b[n] ?? v) - v) * k]));
      if (haunt) window.stepHaunt(haunt);
    }, [from, to, k, ACTS[name] && poseAt(ACTS[name], k), HAUNT[name] && { ...HAUNT[name], t: k * sec }]);
    await at(0);
    // The last models and textures: until nothing has been on its way for a while.
    for (let quiet = 0, tries = 0; quiet < 8 && tries < 80; tries++) {
      quiet = (await page.evaluate(() => window.lanternfall.loading())) ? 0 : quiet + 1;
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(7000);
    if (still) {
      for (const k of HAUNT[name] ? [0.2, 0.47, 0.67, 0.9] : ACTS[name] ? [0, 0.42, 1] : [0, 1]) {
        await at(k);
        await page.waitForTimeout(1200);
        await page.screenshot({ path: join(out, `${name}-${k}.png`) });
      }
    } else {
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 4000)); // (ahead of a slow frame)
      const n = Math.round(FPS * sec);
      for (let f = 0; f < n; f++) {
        await at(f / (n - 1));
        await page.clock.runFor(f % 3 === 2 ? 41 : 42);
        await page.screenshot({ path: join(out, `${name}-${String(f).padStart(4, "0")}.jpg`), type: "jpeg", quality: 95 });
      }
    }
    console.log("filmed", name);
    await context.close();
  }
  await browser.close();
})();
