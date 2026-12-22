import { Game } from "../../src/engine/game.js";
import { shrineFor } from "../../src/engine/maps.js";
import { botCommand, botTraces, type BotStyle } from "../../src/engine/bot.js";
import { SHADES } from "../../src/engine/harvest.js";
// argv: seed, lhGuilds (e.g. "01"), shades ("on"|"off")
const seed = +process.argv[2]!, lh = new Set((process.argv[3] ?? "01").split("").map(Number));
if ((process.argv[4] ?? "on") === "off") (SHADES as any).tiers = [0, 0, 0];
if (process.env.MOST) (SHADES as any).most = +process.env.MOST;
const TICKS = 900;
const shrine = shrineFor("lighthouse-point", 4, seed);
const ps: any[] = [];
for (let g = 0; g < 4; g++) for (let k = 0; k < 2; k++) ps.push({ id: g * 10 + k + 1, guild: g, name: `B${g}${k}` });
const g: any = new Game(shrine, ps, 4, undefined, { harvest: true, roundTicks: TICKS });
const styleOf = (guild: number): BotStyle => (lh.has(guild) ? { pushy: 0.5, sloppiness: 0, lighthouseOnly: true } : { pushy: 0.5, sloppiness: 0 }) as BotStyle;
const cat: Record<string, number> = {};
const bump = (c: string) => (cat[c] = (cat[c] ?? 0) + 1);
// banked[guild] = { centre, tier, shade }
const acc: Record<number, { centre: number; tier: number; shade: number; other: number; n: number }> = {};
const slot = (gu: number) => (acc[gu] ??= { centre: 0, tier: 0, shade: 0, other: 0, n: 0 });
let sample = true;
let nsSum = 0, nsPeak = 0, nsTicks = 0;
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
      else if (!cmd) bump("idle/waiting");
      else bump("other");
    }
    if (cmd) g.command(p.id, cmd);
  }
  g.step();
  { const act = g.standers.filter((x: any) => !x.out).length; nsSum += act; nsPeak = Math.max(nsPeak, act); nsTicks++; }
  const hv = g.snapshot().harvest;
  for (const k of hv.banked) {
    if (!lh.has(k.guild)) continue;
    if (sample && k.points > 0 && process.env.SHOW) { console.log("sample banked entry", JSON.stringify(k)); sample = false; }
    const a = slot(k.guild);
    if (k.points < 0) a.shade += k.points;
    else if (k.tally !== undefined) a.other += 0;
    else if (k.points % 15 === 0 && k.points > 0) a.centre += k.points;
    else if (k.points % 5 === 0 && k.points > 0) a.tier += k.points;
    else a.other += k.points;
  }
  if (g.over) break;
}
const lhg = [...lh], defg = [0, 1, 2, 3].filter((x) => !lh.has(x));
const tot = Object.values(cat).reduce((a, b) => a + b, 0);
const pct = Object.entries(cat).map(([k, v]) => `${k} ${(100 * v / tot).toFixed(0)}%`).join(", ");
const lhRows = lhg.map((x) => slot(x));
const sum = (f: (a: any) => number) => lhRows.reduce((s, a) => s + f(a), 0) / lhg.length;
console.log(`seed ${seed} lh=${[...lh].join("")} shades=${process.argv[4] ?? "on"} | LH per guild: centre ${sum((a) => a.centre).toFixed(1)} tier ${sum((a) => a.tier).toFixed(1)} other ${sum((a) => a.other).toFixed(1)} shade ${sum((a) => a.shade).toFixed(1)} score ${lhg.map((x) => g.scores[x]).join("/")} | NS avg ${(nsSum / Math.max(1, nsTicks)).toFixed(2)} peak ${nsPeak} | DEF score ${defg.map((x) => g.scores[x]).join("/")} | LH time: ${pct}`);
