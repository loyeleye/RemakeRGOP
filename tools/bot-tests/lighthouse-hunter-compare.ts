import { Game } from "../../src/engine/game.js";
import { shrineFor } from "../../src/engine/maps.js";
import { botCommand, botTraces, type BotStyle } from "../../src/engine/bot.js";
import { PLAZA, quarterOf, SHADES } from "../../src/engine/harvest.js";
// argv: seed, lhGuilds (e.g. "01"), mode ("none" | "hunt" | "selftest"). Env: MOST, HUNT_FROM (ticks, default 120), HUNT_KIND (default standard).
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
const prevRole = new Map<number, string>();
// Catches: a gatherer sent home by a mask (fist grab or gaze) is caught. harvestHome is the one place that sends a gatherer home
// from a catch; a mask recovering from a strike is also sent home, but its role was 'down' the tick before, not 'gatherer'.
let catches = 0, catchesIsle = 0, catchesNearHunter = 0, catchesLH = 0;
const orig = g.harvestHome.bind(g);
g.harvestHome = (p: any) => {
  if (prevRole.get(p.id) === "gatherer") {
    catches++;
    if (onIsle(p.pos)) {
      catchesIsle++;
      if (lh.has(p.guild)) catchesLH++;
      const near = g.players.some((q: any) => q.id === hunterId && q.hv?.role === "mask" && Math.max(Math.abs(q.pos.x - p.pos.x), Math.abs(q.pos.y - p.pos.y)) <= 8);
      if (near) catchesNearHunter++;
    }
  }
  return orig(p);
};
if (mode === "selftest") {
  // Deliberate catch on the lighthouse island: a gatherer stands on a brazier there, and a mask catch sends it home.
  const b = g.braziers.find((z: any) => z.isle === undefined && z.worth > 0);
  const p = g.players.find((q: any) => q.id === 1)!;
  p.pos = { ...b.pos }; p.prev = { ...b.pos }; prevRole.set(p.id, "gatherer");
  g.harvestHome(p);
  console.log(`selftest: caught=${catches} onIsle=${catchesIsle} lh=${catchesLH} (expect 1 1 1)`);
  process.exit(0);
}
let defMaskIsle = 0, hunterMask = 0, hunterMaskIsle = 0, hunterTicks = 0, hunterAtDock = 0, hunterIdle = 0, hunterPos: string[] = [];
for (let t = 0; t < TICKS; t++) {
  for (const p of ps) {
    const cmd = botCommand(g, p.id, styleOf(p), undefined as any);
    if (p.id === hunterId && hunt && t >= from) {
      const intent: string = botTraces(g).get(p.id)?.intent ?? "";
      if (!cmd && !/mask|arch|hunter|harvest/.test(intent)) hunterIdle++;
    }
    if (cmd) g.command(p.id, cmd);
  }
  g.step();
  for (const p of g.players) {
    const role = p.hv?.role;
    if (!lh.has(p.guild) && p.guild !== hunterGuild && role === "mask" && onIsle(p.pos)) defMaskIsle++;
    if (p.id === hunterId && hunt && t >= from) {
      hunterTicks++;
      if (role === "mask") { hunterMask++; if (onIsle(p.pos)) hunterMaskIsle++; }
    }
  }
  const hp = g.players.find((q: any) => q.id === hunterId);
  if (hunt && hp && t >= from && t % 60 === 0) hunterPos.push(`${hp.hv?.role}${onIsle(hp.pos) ? "@PLAZA" : ""}`);
  for (const p of g.players) prevRole.set(p.id, p.hv?.role);
  if (g.over) break;
}
const lhg = [...lh];
const lhNet = lhg.map((x) => g.scores[x]);
console.log(`seed ${seed} lh=${[...lh].join("")} mode=${mode} | LH net ${lhNet.join("/")} (avg ${(lhNet.reduce((a, b) => a + b, 0) / lhNet.length).toFixed(1)}) | hunter guild ${hunterGuild} score ${g.scores[hunterGuild]} | other default ${defG.filter((x) => x !== hunterGuild).map((x) => g.scores[x]).join("/")} | default masks on island ticks ${defMaskIsle} | catches all ${catches}, on island ${catchesIsle} (LH guilds ${catchesLH}, hunter mask within 8 ${catchesNearHunter}) | hunter ticks ${hunterTicks}, mask ticks ${hunterMask}, mask on island ${hunterMaskIsle}, idle w/o intent ${hunterIdle} | hunter samples ${hunterPos.join(" ")}`);
