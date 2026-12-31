import { it } from "vitest";
import { CrossingRoom } from "../src/server/crossing.js";
import { ALL_DAY, NO_DAY, type CrossDay } from "../src/engine/crossing.js";
import { crossStandIn, type CrossPlan } from "./crossing-bot.js";
const play = (day: CrossDay, plan: CrossPlan) => {
  const r = new CrossingRoom({ every: () => () => {} }, () => 3);
  r.day = structuredClone(day);
  r.connect(() => {}).message(JSON.stringify({ t: "hello" }));
  r.bot = crossStandIn(plan);
  let near = 999; const q = new Set<string>();
  for (let i = 0; i < 3000 && !r.botView().end && r.losses.length < 1; i++) { r.onTick(); near = Math.min(near, r.nearest); for (const o of r.botView().offs) if (o.state !== "gone" && o.state !== "home" && o.state !== "turn" && o.state !== "wait") q.add(String(Math.floor((o.x - 7) / 25))); }
  const v = r.botView();
  return `${v.end ? "W" : "L" + (r.lossAt[0]?.why ?? "?")[0]} near${Math.round(near)} alive${v.doors.filter((d) => d.state !== "dead").length} ${Math.round((r.times.end ?? r.lossAt[0]?.tick ?? 0) * 0.6)}s fed:${r.times.fed ?? "-"} quarters:${[...q].sort().join("")}`;
};
it("proofs", () => {
  const H = { ...NO_DAY, helped: { ...NO_DAY.helped, hunters: true } };
  for (const [n, d] of [["none", NO_DAY], ["all", ALL_DAY], ["hunters only", H], ["none fire high", { ...NO_DAY, fire: "high" as const }]] as [string, CrossDay][])
    for (const [m, p] of [["lure+feed", { lure: true, feed: true }], ["lure", { lure: true, feed: false }], ["feed", { lure: false, feed: true }], ["lure west first", { lure: true, feed: true, order: "west" }]] as [string, CrossPlan][]) console.log("P", n.padEnd(15), m.padEnd(16), play(d, p));
});
