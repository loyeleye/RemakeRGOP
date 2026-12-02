// Gameplay thread's bots for run 9 (scratch only): the build's stand-in, throttled; dial sweeps.
import { it } from "vitest";
import { RUN9 } from "../src/engine/city9.js";
import { Run9Room } from "../src/server/city9.js";

const N = Number(process.env.N ?? 40);
function play(seed: number, every: number) {
  const r = new Run9Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  let i = 0, minWarm = 9;
  for (; i < 3000; i++) {
    r.auto = i % every === 0;
    r.onTick();
    const s = r.state as any;
    minWarm = Math.min(minWarm, s.warmth);
    if (s.end || s.tries > 0 || s.closing >= 0) break;
  }
  const s = r.state as any;
  return { won: !!s.end && s.tries === 0, left: s.end ? RUN9.glass - s.game.tick : 0, why: s.end ? "" : String(s.why), banks: s.banks, minWarm };
}
it("run 9 bots", () => {
  for (const set of (process.env.SETS ?? "base").split(";")) {
    const saved: any = { glass: RUN9.glass, need: RUN9.need }, sh: any = { ...RUN9.shades };
    for (const kv of set === "base" ? [] : set.split(",")) { const [k, v] = kv.split("="); if (k!.startsWith("s.")) (RUN9.shades as any)[k!.slice(2)] = Number(v); else (RUN9 as any)[k!] = Number(v); }
    for (const every of [1, 2, 3, 4]) {
      const res = Array.from({ length: N }, (_, s) => play(s + 1, every));
      const w = res.filter((x) => x.won);
      const why = res.filter((x) => !x.won).reduce((m: Record<string, number>, x) => ((m[x.why] = (m[x.why] ?? 0) + 1), m), {});
      const lefts = w.map((x) => x.left);
      console.log(`R9 ${set} every ${every}: won ${w.length}/${N}, glass left ${lefts.length ? `${Math.min(...lefts)} to ${Math.max(...lefts)}` : "-"}, lost a warmth mark in ${res.filter((x) => x.minWarm < RUN9.warmth).length}, losses ${JSON.stringify(why)}, banks on a loss ${res.filter((x) => !x.won).map((x) => x.banks).join(",")}`);
    }
    Object.assign(RUN9, saved); Object.assign(RUN9.shades, sh);
  }
}, 1200000);
