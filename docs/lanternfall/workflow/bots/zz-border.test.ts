// Gameplay thread's bots for the border run (scratch only): the build's stand-in, throttled to every k-th tick.
import { it } from "vitest";
import { BORDER } from "../src/engine/border.js";
import { BorderRoom } from "../src/server/border.js";

const N = Number(process.env.N ?? 40);
function play(seed: number, every: number) {
  const r = new BorderRoom({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  const lostAt: number[] = [];
  let lastTries = 0, i = 0;
  for (; i < 6000; i++) {
    r.auto = i % every === 0;
    r.onTick();
    const s = r.state as any;
    if (s.tries > lastTries) (lostAt.push(s.at), (lastTries = s.tries));
    if (s.end?.done) break;
  }
  const s = r.state as any;
  return { done: !!s.end?.done, secs: (i * 0.6), tries: s.tries as number, lostAt };
}
it("border bots", () => {
  const W = { ...BORDER.west }, E = { ...BORDER.east };
  for (const set of (process.env.SETS ?? "base").split(";")) {
    for (const kv of set === "base" ? [] : set.split(",")) { const [k, v] = kv.split("="); const [a, b] = k!.split("."); ((BORDER as any)[a!])[b!] = Number(v); }
    for (const branch of [0, 1]) for (const every of [1, 3]) {
      BORDER.auto.branch = branch;
      const res = Array.from({ length: N }, (_, k) => play(k + 1, every));
      const done = res.filter((x) => x.done);
      const med = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
      console.log(`BORDER ${set} ${branch ? "east" : "west"} every ${every}: done ${done.length}/${N}, no loss ${res.filter((x) => x.tries === 0).length}/${N}, mean tries ${(res.reduce((a, x) => a + x.tries, 0) / N).toFixed(2)}, median ${med(done.map((x) => x.secs)).toFixed(0)} s`);
    }
    Object.assign(BORDER.west, W); Object.assign(BORDER.east, E);
  }
  BORDER.auto.branch = 0;
}, 1200000);
