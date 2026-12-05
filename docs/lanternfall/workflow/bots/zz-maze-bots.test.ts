// Gameplay thread's bots for the border maze (scratch only): the build's stand-in on each route, throttled to every k-th tick.
import { it } from "vitest";
import { BORDER } from "../src/engine/border.js";
import { BorderRoom } from "../src/server/border.js";

const N = Number(process.env.N ?? 40);
function play(seed: number, every: number) {
  const r = new BorderRoom({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  let i = 0;
  for (; i < 12000; i++) {
    r.auto = i % every === 0;
    r.onTick();
    if ((r.state as any).end?.done) break;
  }
  const s = r.state as any;
  return { done: !!s.end?.done, secs: i * 0.6, tries: s.tries as number };
}
it("maze bots", () => {
  const routes = (process.env.ROUTES ?? "straight,long,A4,A4b,B5w,C8,D8").split(",");
  for (const route of routes) for (const every of [1, 3]) {
    (BORDER.auto as any).route = route;
    const res = Array.from({ length: N }, (_, k) => play(k + 1, every));
    const done = res.filter((x) => x.done);
    const med = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
    console.log(`MAZE ${route} every ${every}: done ${done.length}/${N}, no loss ${res.filter((x) => x.tries === 0).length}/${N}, mean tries ${(res.reduce((a, x) => a + x.tries, 0) / N).toFixed(2)}, 3+ tries ${res.filter((x) => x.tries >= 3).length}/${N}, median ${(med(done.map((x) => x.secs)) / 60).toFixed(1)} min, slowest ${(Math.max(...done.map((x) => x.secs)) / 60).toFixed(1)} min`);
  }
  (BORDER.auto as any).route = "straight";
}, 3600000);
