/**
 * Films the title (scene.ts) and cuts it for the game: public/menu/title-{open,loop}[-tall].mp4 and title-still[-tall].webp.
 *   node tools/title-film/film.mjs [folder for the frames]
 * Needs ffmpeg and Playwright's Chromium. About 10 minutes on 4 cores; frames already in the folder are kept.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = dirname(fileURLToPath(import.meta.url)), menu = join(here, "../../public/menu"), out = process.argv[2] ?? "/tmp/title-film";
const FPS = 24, OPEN = 3.5, LOOP = 14, BLEND = 36, WORKERS = 4;
const SHAPES = { "": { W: 1600, H: 900 }, "-tall": { W: 810, H: 1440, margin: 1.12, lookY: 0.9, camY: 2.2 } };

const js = (await build({ entryPoints: [join(here, "scene.ts")], bundle: true, write: false, format: "iife", logLevel: "error" })).outputFiles[0].text;

async function shoot(shape, dir, frames, opening) {
  fs.mkdirSync(dir, { recursive: true });
  await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
    const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
    const p = await b.newPage();
    p.on("pageerror", (e) => console.error(e.message));
    await p.setContent("<body>");
    await p.addScriptTag({ content: js });
    await p.evaluate((o) => setup(o), shape);
    for (let i = w; i < frames; i += WORKERS) {
      const f = join(dir, `${String(i).padStart(4, "0")}.jpg`), t = i / FPS;
      if (fs.existsSync(f)) continue;
      const url = await p.evaluate(([t, open]) => frame(t, 2, "image/jpeg", open), opening ? [LOOP - OPEN + t, t] : [t, -1]);
      fs.writeFileSync(f, Buffer.from(url.split(",")[1], "base64"));
    }
    await b.close();
  }));
}

const ffmpeg = (...a) => execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...a], { stdio: "inherit" });
// The frames are full-range JPEGs; the clips are ordinary video range, both tagged the same, so the opening and the loop match.
const VIDEO = "scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+full_chroma_inp+bicubic,format=yuv420p";
// aq-mode 3 keeps bits for the near-black water and sky, which otherwise go blotchy and green.
const enc = (crf) => ["-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-x264-params", "aq-mode=3:aq-strength=1.1", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", "-an"];
for (const [name, shape] of Object.entries(SHAPES)) {
  const dir = join(out, name || "wide"), n = LOOP * FPS;
  await shoot(shape, join(dir, "open"), OPEN * FPS, true);
  await shoot(shape, join(dir, "loop"), n + BLEND, false);
  ffmpeg("-framerate", `${FPS}`, "-i", join(dir, "open/%04d.jpg"), "-vf", VIDEO, ...enc(19), join(menu, `title-open${name}.mp4`));
  // The loop's first 1.5 s are blended out of the 1.5 s after its end, so it runs on without a jump; the opening ends there too.
  ffmpeg("-framerate", `${FPS}`, "-i", join(dir, "loop/%04d.jpg"), "-filter_complex",
    `[0]${VIDEO},split=2[a][b];[a]trim=end_frame=${n},setpts=PTS-STARTPTS[head];[b]trim=start_frame=${n},setpts=PTS-STARTPTS,format=yuva444p,fade=out:0:${BLEND}:alpha=1[tail];[head][tail]overlay=eof_action=pass:format=yuv444,format=yuv420p`,
    ...enc(25), join(menu, `title-loop${name}.mp4`));
  ffmpeg("-i", join(dir, "loop/0164.jpg"), "-c:v", "libwebp", "-quality", "82", join(menu, `title-still${name}.webp`));
}
