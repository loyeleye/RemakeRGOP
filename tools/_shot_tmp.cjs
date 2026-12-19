const { chromium } = require("playwright");
(async () => {
  const [shrine, out, cx, cy, zoom] = process.argv.slice(2); const beats=['0']; const close = cx ? { x: Number(cx), y: Number(cy), zoom: Number(zoom) } : undefined;
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.goto("http://localhost:8787/?reelcapture&teams=4");
  await page.addStyleTag({ content: "#home, #lobby, .music-toggle { display: none !important; }" });
  await page.waitForTimeout(8000);
  for (const bt of beats.length ? beats : ["0"]) {
    for (let i = 0; i < 12; i++) { await page.evaluate(([b, t, s, c]) => window.lanternfall.reelFrame(b, t, s, c), [Number(bt), 100000 + i, shrine, close]); await page.waitForTimeout(600); }
    await page.screenshot({ path: `${out}-${bt}.png` });
  }
  await b.close();
})();
