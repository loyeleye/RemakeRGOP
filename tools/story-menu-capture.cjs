// Films the Story Mode menu's shots from the story's own places (src/client/story-menu.ts plays them, cut together by
// tools/story-menu-cut.py): run the server (npm start), then
//
//   node tools/story-menu-capture.cjs <out folder> [--still] [--rook file.glb] [shot ...]        (no shots: all of them)
//
// Each shot opens a story piece as a player would, takes over the camera (low, slow, the subject right of centre so the menu's
// words have the left), hides the play markers, then steps the page's clock one film frame at a time, so a slow machine
// records the same film. --still takes the first and last frame only, small, to judge the framing.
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
  streethd: { part: 2, piece: "8", sec: 5, from: { x: 74.5, y: 49.5, h: 1.0, d: 7, pitch: 5, yaw: 40, right: 0.14 }, to: { d: 5.6, yaw: 28 } },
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
// Walking up to armed men: chin down, shoulders round, a look to one side and back.
ACTS.gatehd = [
  [0, { spine: [6, 0, 0], chest: [8, 0, 0], neck: [6, 0, 0], head: [4, 6, 0] }],
  [0.35, { spine: [6, 0, 0], chest: [9, 4, 0], neck: [4, 10, 0], head: [2, 26, 3] }],
  [0.6, { spine: [6, 0, 0], chest: [9, 2, 0], neck: [4, 8, 0], head: [3, 20, 3] }],
  [1, { spine: [4, 0, 0], chest: [6, 0, 0], neck: [6, -4, 0], head: [6, -12, 0] }],
];
// Alone in the city: he turns to look behind him, then sets his shoulders.
ACTS.streethd = [
  [0, { spine: [8, 0, 0], chest: [10, 0, 0], neck: [10, 0, 0], head: [12, 4, 3] }],
  [0.35, { spine: [6, -4, 0], chest: [7, -10, 0], neck: [4, -14, 0], head: [2, -30, 0] }],
  [0.6, { spine: [5, -4, 0], chest: [6, -9, 0], neck: [4, -12, 0], head: [2, -26, 0] }],
  [1, { spine: [0, 0, 0], chest: [-3, 0, 0], neck: [0, 0, 0], head: [-2, 4, 0] }],
];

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
        const a = axis.clone().applyQuaternion(face).applyQuaternion(up.invert());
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
    return own.call(this, force);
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
    if (ACTS[name]) await page.evaluate((n) => ([window.lit, window.alone, window.clear] = n), [name.endsWith("hd") ? 1 : 0, name === "wreckhd", name === "wreckhd" || name === "gatehd"]);
    if (ACTS[name]) await page.evaluate(act);
    const at = (k) => page.evaluate(([a, b, k, pose]) => (window.pose = pose, window.shot = Object.fromEntries(Object.entries({ right: 0, ...a }).map(([n, v]) => [n, v + ((b[n] ?? v) - v) * k]))), [from, to, k, ACTS[name] && poseAt(ACTS[name], k)]);
    await at(0);
    // The last models and textures: until nothing has been on its way for a while.
    for (let quiet = 0, tries = 0; quiet < 8 && tries < 80; tries++) {
      quiet = (await page.evaluate(() => window.lanternfall.loading())) ? 0 : quiet + 1;
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(7000);
    if (still) {
      for (const k of ACTS[name] ? [0, 0.42, 1] : [0, 1]) {
        await at(k);
        await page.waitForTimeout(1200);
        await page.screenshot({ path: join(out, `${name}-${k}.png`) });
      }
    } else {
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 4000)); // (ahead of a slow frame)
      const n = FPS * sec;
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
