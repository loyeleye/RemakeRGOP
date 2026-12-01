// Gameplay thread's bots for Part 2 run 5 (not part of the build's suite; scratch only).
import { it } from "vitest";
import { RUN5 } from "../src/engine/wayside.js";
import { Run5Room, standIn, type WaysideBot } from "../src/server/wayside.js";

const N = Number(process.env.N ?? 40);
function play(bot: WaysideBot, seed: number) {
  const r = new Run5Room({ every: () => () => {} }, () => seed);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  r.bot = bot;
  let maxBanks = 0;
  for (let i = 0; i < RUN5.glass + 40; i++) {
    r.onTick();
    const st = r.state;
    maxBanks = Math.max(maxBanks, st.game.scores[0]!);
    if (st.end) return { won: true, tick: st.end.at, banks: st.game.scores[0]!, why: null as string | null };
    if (st.closing >= 0) return { won: false, tick: st.game.tick, banks: maxBanks, why: st.why };
  }
  return { won: false, tick: -1, banks: maxBanks, why: "none" };
}
// Variants of the stand-in: a walker (never runs), a slow reactor (acts every 3rd tick), and the stand-in itself.
const walker: WaysideBot = (v) => { const c = standIn(v); if (c && "toggleRun" in c) { const me = v.game.players[0]!; return { ...c, toggleRun: me.run ? true : undefined }; } return c; };
const slow: WaysideBot = (v) => (v.tick % 3 === 0 ? standIn(v) : null);
const slow2: WaysideBot = (v) => (v.tick % 2 === 0 ? standIn(v) : null);
it("run 5 bots", () => {
  for (const [name, b] of [["stand-in (runs)", standIn], ["acts every 2nd tick", slow2], ["acts every 3rd tick", slow], ["walker", walker]] as const) {
    const res = Array.from({ length: N }, (_, s) => play(b, s + 1));
    const w = res.filter((x) => x.won);
    const avgB = res.reduce((a, x) => a + x.banks, 0) / N;
    const avgT = w.length ? w.reduce((a, x) => a + x.tick, 0) / w.length : 0;
    const why = res.filter((x) => !x.won).map((x) => x.why);
    console.log(`${name}: won ${w.length}/${N}, banks avg ${avgB.toFixed(1)}, win at tick ${avgT.toFixed(0)} of ${RUN5.glass}, losses: ${JSON.stringify(why.reduce((m: any, k) => ((m[k!] = (m[k!] ?? 0) + 1), m), {}))}`);
  }
}, 600000);
