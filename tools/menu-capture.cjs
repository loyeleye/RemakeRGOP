// Films the main menu's three backdrops (public/menu/*.mp4 and *.webp) from the game's own maps and characters, at night.
//   npm run build && node tools/menu-capture.cjs [story|mp|shop ...] [--still [0 to 1]] [--frames DIR] [--out DIR]
// Every frame is drawn on its own clock, so a slow machine films the same loop as a fast one. Needs Playwright and ffmpeg.
const { chromium } = require("playwright");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs"), http = require("node:http"), path = require("node:path");

const root = path.join(__dirname, ".."), dist = path.join(root, "dist");
const args = process.argv.slice(2), still = args.includes("--still");
// --still 0.25 draws the frame a quarter of the way through.
const stillAt = still ? Number(args[args.indexOf("--still") + 1]) || 0 : 0;
const out = args.includes("--out") ? path.resolve(args[args.indexOf("--out") + 1]) : path.join(root, "public/menu");
// --frames DIR keeps each take's frames there, and films only the takes whose frames are not there yet.
const kept = args.includes("--frames") ? path.resolve(args[args.indexOf("--frames") + 1]) : null;
const FPS = 24, SECONDS = 9, FADE = 1, JOIN = 0.75, TICK = 0.6, W = 1920, H = 1080;

const NIGHT = {
  sky: { zenith: "#04030c", sky: "#0b0820", haze: "#2a1636", below: "#05040d", stars: 0, disc: 0 },
  fog: "#0c0820", clouds: "#1d1738", hemi: ["#3a3a78", "#120c20", 0.3], sun: ["#6f7ddc", 1.1], exposure: 1.05,
};
const TAU = Math.PI * 2;
/** `u` runs 0 to 1 over the loop: whatever moves with it ends where it began. */
const wave = (u, n = 1, at = 0) => Math.sin(TAU * (u * n + at));

const DAWN = "#ffb347", DUSK = "#8f6bff";
/** The flame inside a staff's lantern. */
const FLAME = { size: 0.8, core: 0.05, through: true, reach: 2.5 };
/** A golden wisp, which the game draws pure white (view3d.ts, WISP_GOLD). */
const GOLDEN = { color: "#ffffff", size: 1.5, core: 0.17, haze: 0.13, reach: 14 };

/** Play by night, light enough to follow. */
const PLAY = { ...NIGHT, hemi: ["#5a5fa8", "#1c1430", 0.55], sun: ["#8fa0ff", 1.2], exposure: 1 };

