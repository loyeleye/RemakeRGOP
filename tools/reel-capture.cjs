// Records the Myth Reel's clips (public/reel/<shrine>.mp4 and a .jpg poster) from the live
// renderer: run the server (npm start), then `node tools/reel-capture.cjs [beat ...]`. A beat
// can name another shrine to record it on, as `1:crystal-geode` (the mock game's other maps).
// The page is opened with ?reelcapture, which stops its own clock; each frame is drawn at a
// fixed time step through window.lanternfall.reelFrame and screenshotted, then ffmpeg encodes.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { mkdirSync, rmSync } = require("node:fs");
const { join } = require("node:path");

const URL_ = process.env.REEL_URL ?? "http://localhost:8787/?reelcapture";
const FPS = 24, SECONDS = 7, W = 1280, H = 720;
const out = join(__dirname, "..", "public", "reel");

(async () => {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.error("page error:", e));
  await page.goto(URL_);
  await page.addStyleTag({ content: "#home, #lobby, .music-toggle, #play::after { display: none !important; } #play::after { content: none !important; }" });
  // Every model in, and a few seconds of frames so the textures arrive.
  await page.waitForTimeout(12000);
  const names = ["sunwell-terrace", "ember-quarry", "moss-hollow", "cascade-falls", "night-glade", "fairy-glade", "glacier-floe"];
  const args = process.argv.slice(2);
  const jobs = (args.length ? args : names.map((_, i) => String(i))).map((a) => {
    const [b, shrine] = a.split(":");
    return { b: Number(b), shrine: shrine || null };
  });
  mkdirSync(out, { recursive: true });
  for (const { b, shrine } of jobs) {
    const tmp = join(require("node:os").tmpdir(), `reel-${b}-${shrine ?? "main"}`);
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    const t0 = 100000 + b * 20000;
    // Warm up: the shrine builds and its textures load before the first frame counts.
    for (let i = 0; i < 6; i++) {
      await page.evaluate(([b, t, s]) => window.lanternfall.reelFrame(b, t, s ?? undefined), [b, t0 - 2000 + i, shrine]);
      await page.waitForTimeout(700);
    }
    const n = FPS * SECONDS;
    for (let f = 0; f < n; f++) {
      await page.evaluate(([b, t, s]) => window.lanternfall.reelFrame(b, t, s ?? undefined), [b, t0 + (f * 1000) / FPS, shrine]);
      await page.screenshot({ path: join(tmp, `f${String(f).padStart(4, "0")}.png`) });
    }
    const name = shrine ?? names[b];
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(tmp, "f%04d.png"),
      "-c:v", "libx264", "-preset", "slow", "-crf", "31", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", join(out, `${name}.mp4`)]);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(tmp, "f0000.png"), "-q:v", "9", join(out, `${name}.jpg`)]);
    rmSync(tmp, { recursive: true, force: true });
    console.log("recorded", name);
  }
  await browser.close();
})();
