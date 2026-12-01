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
  for (const [banks, every] of [[2, 4]] as const) {
    BORDER.banks = banks;
    const res = Array.from({ length: N }, (_, k) => play(k + 1, every));
    const done = res.filter((x) => x.done);
    const by = [0, 1, 2, 3].map((l) => res.reduce((a, x) => a + x.lostAt.filter((y) => y === l).length, 0));
    const med = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
    for (const [k, x] of res.entries()) if (x.tries > 5) console.log(`BORDER seed ${k + 1}: tries ${x.tries}, done ${x.done}, lost at ${JSON.stringify(x.lostAt.slice(0, 8))}`);
    const noLoss = res.filter((x) => x.tries === 0).length;
    console.log(`BORDER banks ${banks}, every ${every}: done ${done.length}/${N}, no loss ${noLoss}/${N}, median ${med(done.map((x) => x.secs)).toFixed(0)} s (max ${Math.max(...done.map((x) => x.secs)).toFixed(0)}), losses by lamp ${JSON.stringify(by)}, avg tries ${(res.reduce((a, x) => a + x.tries, 0) / N).toFixed(1)}`);
  }
  BORDER.banks = 2;
}, 1200000);
