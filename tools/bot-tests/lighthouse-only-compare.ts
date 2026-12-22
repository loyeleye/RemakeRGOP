import { Game } from "/home/user/RemakeRGOP/src/engine/game.js";
import { shrineFor } from "/home/user/RemakeRGOP/src/engine/maps.js";
import { botCommand, type BotStyle } from "/home/user/RemakeRGOP/src/engine/bot.js";
import { POINT_WISPS } from "/home/user/RemakeRGOP/src/engine/harvest.js";

// argv: seed, lighthouseGuildsMask (e.g. "01" = guilds 0,1 play lighthouse), tierWisps (optional override)
const seed = +(process.argv[2] ?? 1);
const lhGuilds = new Set((process.argv[3] ?? "01").split("").map(Number));
if (process.argv[4]) (POINT_WISPS as any).light = +process.argv[4];
const teams = 4, per = 2, TICKS = 900;
const shrine = shrineFor("lighthouse-point", teams, seed);
const ps: any[] = [];
for (let g = 0; g < teams; g++) for (let k = 0; k < per; k++) ps.push({ id: g * 10 + k + 1, guild: g, name: `B${g}${k}` });
const g: any = new Game(shrine, ps, teams, undefined, { harvest: true, roundTicks: TICKS });
const styleOf = (guild: number): BotStyle => (lhGuilds.has(guild) ? { pushy: 0.5, sloppiness: 0, lighthouseOnly: true } : { pushy: 0.5, sloppiness: 0 } as BotStyle);
const t0 = Date.now();
for (let t = 0; t < TICKS; t++) {
  for (const p of ps) { const cmd = botCommand(g, p.id, styleOf(p.guild), undefined as any); if (cmd) g.command(p.id, cmd); }
  g.step();
  if (g.over) break;
}
const role = (gi: number) => (lhGuilds.has(gi) ? "LH" : "DEF");
console.log(`seed ${seed} lh=${[...lhGuilds].join("")} light=${POINT_WISPS.light} ms ${Date.now() - t0} ` + g.scores.map((s: number, i: number) => `g${i}${role(i)}=${s}`).join(" "));
