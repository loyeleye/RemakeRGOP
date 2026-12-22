import { Game } from "../../src/engine/game.js";
import { shrineFor } from "../../src/engine/maps.js";
import { botCommand, botTraces, type BotStyle } from "../../src/engine/bot.js";
import { PLAZA, quarterOf, SHADES } from "../../src/engine/harvest.js";
// argv: seed, lhGuilds (e.g. "01"), mode ("none" | "hunt"). Env: MOST, HIT, HUNT_FROM (ticks, default 120), HUNT_KIND (default standard).
const seed = +process.argv[2]!, lh = new Set((process.argv[3] ?? "01").split("").map(Number));
const mode = process.argv[4] ?? "none";
if (process.env.MOST) (SHADES as any).most = +process.env.MOST;
const TICKS = 900;
const shrine = shrineFor("lighthouse-point", 4, seed);
const plan = shrine.gimmicks.harvest!;
const ps: any[] = [];
for (let g = 0; g < 4; g++) for (let k = 0; k < 2; k++) ps.push({ id: g * 10 + k + 1, guild: g, name: `B${g}${k}` });
const g: any = new Game(shrine, ps, 4, undefined, { harvest: true, roundTicks: TICKS });
const defG = [0, 1, 2, 3].filter((x) => !lh.has(x));
const hunterGuild = Math.min(...defG), hunterId = hunterGuild * 10 + 1;
const from = +(process.env.HUNT_FROM ?? 120), kind = (process.env.HUNT_KIND ?? "standard") as any;
const hunt = mode === "hunt";
const styleOf = (p: any): BotStyle => {
  if (lh.has(p.guild)) return { pushy: 0.5, sloppiness: 0, lighthouseOnly: true } as BotStyle;
  if (hunt && p.id === hunterId) return { pushy: 0.5, sloppiness: 0, hunter: { from, kind, quarter: PLAZA } } as BotStyle;
  return { pushy: 0.5, sloppiness: 0 } as BotStyle;
};
const onIsle = (pos: any) => quarterOf(plan, pos.x - g.board.center.x, pos.y - g.board.center.y) === PLAZA;
let defMaskIsle = 0, hunterMaskIsle = 0, hunterMask = 0, hunterTicks = 0, hunterStuck = 0, catchesIsle = 0, catchesNearHunter = 0, rivalCaught = 0;
const prevRole = new Map<number, string>();
const hunterIntents: Record<string, number> = {};
for (let t = 0; t < TICKS; t++) {
  for (const p of ps) {
    const cmd = botCommand(g, p.id, styleOf(p), undefined as any);
    if (p.id === hunterId && hunt && t >= from) {
      const intent: string = botTraces(g).get(p.id)?.intent ?? "";
      const key = (intent.match(/^[a-z ]+/i)?.[0] ?? "none").slice(0, 40);
      hunterIntents[key] = (hunterIntents[key] ?? 0) + 1;
      if (!cmd && !/mask|arch|hunter/.test(intent)) hunterStuck++;
    }
    if (cmd) g.command(p.id, cmd);
  }
  g.step();
  for (const p of g.players) {
    const role = p.hv?.role, was = prevRole.get(p.id);
    if (!lh.has(p.guild) && p.guild !== hunterGuild && role === "mask" && onIsle(p.pos)) defMaskIsle++;
    if (p.id === hunterId && hunt && t >= from) {
      hunterTicks++;
      if (role === "mask") { hunterMask++; if (onIsle(p.pos)) hunterMaskIsle++; }
    }
    if (role === "down" && was === "gatherer" && onIsle(p.pos)) {
      catchesIsle++;
      const near = g.players.some((q: any) => q.id === hunterId && q.hv?.role === "mask" && Math.max(Math.abs(q.pos.x - p.pos.x), Math.abs(q.pos.y - p.pos.y)) <= 8);
      if (near) catchesNearHunter++;
      if (lh.has(p.guild)) rivalCaught++;
    }
    prevRole.set(p.id, role);
  }
  if (g.over) break;
}
const lhg = [...lh];
const lhNet = lhg.map((x) => g.scores[x]);
const top = Object.entries(hunterIntents).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k.trim()}:${v}`).join("|");
console.log(`seed ${seed} lh=${[...lh].join("")} mode=${mode} | LH net ${lhNet.join("/")} (avg ${(lhNet.reduce((a, b) => a + b, 0) / lhNet.length).toFixed(1)}) | hunter guild ${hunterGuild} score ${g.scores[hunterGuild]} | other default ${defG.filter((x) => x !== hunterGuild).map((x) => g.scores[x]).join("/")} | defender masks on island ticks ${defMaskIsle} | catches on island ${catchesIsle} (of LH guilds ${rivalCaught}, with hunter mask within 8: ${catchesNearHunter}) | hunter ticks ${hunterTicks}, mask ticks ${hunterMask}, mask on island ${hunterMaskIsle}, idle w/o intent ${hunterStuck} | hunter intents ${top}`);
