import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { BorderRoom } from "../src/server/border.js";
it("trace", () => {
  const out: string[] = [];
  for (let seed = 1; seed <= 40; seed++) {
    const r = new BorderRoom({ every: () => () => {} }, () => seed * 7919);
    r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
    r.auto = true;
    let n = 0, marks = 0, lw = 3;
    for (; n < 4000 && !r.state.end?.done; n++) { r.onTick(); if (r.state.warmth < lw) marks++; lw = r.state.warmth; }
    out.push(`seed ${seed}: ${n} ticks (${Math.round(n * 0.6)} s), tries ${r.state.tries}, marks ${marks}, done ${!!r.state.end?.done}`);
  }
  writeFileSync("/tmp/claude-0/-home-user/afb035c3-4a67-56c6-8973-17a9c415d994/scratchpad/trace.txt", out.join("\n"));
});