// All three stand on maps from the redesign, which have the better models (Ladi, 24 Dec).
const SHOTS = {
  // Rook before the great fire under the tree of Night Glade, seen from behind.
  story: { shrine: "night-wood", frame: (u) => {
    const z = 4.2, x = 0.95, s = wave(u);
    return {
      pos: [0.2 + 0.3 * s, 1.25, z + 5.4 - 0.25 * wave(u, 1, 0.25)], look: [-1.25, 2.3, z], fov: 48, fire: 92 + 12 * wave(u, 7) + 7 * wave(u, 16),
      actors: [{ model: "rook", at: [x, 0, z], yaw: 3.0, clip: "idle", u }],
      glows: [
        { at: [x + 0.9, 2.4, z - 1.1], color: "#ff7a2c", power: 12 + 2 * wave(u, 7), reach: 4 },
        { at: [x - 1, 1.7, z - 1.2], color: "#ff9a4c", power: 9 + 2 * wave(u, 11), reach: 4 },
        { at: [x - 1.5, 2.2, z + 2.5], color: "#5f78ff", power: 6, reach: 6 },
      ],
    };
  } },
  // Two takes, one leading to the other (Ladi, 24 Dec): the walk, for awe and wonder, then the pull.
  mp: { crf: 30, takes: [
    // Dawn and dusk walk up to the brazier with their staffs, among wisps of both their colours. A golden one rises from the fire.
    { shrine: "sundial-observatory", seconds: 7, frame: (u, t) => {
      const z = 10.6 - 0.75 * t, rise = Math.min(1, Math.max(0, (t - 4) / 2.6)), ease = rise * rise * (3 - 2 * rise);
      return {
        pos: [0.15 * wave(t / 9), 1.1 + 0.05 * t, 15.4 - 0.3 * t], look: [-2.2 + 0.05 * t, 3.4 - 0.1 * t, 4], fov: 45, fire: 85 + 10 * wave(t / 9, 8) + 30 * ease,
        actors: [
          { model: "dawn", at: [-1.05, 0, z], yaw: Math.PI + 0.05, clip: "walk", u: t / 9 },
          { model: "dusk", at: [1.05, 0, z + 0.25], yaw: Math.PI - 0.05, clip: "walk", u: t / 9 + 0.05 },
        ],
        glows: [
          { at: 0, ...FLAME, color: DAWN, haze: 0.2, power: 1.2 },
          { at: 1, ...FLAME, color: DUSK, haze: 0.3, power: 1.2 },
          { at: [-2.4, 2.6, z - 1.2], color: "#ff8a3c", power: 9, reach: 5 },
          { at: [2.4, 2.6, z - 1.2], color: "#7a4dff", power: 16, reach: 5 },
          { at: [0, 2.4, z + 3], color: "#5f78ff", power: 5, reach: 6 },
          { at: [0, 2.2 + 1.5 * ease, 0], ...GOLDEN, scale: 0.01 + ease, power: 14 * ease },
          // They drift along with the two, and keep to either side of them.
          ...Array.from({ length: 16 }, (_, i) => {
            const side = i % 2 ? 1 : -1, r = 0.35 + (((i * 5) % 8) / 8) * 3.1;
            return {
              at: [side * (1.5 + r + 0.3 * wave(t / 9, 1, i / 16)), 0.6 + ((i * 7) % 10) * 0.33 + 0.16 * wave(t / 9, 2, i / 7), z + 1 - ((i * 3) % 8) * 1.1 + 0.3 * wave(t / 9, 1, i / 5)],
              color: (i >> 1) % 2 ? DUSK : DAWN, size: 0.75, core: 0.075, haze: 0.28, power: i < 6 ? 1.6 : 0, reach: 3.5,
            };
          }),
        ],
      };
    } },
    // They pull at the golden wisp over the brazier, under the great ring of Sundial Court.
    { shrine: "sundial-observatory", seconds: 8, frame: (_, t) => {
      const u = t / 9, z = 7, gap = 1.8, ox = 0.42 * wave(u) + 0.1 * wave(u, 5), oy = 1.95 + 0.06 * wave(u, 3);
      return {
        pos: [0.25 * wave(u, 1, 0.2), 0.5, z + 6.2], look: [-1.3, 2.4, z], fov: 43, fire: 60 + 10 * wave(u, 8),
        actors: [
          { model: "dawn", at: [-gap, 0, z], yaw: 1.45, clip: "pull", u },
          { model: "dusk", at: [gap, 0, z], yaw: -1.45, clip: "pull", u: u + 0.3 },
        ],
        glows: [
          { at: [ox, oy, z], ...GOLDEN, power: 8 + 2 * wave(u, 9) },
          // Each staff's own flame, in its lantern, where its beam starts.
          { at: 0, ...FLAME, color: DAWN, haze: 0.2, power: 1.2 + 0.2 * wave(u, 13) },
          { at: 1, ...FLAME, color: DUSK, haze: 0.3, power: 1.2 + 0.2 * wave(u, 11) },
          { at: [gap + 1, 2.4, z - 1.6], color: "#7a4dff", power: 22, reach: 6 },
          { at: [-gap - 1, 2.4, z - 1.6], color: "#ff8a3c", power: 14, reach: 6 },
          { at: [gap + 0.3, 1.8, z + 2.2], color: DUSK, power: 6, reach: 4 },
          { at: [-gap + 0.7, 1.6, z + 1.5], color: "#ffb070", power: 1.6, reach: 2.4 },
        ],
        beams: [
          { from: 0, to: [ox, oy, z], color: DAWN, wide: 0.045 + 0.008 * wave(u, 13) },
          { from: 1, to: [ox, oy, z], color: DUSK, wide: 0.045 + 0.008 * wave(u, 11) },
        ],
      };
    } },
    // Then a shot of real play for each type of match (Ladi, 24 Dec), out of rounds between bots.
    // Timed, Score and Last Light look alike on the island: wisps pulled home to the brazier. In this stretch the four stand
    // square round it, two near and two on the far side, and the camera is high enough to see them all (Ladi, 24 Dec).
    // The water is dark, as at night: by day it is so bright that the far flames can hardly be seen against it (Ladi, 24 Dec).
    { round: { shrine: "tidepool-tide", seed: 24, each: 2, ticks: 57, opts: { golden: true }, flames: ["amber", "frost"] }, from: 45, seconds: 4.5, light: { ...PLAY, exposure: 0.8 }, frame: (_, t) => {
      const a = (50 * Math.PI) / 180 + 0.012 * (t - 2.2), s = Math.sin(a), c = Math.cos(a), far = 9.6 - 0.1 * t;
      return { water: "#5a68a4", live: [17, 14], pos: [far * s, 9.4 - 0.08 * t, far * c], look: [-2.5 * c, 0.3, 2.5 * s], fov: 40 };
    } },
    // Bonfire: wisps are pulled into the ring of fire, and it scores the ones it holds.
    { round: { shrine: "misty-moor", seed: 2, each: 2, ticks: 60, opts: { bonfire: true } }, from: 9, seconds: 4.5, light: PLAY, frame: (_, t) => (
      { live: [23, 23], pos: [-2 + 0.25 * t, 6, 12.5 - 0.15 * t], look: [-3.4 + 0.1 * t, 1.6, 0], fov: 42 }) },
    // Dark Harvest: the Fist lunges at a lamplighter carrying flames, who puts it out.
    { round: { shrine: "dark-harvest", seed: 1, each: 6, ticks: 170, opts: { harvest: true, golden: true } }, from: 150.2, seconds: 4.5, light: PLAY, frame: (_, t) => (
      { live: [121, 69], pos: [1 + 0.15 * t, 4.7, 8.8 - 0.1 * t], look: [-2 + 0.15 * t, 1.4, 0], fov: 42 }) },
  ] },
  // A hooded seller in the snowy square of Aqueduct Courts, with wisps for sale and the town behind.
  shop: { shrine: "aqueduct-courts", frame: (u) => {
    // Set out as if the stall faced south, then turned about its spot in the square.
    const turn = Math.PI * 1.25, c = Math.cos(turn), s = Math.sin(turn), sx = 0.85;
    const at = (x, y, z) => [-7 + c * x + s * z, y, 7 - s * x + c * z];
    return {
      pos: at(0.2 * wave(u) - 0.1, 1.3, 3.1), look: at(-0.05, 1.68, 0), fov: 44, fire: 60 + 8 * wave(u, 8),
      actors: [
        { model: "stall", at: at(sx, 0, 0), yaw: turn - 0.12, u: 0, size: 1.5 },
        { model: "dawn", at: at(sx - 0.02, 0, -0.6), yaw: turn - 0.25, clip: "idle", u },
      ],
      glows: [
        ...[["#ffb347", -0.34], ["#4fe0d0", 0.02], ["#a06bff", 0.36]].map(([color, dx], i) => ({ at: at(sx + dx, 1.2 + 0.03 * wave(u, 2, i / 3), 0.4), color, size: 0.42, core: 0.055, haze: 0.3, power: 1.1, reach: 3 })),
        { at: at(sx + 0.05, 1.5, 0.1), color: "#ff9a50", power: 2.6 + 0.3 * wave(u, 9), reach: 2.6 },
        { at: at(sx - 0.6, 0.7, 1.9), color: "#ffa860", power: 1.5, reach: 2.4 },
      ],
    };
  } },
};

