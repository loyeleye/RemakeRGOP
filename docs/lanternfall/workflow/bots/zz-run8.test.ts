// Gameplay thread's bots for run 8 (scratch only): the build's stand-in, throttled; dial sweeps.
import { it } from "vitest";
import { RUN8 } from "../src/engine/city8.js";
import { Run8Room } from "../src/server/city8.js";

const N = Number(process.env.N ?? 20);
function play(seed: number, every: number) {
  const r = new Run8Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  let maxLit = 0, i = 0;
  for (; i < 3000; i++) {
    r.auto = i % every === 0;
    r.onTick();
    const s = r.state as any;
    maxLit = Math.max(maxLit, s.lit);
    if (s.end || s.tries > 0 || s.closing >= 0 || s.thefts > 0) break;
  }
  const s = r.state as any;
  return { won: !!s.end && s.tries === 0 && !(s.thefts > 0), how: s.won as string | null, maxLit, why: s.thefts > 0 ? "theft" : s.closing >= 0 || s.tries > 0 ? String(s.why) : s.end ? "" : "stall", thefts: s.thefts, t: s.game.tick };
}
it("run 8 bots", () => {
  const sets = (process.env.SETS ?? "base").split(";");
  for (const set of sets) {
    const saved = { ...RUN8.lamp, glass: RUN8.glass } as any;
    for (const kv of set === "base" ? [] : set.split(",")) {
      const [k, v] = kv.split("=");
      if (k === "glass") RUN8.glass = Number(v);
      else (RUN8.lamp as any)[k!] = Number(v);
    }
    for (const every of [1, 2, 3]) {
      const res = Array.from({ length: N }, (_, s) => play(s + 1, every));
      const w = res.filter((x) => x.won);
      const why = res.filter((x) => !x.won).reduce((m: Record<string, number>, x) => ((m[x.why] = (m[x.why] ?? 0) + 1), m), {});
      const ml = res.reduce((m: Record<number, number>, x) => ((m[x.maxLit] = (m[x.maxLit] ?? 0) + 1), m), {});
      console.log(`R8 ${set} every ${every}: won ${w.length}/${N} (all-lit ${w.filter((x) => x.how === "all").length}, at the glass ${w.filter((x) => x.how === "night").length}), most lit at once ${JSON.stringify(ml)}, losses ${JSON.stringify(why)}, all-lit at tick ${w.filter((x) => x.how === "all").map((x) => x.t).sort((a, b) => a - b)[0] ?? "-"}`);
    }
    Object.assign(RUN8.lamp, saved); RUN8.glass = saved.glass;
  }
}, 1200000);
