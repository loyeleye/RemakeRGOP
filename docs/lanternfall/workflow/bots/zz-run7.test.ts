// Gameplay thread's bots for run 7 (scratch only): the build's stand-in, throttled to every k-th tick.
import { it } from "vitest";
import { RUN7 } from "../src/engine/city.js";
import { Run7Room } from "../src/server/city.js";

const N = Number(process.env.N ?? 40);
function play(seed: number, every: number) {
  const r = new Run7Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  let i = 0, tries0 = 0, firstWin = -1;
  const why: string[] = [];
  for (; i < 4000; i++) {
    r.auto = i % every === 0;
    r.onTick();
    const s = r.state as any;
    if (s.tries > tries0) (why.push(String(s.why)), (tries0 = s.tries));
    if (s.end) { firstWin = s.tries === 0 ? s.game.tick : -1; break; }
    if (s.tries >= 3) break;
  }
  const s = r.state as any;
  return { first: !!s.end && s.tries === 0, won: !!s.end, tries: s.tries as number, left: s.end ? RUN7.glass - s.game.tick : 0, why };
}
it("run 7 bots", () => {
  const sets = (process.env.SETS ?? "base").split(",");
  for (const set of sets) {
    const [k, val] = set.split("=");
    const old = k && k !== "base" ? (RUN7 as any)[k] : undefined;
    if (k && k !== "base") (RUN7 as any)[k] = Number(val);
    for (const every of [1, 2, 3, 4]) {
      const res = Array.from({ length: N }, (_, s) => play(s + 1, every));
      const why = res.flatMap((x) => x.why).reduce((m: Record<string, number>, w) => ((m[w] = (m[w] ?? 0) + 1), m), {});
      const f = res.filter((x) => x.first);
      console.log(`R7 ${set} every ${every}: first round ${f.length}/${N}, within 3 tries ${res.filter((x) => x.won).length}/${N}, glass left on a first-round win ${f.length ? (f.reduce((a, x) => a + x.left, 0) / f.length).toFixed(0) : "-"} (min ${f.length ? Math.min(...f.map((x) => x.left)) : "-"}, max ${f.length ? Math.max(...f.map((x) => x.left)) : "-"}), losses ${JSON.stringify(why)}`);
    }
    if (k && k !== "base") (RUN7 as any)[k] = old;
  }
}, 1200000);
