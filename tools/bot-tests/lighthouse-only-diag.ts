import { Game } from "/home/user/RemakeRGOP/src/engine/game.js";
import { shrineFor } from "/home/user/RemakeRGOP/src/engine/maps.js";
import { botCommand, botTraces } from "/home/user/RemakeRGOP/src/engine/bot.js";
const seed = 1, TICKS = 900;
const shrine = shrineFor("lighthouse-point", 4, seed);
const ps: any[] = [];
for (let g = 0; g < 4; g++) for (let k = 0; k < 2; k++) ps.push({ id: g * 10 + k + 1, guild: g, name: `B${g}${k}` });
const g: any = new Game(shrine, ps, 4, undefined, { harvest: true, roundTicks: TICKS });
const st = (guild: number) => (guild < 2 ? { pushy: 0.5, sloppiness: 0, lighthouseOnly: true } : { pushy: 0.5, sloppiness: 0 }) as any;
const seen: Record<string, number> = {}; const BY: Record<string, number> = {};
for (let t = 0; t < TICKS; t++) {
  for (const p of ps) { const cmd = botCommand(g, p.id, st(p.guild), undefined as any); if (cmd) g.command(p.id, cmd); }
  g.step();
  { const hv = g.snapshot().harvest; for (const k of hv.banked) { const key = `g${k.guild} ${k.points < 0 ? "shade" : k.tally !== undefined ? "tally" : "bank"}`; BY[key] = (BY[key] ?? 0) + k.points; } }
  if (t % 150 === 0) {
    for (const p of ps.filter((q) => q.guild === 0).slice(0, 2)) {
      const tr = botTraces(g).get(p.id);
      console.log("t", t, "bot", p.id, "role", g.players.find((q: any) => q.id === p.id)?.hv?.role, "pos", JSON.stringify(g.players.find((q: any) => q.id === p.id)?.pos), "intent:", tr?.intent);
    }
  }
}
console.log("wisps guild0:", g.wisps.filter((w: any) => w.guild === 0).length, "scores", g.scores);
{
  const hv = g.snapshot().harvest;
  console.log("banked by guild/kind", BY);
  console.log("ferry paid", (hv.ferry?.paid ?? []).map((k: any) => `${k.guild}:${k.points}`).join(" "));
  const lh = g.braziers.filter((z: any) => z.isle === undefined && z.worth > 0);
  console.log("lighthouse braziers", lh.map((z: any) => `${z.pos.x},${z.pos.y} worth ${z.worth} home ${z.home}`).join(" | "));
}
