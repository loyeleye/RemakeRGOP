import { Game } from "/home/user/RemakeRGOP/src/engine/game.js";
import { shrineFor } from "/home/user/RemakeRGOP/src/engine/maps.js";
import { botCommand, botTraces, type BotStyle } from "/home/user/RemakeRGOP/src/engine/bot.js";
import { POINT_WISPS, SHADES } from "/home/user/RemakeRGOP/src/engine/harvest.js";
// argv: seed, lhGuilds (e.g. "01"), lightWisps, shades ("on"|"off")
const seed = +process.argv[2]!, lh = new Set((process.argv[3] ?? "01").split("").map(Number));
(POINT_WISPS as any).light = +(process.argv[4] ?? 2);
if ((process.argv[5] ?? "on") === "off") (SHADES as any).tiers = [0, 0, 0];
const TICKS = 900;
const shrine = shrineFor("lighthouse-point", 4, seed);
const ps: any[] = [];
for (let g = 0; g < 4; g++) for (let k = 0; k < 2; k++) ps.push({ id: g * 10 + k + 1, guild: g, name: `B${g}${k}` });
const g: any = new Game(shrine, ps, 4, undefined, { harvest: true, roundTicks: TICKS });
const styleOf = (guild: number): BotStyle => (lh.has(guild) ? { pushy: 0.5, sloppiness: 0, lighthouseOnly: true } : { pushy: 0.5, sloppiness: 0 }) as BotStyle;
const cat: Record<string, number> = {};
const banked: Record<number, number> = {}, shade: Record<number, number> = {};
const bump = (c: string) => (cat[c] = (cat[c] ?? 0) + 1);
for (let t = 0; t < TICKS; t++) {
  for (const p of ps) {
    const me = g.players.find((q: any) => q.id === p.id);
    const cmd = botCommand(g, p.id, styleOf(p.guild), undefined as any);
    if (lh.has(p.guild)) {
      const intent: string = botTraces(g).get(p.id)?.intent ?? "";
      if (me?.hv?.role === "down" || me?.hv?.role === "landing" || me?.hv?.role === "picking") bump("caught/stunned");
      else if (/nightshade/.test(intent)) bump("dodging nightshade");
      else if (/can't be pulled|comes no nearer/.test(intent)) bump("stuck");
      else if (/fetching|pulling|going to wisp|onto the brazier|drawing/.test(intent)) bump("travelling/pulling");
      else if (!cmd) bump("idle/waiting for wisp");
      else bump("other");
    }
    if (cmd) g.command(p.id, cmd);
  }
  g.step();
  const hv = g.snapshot().harvest;
  for (const k of hv.banked) { if (!lh.has(k.guild)) continue; if (k.points < 0) shade[k.guild] = (shade[k.guild] ?? 0) + k.points; else if (k.tally === undefined && !(hv.ferry?.paid ?? []).some((q: any) => q.points === k.points && q.guild === k.guild)) banked[k.guild] = (banked[k.guild] ?? 0) + k.points; }
  if (g.over) break;
}
const lhg = [...lh];
const tot = Object.values(cat).reduce((a, b) => a + b, 0);
const pct = Object.entries(cat).map(([k, v]) => `${k} ${(100 * v / tot).toFixed(0)}%`).join(", ");
console.log(`seed ${seed} lh=${[...lh].join("")} light=${POINT_WISPS.light} shades=${process.argv[5] ?? "on"} | LH guilds: banked ${lhg.map((x) => banked[x] ?? 0).join("/")} shade ${lhg.map((x) => shade[x] ?? 0).join("/")} score ${lhg.map((x) => g.scores[x]).join("/")} | DEF scores ${[0,1,2,3].filter((x) => !lh.has(x)).map((x) => g.scores[x]).join("/")} | LH bot time: ${pct}`);
