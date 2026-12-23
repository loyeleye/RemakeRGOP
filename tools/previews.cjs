// Renders the still picture of every shrine that the lobby shows while the 3D map loads.
//
//   npm run build && npx tsx src/server/node.ts &      (the game on localhost:8787)
//   node tools/previews.cjs [shrine-id ...]            (no ids: every shrine)
//
// Each picture is the lobby's own backdrop (?reelcapture), drawn once all of the shrine's models
// have arrived, saved as public/previews/<id>.webp at 960x540. Re-run it for a map whenever that
// map's look changes. Needs python3 with Pillow for the WebP step.
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

(async () => {
  const out = path.join(__dirname, "..", "public", "previews");
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.goto((process.env.LANTERNFALL_URL || "http://localhost:8787") + "/?reelcapture");
  // The canvas alone: no menus, and no lobby vignette (the lobby lays its own over the picture).
  await page.addStyleTag({ content: "#home, #lobby, .music-toggle, #play > :not(#board) { display: none !important; } #play::after { display: none !important; }" });
  await page.waitForTimeout(6000);
  const ids = process.argv.length > 2 ? process.argv.slice(2) : await page.evaluate(() => window.lanternfall.shrines());
  for (const id of ids) {
    // Draw until the loading manager has been quiet for a few frames in a row, so no model is missing.
    let quiet = 0;
    for (let i = 0; i < 240 && (quiet < 4 || i < 8); i++) {
      const busy = await page.evaluate(([s, t]) => (window.lanternfall.reelFrame(0, t, s), window.lanternfall.loading()), [id, 8000 + i]);
      quiet = busy ? 0 : quiet + 1;
      await page.waitForTimeout(500);
    }
    const png = path.join(out, `${id}.png`), webp = path.join(out, `${id}.webp`);
    await page.locator("#board").screenshot({ path: png });
    execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').save(sys.argv[2], 'WEBP', quality=74, method=6)", png, webp]);
    fs.unlinkSync(png);
    console.log(id, Math.round(fs.statSync(webp).size / 1024) + " KB", quiet < 4 ? "(still loading when drawn!)" : "");
  }
  await b.close();
})();
