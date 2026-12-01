// Gameplay thread's bots for Part 2 runs 5 and 6, v4 (scratch only).
import { it } from "vitest";
import { RUN5, RUN6 } from "../src/engine/wayside.js";
import { Run5Room, Run6Room, standIn, type WaysideBot } from "../src/server/wayside.js";
import { legsBot, carefulBot } from "./zz-run6-bots.js";

const N = Number(process.env.N ?? 40);
function play(run: 5 | 6, bot: WaysideBot, seed: number) {
  const R = run === 5 ? RUN5 : RUN6;
  const r = run === 5 ? new Run5Room({ every: () => () => {} }, () => seed) : new Run6Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  r.bot = bot;
  let max = 0, beat = -1, beatOn = -1;
  for (let i = 0; i < R.glass + 60; i++) {
    r.onTick();
    const st = r.state as any;
    max = Math.max(max, st.game.scores[0]!);
    if (beat < 0 && (run === 6 ? st.sun : st.imp)) beat = st.game.tick;
    if (st.end) return { won: true, tick: st.end.at, banks: st.game.scores[0]!, why: null as string | null, exit: st.exit, beat };
    if (st.closing >= 0 || st.saved >= 0) return { won: false, tick: st.game.tick, banks: max, why: st.saved >= 0 ? "fen" : st.why, exit: st.exit, beat };
  }
  return { won: false, tick: -1, banks: max, why: "none", exit: "", beat };
}
const slow = (b: WaysideBot, k: number): WaysideBot => (v) => (v.tick % k === 0 ? b(v) : null);
const walker = (b: WaysideBot): WaysideBot => (v) => { const c = b(v); return c && "toggleRun" in c ? { ...c, toggleRun: v.game.players[0]!.run ? true : undefined } : c; };

it("v4 bots", () => {
  const at0 = RUN6.offspring.at;
  const sets: [5 | 6, string, () => WaysideBot, boolean][] = [
    [5, "stand-in", () => standIn, false],
    [5, "stand-in, every 2nd tick", () => slow(standIn, 2), false],
    [5, "stand-in, walks only", () => walker(standIn), false],
    [6, "stand-in", () => standIn, false],
    [6, "stand-in, every 2nd tick", () => slow(standIn, 2), false],
    [6, "legs 7/12", () => legsBot(7, 12, 6), false],
    [6, "legs 9/15", () => legsBot(9, 15, 8), false],
    [6, "legs 7/12, every 2nd tick", () => slow(legsBot(7, 12, 6), 2), false],
    [6, "careful 7/12", () => carefulBot(7, 12, 6), false],
    [6, "legs, NO offspring (ceiling)", () => legsBot(7, 12, 6), true],
    [6, "stand-in, NO offspring", () => standIn, true],
  ];
  for (const [run, name, mk, noIt] of sets) {
    RUN6.offspring.at = noIt ? 1e9 : at0;
    const R = run === 5 ? RUN5 : RUN6;
    const res = Array.from({ length: N }, (_, s) => play(run, mk(), s + 1));
    const w = res.filter((x) => x.won);
    const avg = (f: (x: (typeof res)[number]) => number, xs = res) => (xs.length ? xs.reduce((a, x) => a + f(x), 0) / xs.length : 0);
    const why = res.filter((x) => !x.won).reduce((m: Record<string, number>, x) => ((m[x.why!] = (m[x.why!] ?? 0) + 1), m), {});
    const beats = res.filter((x) => x.beat >= 0);
    console.log(`RUN ${run} ${name}: won ${w.length}/${N}, banks avg ${avg((x) => x.banks).toFixed(1)}, win at ${avg((x) => x.tick, w).toFixed(0)} of ${R.glass}, losses ${JSON.stringify(why)}, her beat fired ${beats.length}/${N} at tick ${avg((x) => x.beat, beats).toFixed(0)}`);
  }
}, 1200000);
