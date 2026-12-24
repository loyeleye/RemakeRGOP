// Films the main menu's three backdrops (public/menu/*.mp4 and *.webp) from the game's own maps and characters, at night.
//   npm run build && node tools/menu-capture.cjs [story|mp|shop ...] [--still] [--out DIR]
// Every frame is drawn on its own clock, so a slow machine films the same loop as a fast one. Needs Playwright and ffmpeg.
const { chromium } = require("playwright");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs"), http = require("node:http"), path = require("node:path");

const root = path.join(__dirname, ".."), dist = path.join(root, "dist");
const args = process.argv.slice(2), still = args.includes("--still");
// --still 0.25 draws the frame a quarter of the way through.
const stillAt = still ? Number(args[args.indexOf("--still") + 1]) || 0 : 0;
const out = args.includes("--out") ? path.resolve(args[args.indexOf("--out") + 1]) : path.join(root, "public/menu");
const FPS = 24, SECONDS = 9, FADE = 1, W = 1920, H = 1080;

const NIGHT = {
  sky: { zenith: "#04030c", sky: "#0b0820", haze: "#2a1636", below: "#05040d", stars: 0, disc: 0 },
  fog: "#0c0820", clouds: "#1d1738", hemi: ["#3a3a78", "#120c20", 0.3], sun: ["#6f7ddc", 1.1], exposure: 1.05,
};
const TAU = Math.PI * 2;
/** `u` runs 0 to 1 over the loop: whatever moves with it ends where it began. */
const wave = (u, n = 1, at = 0) => Math.sin(TAU * (u * n + at));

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
  // Dawn and dusk pull at one wisp over the brazier, under the great ring of Sundial Court.
  mp: { shrine: "sundial-observatory", frame: (u) => {
    const z = 7, gap = 1.8, ox = 0.42 * wave(u) + 0.1 * wave(u, 5), oy = 1.95 + 0.06 * wave(u, 3);
    return {
      pos: [0.25 * wave(u, 1, 0.2), 0.5, z + 6.2], look: [-1.3, 2.4, z], fov: 43, fire: 60 + 10 * wave(u, 8),
      actors: [
        { model: "dawn", at: [-gap, 0, z], yaw: 1.45, clip: "pull", u },
        { model: "dusk", at: [gap, 0, z], yaw: -1.45, clip: "pull", u: u + 0.3 },
      ],
      glows: [
        { at: [ox, oy, z], color: "#ffb347", size: 1.7, core: 0.17, haze: 0.22, power: 9 + 2 * wave(u, 9) },
        // Each staff's own flame, in its lantern, where its beam starts.
        { at: 0, color: "#ffb347", size: 0.8, core: 0.05, haze: 0.2, through: true, power: 1.2 + 0.2 * wave(u, 13), reach: 2.5 },
        { at: 1, color: "#8f6bff", size: 0.8, core: 0.05, haze: 0.3, through: true, power: 1.2 + 0.2 * wave(u, 11), reach: 2.5 },
        { at: [gap + 1, 2.4, z - 1.6], color: "#7a4dff", power: 22, reach: 6 },
        { at: [-gap - 1, 2.4, z - 1.6], color: "#ff8a3c", power: 14, reach: 6 },
        { at: [gap + 0.3, 1.8, z + 2.2], color: "#8f6bff", power: 6, reach: 4 },
        { at: [-gap + 0.7, 1.6, z + 1.5], color: "#ffb070", power: 1.6, reach: 2.4 },
      ],
      beams: [
        { from: 0, to: [ox, oy, z], color: "#ffb347", wide: 0.045 + 0.008 * wave(u, 13) },
        { from: 1, to: [ox, oy, z], color: "#8f6bff", wide: 0.045 + 0.008 * wave(u, 11) },
      ],
    };
  } },
  // Ladi's fallback for Multiplayer, filmed only when it is named: the two walk up to the brazier among wisps of both colours.
  walk: { extra: true, shrine: "sundial-observatory", frame: (u) => {
    const z = 8.6 - 2.4 * u;
    const wisps = Array.from({ length: 14 }, (_, i) => {
      const a = i * 2.4, r = 1.7 + (i % 5) * 0.75;
      return {
        at: [Math.sin(a + 0.5 * wave(u, 1, i / 14)) * r * 1.25, 0.7 + ((i * 7) % 10) * 0.3 + 0.18 * wave(u, 2, i / 14), 6.6 + Math.cos(a) * r],
        color: i % 2 ? "#8f6bff" : "#ffb347", size: 0.75, core: 0.075, haze: 0.28, power: i < 6 ? 1.6 : 0, reach: 3.5,
      };
    });
    return {
      pos: [0.2 * wave(u), 1.1, 16.5 - 1.2 * u], look: [-2.1, 3.3, 5], fov: 47, fire: 85 + 10 * wave(u, 8),
      actors: [
        { model: "dawn", at: [-1.05, 0, z], yaw: Math.PI + 0.06, clip: "walk", u },
        { model: "dusk", at: [1.05, 0, z + 0.25], yaw: Math.PI - 0.06, clip: "walk", u: u + 0.5 },
      ],
      glows: [
        { at: 0, color: "#ffb347", size: 0.8, core: 0.05, haze: 0.2, through: true, power: 1.2, reach: 2.5 },
        { at: 1, color: "#8f6bff", size: 0.8, core: 0.05, haze: 0.3, through: true, power: 1.2, reach: 2.5 },
        { at: [-2.6, 2.6, z - 1.2], color: "#ff8a3c", power: 9, reach: 5 },
        { at: [2.6, 2.6, z - 1.2], color: "#7a4dff", power: 16, reach: 5 },
        { at: [0, 2.4, z + 3], color: "#5f78ff", power: 5, reach: 6 },
        ...wisps,
      ],
    };
  } },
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
  const names = Object.keys(SHOTS).filter((n) => (args.some((a) => SHOTS[a]) ? args.includes(n) : !SHOTS[n].extra));
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
  const server = http.createServer((q, r) => {
    const file = path.join(dist, path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/\/$/, "/index.html"));
    fs.readFile(file, (e, body) => (e ? r.writeHead(404).end() : r.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(body)));
  });
  await new Promise((ok) => server.listen(0, ok));
  const url = `http://localhost:${server.address().port}/?reelcapture`;
  fs.mkdirSync(out, { recursive: true });
  await Promise.all(names.map(async (name) => {
    const { shrine, frame } = SHOTS[name];
    const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), `menu-${name}-`));
    const count = still ? 1 : FPS * (SECONDS + FADE);
    // About one page for each processor to spare: a film shot alone is shared out between them.
    const pages = still ? 1 : Math.max(1, Math.floor(3 / names.length));
    await Promise.all(Array.from({ length: pages }, async (_, k) => {
      // (A browser each: the pages of one browser take turns at a single drawing thread.)
      const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
      const page = await browser.newPage({ viewport: { width: W, height: H } });
      page.setDefaultTimeout(120_000);
      page.on("pageerror", (e) => console.error(name, e.message));
      await page.goto(url);
      await page.addStyleTag({ content: "body>*:not(:has(#board)):not(#board){display:none!important}#home,#lobby,.music-toggle{display:none!important}#play::after{content:none!important}" });
      await page.waitForFunction(() => window.lanternfall);
      const draw = (i) => page.evaluate(([ms, shrine, shot]) => (window.lanternfall.reelFrame(0, ms, shrine), window.lanternfall.film(shot)), [200_000 + (i * 1000) / FPS, shrine, { light: NIGHT, ...frame((stillAt + i / (FPS * SECONDS)) % 1) }]);
      for (let n = 0; ; n++) {
        const ok = (await draw(0)) && !(await page.evaluate(() => window.lanternfall.loading?.()));
        if (ok && n > 6) break;
        if (n > 200) throw new Error(`${name}: its models never loaded`);
        await page.waitForTimeout(400);
      }
      const from = Math.floor((count * k) / pages), to = Math.floor((count * (k + 1)) / pages);
      for (let i = Math.max(0, from - 3); i < to; i++) {
        await draw(i);
        if (i < from) continue; // (a few to settle in)
        await page.screenshot({ path: path.join(dir, `${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 95 });
      }
      await browser.close();
    }));
    const ff = (...a) => { const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" }); if (r.status) throw new Error(`${name}: ffmpeg failed`); };
    ff("-i", path.join(dir, "0000.jpg"), "-c:v", "libwebp", "-quality", "84", path.join(out, `${name}.webp`));
    // The sparks do not repeat, so the second after the loop is faded into its first.
    if (!still) ff("-framerate", String(FPS), "-i", path.join(dir, "%04d.jpg"), "-filter_complex",
      `[0]split[a][b];[a]trim=start_frame=${FPS * SECONDS},setpts=PTS-STARTPTS[t];[b]trim=end_frame=${FPS * SECONDS},setpts=PTS-STARTPTS[m];[t][m]xfade=transition=fade:duration=${FADE - 1 / FPS}:offset=0,format=yuv420p[v]`,
      "-map", "[v]", "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-movflags", "+faststart", path.join(out, `${name}.mp4`));
    fs.rmSync(dir, { recursive: true });
    console.log(name, "done");
  }));
  server.close();
})().catch((e) => (console.error(e), process.exit(1)));