(async () => {
  const names = Object.keys(SHOTS).filter((n) => !args.some((a) => SHOTS[a]) || args.includes(n));
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
  const server = http.createServer((q, r) => {
    const file = path.join(dist, path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/\/$/, "/index.html"));
    fs.readFile(file, (e, body) => (e ? r.writeHead(404).end() : r.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(body)));
  });
  await new Promise((ok) => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}/?reelcapture`;
  fs.mkdirSync(out, { recursive: true });

  /** Draws part `k` of the `pages` equal parts of a take, in a browser of its own, into `dir`. */
  async function shoot(name, take, dir, count, pages, k) {
    // (A browser each: the pages of one browser take turns at a single drawing thread.)
    const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.setDefaultTimeout(120_000);
    page.on("pageerror", (e) => console.error(name, e.message));
    await page.goto(url);
    await page.addStyleTag({ content: "body>*:not(:has(#board)):not(#board){display:none!important}#home,#lobby,.music-toggle{display:none!important}#play::after{content:none!important}" });
    await page.waitForFunction(() => window.lanternfall);
    if (take.round) await page.evaluate((r) => window.lanternfall.playRound(r), take.round);
    const draw = (i) => {
      const t = stillAt * take.seconds + i / FPS;
      if (take.round) return page.evaluate(([at, ms, shot]) => (window.lanternfall.playFrame(at, ms), window.lanternfall.film(shot)), [take.from + t / TICK, 200_000 + t * 1000, { light: take.light, ...take.frame(t / take.seconds, t) }]);
      return page.evaluate(([ms, shrine, shot]) => (window.lanternfall.reelFrame(0, ms, shrine), window.lanternfall.film(shot)), [200_000 + t * 1000, take.shrine, { light: NIGHT, ...take.frame((t / take.seconds) % 1, t) }]);
    };
    for (let n = 0; ; n++) {
      const ok = (await draw(0)) && !(await page.evaluate(() => window.lanternfall.loading?.()));
      if (ok && n > 6) break;
      if (n > 200) throw new Error(`${name}: its models never loaded`);
      await page.waitForTimeout(400);
    }
    const from = Math.floor((count * k) / pages), to = Math.floor((count * (k + 1)) / pages);
    // (A few frames to settle in; a round in play gets a second and a half, so that what is already under way has begun.)
    for (let i = take.round ? -FPS * 1.5 : Math.max(0, from - 3); i < to; i++) {
      await draw(i);
      if (i < from) continue;
      await page.screenshot({ path: path.join(dir, `${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 95 });
    }
    await browser.close();
  }

  // About one browser for each processor to spare. The parts of a film wait their turn for one.
  let spare = 3;
  const queue = [];
  const inTurn = async (job) => {
    if (spare) spare--;
    else await new Promise((ok) => queue.push(ok));
    try { return await job(); } finally { queue.length ? queue.shift()() : spare++; }
  };
  await Promise.all(names.map(async (name) => {
    const ff = (...a) => { const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" }); if (r.status) throw new Error(`${name}: ffmpeg failed`); };
    const film = SHOTS[name], takes = film.takes ?? [{ seconds: SECONDS, ...film }];
    const dirs = takes.map((_, n) => {
      if (!kept) return fs.mkdtempSync(path.join(require("node:os").tmpdir(), `menu-${name}-`));
      const dir = path.join(kept, `${name}-${n + 1}`);
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    });
    await Promise.all(takes.flatMap((take, n) => {
      // A film of one take runs on past its end, to be faded into its own start.
      const count = still ? 1 : FPS * (take.seconds + (film.takes ? 0 : FADE));
      if (fs.readdirSync(dirs[n]).length === count) return [];
      // A round in play is filmed in one go: its lamplighters, sparks and light carry on from frame to frame.
      const parts = still || take.round ? 1 : Math.max(1, Math.floor(3 / names.length));
      return Array.from({ length: parts }, (_, k) => inTurn(() => shoot(name, take, dirs[n], count, parts, k)));
    }));
    if (still) dirs.forEach((dir, k) => ff("-i", path.join(dir, "0000.jpg"), "-c:v", "libwebp", "-quality", "84", path.join(out, film.takes ? `${name}-${k + 1}.webp` : `${name}.webp`)));
    else {
      // Each take fades into the next, and the last into the first second of the first, which is where the loop comes round:
      // so the film itself opens a second in. (The sparks do not repeat, so even a film of one take needs its fade.)
      const ins = dirs.flatMap((dir) => ["-framerate", String(FPS), "-i", path.join(dir, "%04d.jpg")]);
      let graph = `[0]split[a][b];[a]trim=end_frame=${FPS * FADE},setpts=PTS-STARTPTS[head];[b]trim=start_frame=${FPS * FADE},setpts=PTS-STARTPTS[v0];`, last = "v0", len = takes[0].seconds - (film.takes ? FADE : 0);
      for (let k = 1; k < takes.length; k++) {
        graph += `[${last}][${k}]xfade=transition=fade:duration=${JOIN}:offset=${len - JOIN}[v${k}];`;
        last = `v${k}`;
        len += takes[k].seconds - JOIN;
      }
      graph += `[${last}][head]xfade=transition=fade:duration=${FADE}:offset=${len - FADE},format=yuv420p[v]`;
      const mp4 = path.join(out, `${name}.mp4`);
      ff(...ins, "-filter_complex", graph, "-map", "[v]", "-c:v", "libx264", "-preset", "slow", "-crf", String(film.crf ?? 25), "-movflags", "+faststart", mp4);
      ff("-i", path.join(dirs[0], `${String(FPS * FADE).padStart(4, "0")}.jpg`), "-c:v", "libwebp", "-quality", "84", path.join(out, `${name}.webp`));
    }
    if (!kept) dirs.forEach((dir) => fs.rmSync(dir, { recursive: true }));
    console.log(name, "done");
  }));
  server.close();
})().catch((e) => (console.error(e), process.exit(1)));
